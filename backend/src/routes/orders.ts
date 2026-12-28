import { Router, type Response } from "express";
import { randomBytes } from "crypto";
import { Prisma, type ProductOptionGroupKind } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { orderRateLimiter } from "../lib/orderRateLimit";
import { ApiError } from "../middleware/errorHandler";
import {
  createOrderSchema,
  fakePaymentActionSchema,
  orderNumberParamSchema,
  paymentVerifySchema,
} from "./orderSchemas";
import {
  calculateImportDutyCents,
  getStoreSettings,
} from "../lib/storeSettings";
import { loadStonePrices } from "../lib/stonePrices";
import { stoneKey, type ChosenStone } from "../lib/centreStones";
import { lineSize } from "../lib/sizeToConfirm";
import { describeSize, rulesForSizeType } from "../lib/categories";
import { resolvePricedLine } from "../lib/orderLines";
import { normalizeEngravingText } from "../lib/productOptions";
import { getRazorpayKeys, verifyPaymentSignature } from "../lib/razorpay";
import {
  buildPaymentSession,
  createProviderOrder,
  isFakePaymentOrderId,
  isFakePaymentProvider,
  isOnlinePaymentAvailable,
} from "../lib/paymentProvider";
import {
  markOrderPaidByOrderNumber,
} from "../lib/orderPayments";
import {
  releaseExpiredReservations,
  reservationExpiry,
} from "../lib/stockReservations";
import { buildTrackingPath } from "../lib/trackingToken";

export const ordersRouter = Router();

function generateOrderNumber(): string {
  // Hard to guess (>= 60 bits of randomness) and readable.
  const token = randomBytes(10).toString("hex").toUpperCase(); // 20 chars
  return `JER-${token}`;
}

const orderPublicSelect = {
  orderNumber: true,
  status: true,
  fulfillmentStatus: true,
  paymentStatus: true,
  paymentMethod: true,
  subtotalCents: true,
  shippingCents: true,
  taxCents: true,
  importDutyCents: true,
  importDutyRateBps: true,
  totalCents: true,
  currency: true,
  createdAt: true,
  paidAt: true,
  items: {
    select: {
      productName: true,
      sizeType: true,
      ringSize: true,
      unitPriceCents: true,
      quantity: true,
      lineTotalCents: true,
      selectedOptions: true,
      engravingText: true,
      engravingPriceCents: true,
      product: { select: { category: { select: { slug: true } } } },
    },
  },
} as const;

const orderInternalSelect = {
  ...orderPublicSelect,
  id: true,
  razorpayOrderId: true,
  stockReleaseAt: true,
  stockReleasedAt: true,
} as const;

type InternalOrder = Prisma.OrderGetPayload<{ select: typeof orderInternalSelect }>;

function toPublicOrder(raw: InternalOrder) {
  const { id: _id, razorpayOrderId: _razorpayOrderId, stockReleaseAt: _stockReleaseAt, stockReleasedAt: _stockReleasedAt, ...order } = raw;
  return {
    ...order,
    items: order.items.map(({ product, ...item }) => ({
      ...item,
      categorySlug: product.category.slug,
      sizeLabel: rulesForSizeType(item.sizeType).sizeLabel,
      sizeText: describeSize(item.sizeType, item.ringSize),
    })),
  };
}

async function findOrderByIdempotencyKey(idempotencyKey: string) {
  return prisma.order.findUnique({
    where: { idempotencyKey },
    select: orderInternalSelect,
  });
}

async function respondWithExistingOrder(
  res: Response,
  existing: InternalOrder,
  idempotencyKey: string,
  idempotent: boolean
) {
  let order = existing;
  const isUnpaid = order.paymentStatus === "AWAITING_PAYMENT" || order.paymentStatus === "PAYMENT_FAILED";
  const isStillReserved =
    isUnpaid &&
    order.stockReleasedAt === null &&
    order.stockReleaseAt !== null &&
    order.stockReleaseAt.getTime() > Date.now();

  if (isUnpaid && !isStillReserved) {
    throw new ApiError(
      409,
      "Your previous checkout expired and its reserved stock was released. Please start checkout again.",
      { reason: "ORDER_EXPIRED" }
    );
  }

  if (isStillReserved && !order.razorpayOrderId) {
    // A concurrent duplicate request is still creating the provider order.
    // Wait briefly for it so both responses share the same payment session.
    const deadline = Date.now() + 1500;
    while (!order.razorpayOrderId && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      const refreshed = await findOrderByIdempotencyKey(idempotencyKey);
      if (!refreshed) break;
      order = refreshed;
    }
    if (!order.razorpayOrderId) {
      throw new ApiError(409, "Your order is still being prepared. Please try again.", {
        reason: "ORDER_PENDING",
      });
    }
  }

  const session = isStillReserved ? buildPaymentSession(order, getRazorpayKeys()?.keyId ?? null) : null;
  if (isStillReserved && !session) {
    throw new ApiError(503, "Online payment is not configured", { reason: "PAYMENT_NOT_CONFIGURED" });
  }

  return res.status(200).json({
    order: toPublicOrder(order),
    payment: session,
    idempotent,
  });
}

async function rollbackReservedOrder(orderId: number) {
  await prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        stockReleasedAt: true,
        items: { select: { variantId: true, quantity: true } },
      },
    });
    if (!current || current.stockReleasedAt !== null) return;

    const updated = await tx.order.updateMany({
      where: {
        id: orderId,
        stockReleasedAt: null,
        razorpayOrderId: null,
        paymentStatus: { in: ["AWAITING_PAYMENT", "PAYMENT_FAILED"] },
      },
      data: { stockReleasedAt: new Date() },
    });
    if (updated.count !== 1) return;

    for (const item of current.items) {
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
    }
    await tx.order.delete({ where: { id: orderId } });
  });
}

// Cash on delivery is disabled for new orders. Only online Razorpay payment is
// accepted; legacy COD orders in the database remain readable.
const SUPPORTED_PAYMENT_METHODS = ["RAZORPAY"] as const;

ordersRouter.post("/", orderRateLimiter, async (req, res, next) => {
  try {
    const input = createOrderSchema.parse(req.body);

    if (!SUPPORTED_PAYMENT_METHODS.includes(input.paymentMethod)) {
      throw new ApiError(400, "Unsupported payment method");
    }

    // Release any expired reservations before checking stock or idempotency.
    await releaseExpiredReservations();

    // Fast path: idempotent retry returns the original order (and the same
    // payment session while it is still payable).
    const existing = await findOrderByIdempotencyKey(input.idempotencyKey);
    if (existing) {
      return await respondWithExistingOrder(res, existing, input.idempotencyKey, true);
    }

    const settings = await getStoreSettings();
    if (!settings.configured) {
      throw new ApiError(
        409,
        "Checkout is not available yet: shipping and import duty settings have not been configured",
        { reason: "CHECKOUT_NOT_CONFIGURED" }
      );
    }

    if (!isOnlinePaymentAvailable()) {
      throw new ApiError(503, "Online payment is not configured", { reason: "PAYMENT_NOT_CONFIGURED" });
    }

    // Merge duplicate lines (same variant, options and engraving) by summing
    // quantities so the client can't bypass per-variant stock checks by
    // splitting lines. Different configurations stay separate order lines.
    const mergedByKey = new Map<
      string,
      {
        variantId: number;
        quantity: number;
        sizeToConfirm: boolean;
        selectedOptions: { kind: ProductOptionGroupKind; value: string }[];
        stone: ChosenStone | undefined;
        engravingText: string | null;
      }
    >();
    for (const item of input.items) {
      const engravingText = normalizeEngravingText(item.engravingText);
      const canonicalOptions = item.selectedOptions
        .map((option) => `${option.kind}:${option.value}`)
        .sort()
        .join(",");
      const key = `${item.variantId}|${item.sizeToConfirm}|${canonicalOptions}|${stoneKey(item.stone)}|${engravingText ?? ""}`;
      const existingLine = mergedByKey.get(key);
      if (existingLine) {
        existingLine.quantity += item.quantity;
      } else {
        mergedByKey.set(key, {
          variantId: item.variantId,
          quantity: item.quantity,
          sizeToConfirm: item.sizeToConfirm,
          selectedOptions: item.selectedOptions,
          stone: item.stone,
          engravingText,
        });
      }
    }
    const mergedItems = Array.from(mergedByKey.values());

    const variantIds = Array.from(new Set(mergedItems.map((i) => i.variantId)));

    // Load authoritative product/price data from DB (never trust client prices
    // or any client-sent amounts).
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: {
        id: true,
        ringSize: true,
        stock: true,
        priceAdjustment: true,
        productId: true,
        product: {
          select: {
            id: true,
            name: true,
            basePrice: true,
            hsCode: true,
            isActive: true,
            isSetting: true,
            shape: true,
            settingShapes: true,
            category: { select: { slug: true, sizeType: true } },
            optionGroups: {
              select: {
                kind: true,
                label: true,
                sortOrder: true,
                options: {
                  select: { value: true, label: true, priceAdjustment: true, enabled: true, sortOrder: true },
                  orderBy: { sortOrder: "asc" as const },
                },
              },
              orderBy: { sortOrder: "asc" as const },
            },
          },
        },
      },
    });

    const byId = new Map(variants.map((v) => [v.id, v]));

    // Validate all items exist and are purchasable before entering the transaction.
    const quantityByVariant = new Map<number, number>();
    for (const item of mergedItems) {
      quantityByVariant.set(item.variantId, (quantityByVariant.get(item.variantId) ?? 0) + item.quantity);
      const v = byId.get(item.variantId);
      if (!v || !v.product.isActive) {
        throw new ApiError(400, "One or more items are unavailable", { variantId: item.variantId });
      }
    }
    for (const [variantId, quantity] of quantityByVariant) {
      const v = byId.get(variantId)!;
      if (quantity > v.stock) {
        throw new ApiError(409, "Insufficient stock for one or more items", {
          variantId,
          available: v.stock,
        });
      }
    }

    // Compute totals on the server using integer cents, snapshotting the
    // admin-configured shipping fee, import duty rate, selected options and
    // engraving on the order.
    const stonePrices = await loadStonePrices();
    const orderItemsData = mergedItems.map((item) => {
      const v = byId.get(item.variantId)!;
      if (item.sizeToConfirm && v.product.category.sizeType !== "RING") {
        throw new ApiError(400, "Size confirmation is only available for rings", {
          variantId: item.variantId,
        });
      }
      if (item.engravingText && v.product.category.sizeType !== "RING") {
        throw new ApiError(400, "Engraving is only available for rings", {
          variantId: item.variantId,
          field: "engraving",
        });
      }
      const size = lineSize(v, item.sizeToConfirm);
      const priced = resolvePricedLine({
        basePriceCents: v.product.basePrice,
        variantAdjustmentCents: size.adjustmentCents,
        optionGroups: v.product.optionGroups,
        selectedOptions: item.selectedOptions,
        engravingText: item.engravingText,
        engravingPriceCents: settings.engravingPriceCents,
        setting: v.product,
        stone: item.stone,
        stonePrices,
      });
      if (!priced.ok) {
        throw new ApiError(400, priced.message, { variantId: item.variantId, field: priced.field });
      }

      const unitPriceCents = priced.line.unitPriceCents;
      const lineTotalCents = unitPriceCents * item.quantity;
      return {
        productId: v.productId,
        variantId: v.id,
        productName: v.product.name,
        sizeType: v.product.category.sizeType,
        ringSize: size.ringSize,
        hsCode: v.product.hsCode,
        unitPriceCents,
        quantity: item.quantity,
        lineTotalCents,
        selectedOptions:
          priced.line.snapshots.length > 0
            ? (priced.line.snapshots as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        engravingText: priced.line.engravingText,
        engravingPriceCents: priced.line.engravingPriceCents,
      };
    });

    const subtotalCents = orderItemsData.reduce((sum, i) => sum + i.lineTotalCents, 0);
    const shippingCents = settings.shippingFeeCents;
    const importDutyRateBps = settings.importDutyRateBps;
    const importDutyCents = calculateImportDutyCents(subtotalCents, importDutyRateBps);
    const totalCents = subtotalCents + shippingCents + importDutyCents;

    const orderNumber = generateOrderNumber();
    const now = new Date();
    const stockReleaseAt = reservationExpiry(now);

    // Transaction: re-check stock and decrement atomically, reserving stock
    // for up to 30 minutes while payment is in progress.
    const result = await prisma.$transaction(async (tx) => {
      // Re-check idempotency inside the transaction to close the race window.
      const existingInside = await tx.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { id: true },
      });
      if (existingInside) {
        return { reused: true, orderId: existingInside.id };
      }

      for (const item of mergedItems) {
        const updated = await tx.productVariant.updateMany({
          where: {
            id: item.variantId,
            stock: { gte: item.quantity },
            product: { isActive: true },
          },
          data: { stock: { decrement: item.quantity } },
        });
        if (updated.count !== 1) {
          const current = await tx.productVariant.findUnique({
            where: { id: item.variantId },
            select: { stock: true, product: { select: { isActive: true } } },
          });
          if (!current || !current.product.isActive) {
            throw new ApiError(400, "One or more items are unavailable", { variantId: item.variantId });
          }
          throw new ApiError(409, "Insufficient stock for one or more items", {
            variantId: item.variantId,
            available: current.stock,
          });
        }
      }

      const created = await tx.order.create({
        data: {
          orderNumber,
          status: "PENDING",
          paymentStatus: "AWAITING_PAYMENT",
          paymentMethod: "RAZORPAY",
          customerName: input.customer.name,
          email: input.customer.email,
          phone: input.customer.phone,
          addressLine1: input.shippingAddress.line1,
          addressLine2: input.shippingAddress.line2 ?? null,
          city: input.shippingAddress.city,
          state: input.shippingAddress.state,
          postalCode: input.shippingAddress.postalCode,
          country: input.shippingAddress.country,
          subtotalCents,
          shippingCents,
          taxCents: null,
          importDutyCents,
          importDutyRateBps,
          totalCents,
          currency: "USD",
          idempotencyKey: input.idempotencyKey,
          stockReleaseAt,
          items: { create: orderItemsData },
        },
        select: { id: true },
      });
      return { reused: false, orderId: created.id };
    });

    if (result.reused) {
      const existingAfterRace = await findOrderByIdempotencyKey(input.idempotencyKey);
      if (!existingAfterRace) throw new ApiError(409, "Order is being created. Please try again.");
      return await respondWithExistingOrder(res, existingAfterRace, input.idempotencyKey, true);
    }

    const createdId = result.orderId;

    // Create the provider order server-side with the server-calculated total.
    // Razorpay is the default; the development-only fake provider is loaded
    // lazily and never in production.
    try {
      const providerOrder = await createProviderOrder({
        amountCents: totalCents,
        currency: "USD",
        receipt: orderNumber,
        notes: { orderNumber },
      });

      const payment = buildPaymentSession(
        {
          razorpayOrderId: providerOrder.id,
          totalCents,
          currency: "USD",
          stockReleaseAt,
        },
        getRazorpayKeys()?.keyId ?? null
      );
      if (!payment) {
        throw new ApiError(502, "Unable to start online payment. Please try again.", {
          reason: "PAYMENT_PROVIDER_ERROR",
        });
      }

      const updated = await prisma.order.update({
        where: { id: createdId },
        data: { razorpayOrderId: providerOrder.id },
        select: orderInternalSelect,
      });

      return res.status(201).json({
        order: toPublicOrder(updated),
        payment,
        idempotent: false,
      });
    } catch (err) {
      // Provider order creation failed: undo the reservation/order so the
      // customer can retry cleanly and stock is not held.
      await rollbackReservedOrder(createdId);
      throw err;
    }
  } catch (err) {
    // A concurrent request with the same idempotency key won the race.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const target = err.meta?.target as string[] | string | undefined;
      const targetStr = Array.isArray(target) ? target.join(",") : String(target ?? "");
      if (targetStr.includes("idempotencyKey")) {
        const body = createOrderSchema.safeParse(req.body);
        if (body.success) {
          const existing = await findOrderByIdempotencyKey(body.data.idempotencyKey);
          if (existing) return await respondWithExistingOrder(res, existing, body.data.idempotencyKey, true);
        }
      }
    }
    next(err);
  }
});

ordersRouter.post("/:orderNumber/payment/verify", async (req, res, next) => {
  try {
    const { orderNumber } = orderNumberParamSchema.parse(req.params);
    const input = paymentVerifySchema.parse(req.body);

    const keys = getRazorpayKeys();
    if (!keys) {
      throw new ApiError(503, "Online payment is not configured", { reason: "PAYMENT_NOT_CONFIGURED" });
    }

    const current = await prisma.order.findUnique({
      where: { orderNumber },
      select: {
        id: true,
        razorpayOrderId: true,
        razorpayPaymentId: true,
        paymentStatus: true,
      },
    });
    if (!current) throw new ApiError(404, "Order not found");
    if (!current.razorpayOrderId) {
      throw new ApiError(400, "Order is not awaiting online payment");
    }
    if (isFakePaymentOrderId(current.razorpayOrderId)) {
      throw new ApiError(400, "Order is awaiting test payment");
    }

    // Always verify against the server-stored Razorpay order id, never the
    // browser-supplied order id.
    if (input.razorpay_order_id !== current.razorpayOrderId) {
      throw new ApiError(400, "Payment does not match this order");
    }
    if (
      !verifyPaymentSignature({
        orderId: current.razorpayOrderId,
        paymentId: input.razorpay_payment_id,
        signature: input.razorpay_signature,
        secret: keys.keySecret,
      })
    ) {
      throw new ApiError(400, "Invalid payment signature");
    }

    if (current.paymentStatus === "PAID") {
      if (current.razorpayPaymentId && current.razorpayPaymentId !== input.razorpay_payment_id) {
        throw new ApiError(409, "Order is already paid with a different payment");
      }
      const order = await prisma.order.findUniqueOrThrow({
        where: { orderNumber },
        select: orderPublicSelect,
      });
      return res.json({ order, verified: true, alreadyVerified: true });
    }

    const result = await markOrderPaidByOrderNumber(orderNumber, input.razorpay_payment_id);
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      select: orderPublicSelect,
    });
    return res.json({ order, verified: true, alreadyVerified: !result.changed });
  } catch (err) {
    next(err);
  }
});

// Development-only fake payment verification (signature step replaced by a
// server-side check of the stored fake order id). Never available in
// production: isFakePaymentProvider() is always false when NODE_ENV=production.
ordersRouter.post("/:orderNumber/payment/fake/verify", async (req, res, next) => {
  try {
    if (!isFakePaymentProvider()) {
      next();
      return;
    }
    const { orderNumber } = orderNumberParamSchema.parse(req.params);
    const input = fakePaymentActionSchema.parse(req.body);

    const current = await prisma.order.findUnique({
      where: { orderNumber },
      select: { id: true, razorpayOrderId: true, paymentStatus: true },
    });
    if (!current) throw new ApiError(404, "Order not found");
    if (!current.razorpayOrderId || !isFakePaymentOrderId(current.razorpayOrderId)) {
      throw new ApiError(400, "Order is not awaiting test payment");
    }
    if (input.fake_order_id !== current.razorpayOrderId) {
      throw new ApiError(400, "Payment does not match this order");
    }

    if (current.paymentStatus === "PAID") {
      const order = await prisma.order.findUniqueOrThrow({
        where: { orderNumber },
        select: orderPublicSelect,
      });
      return res.json({ order, verified: true, alreadyVerified: true });
    }

    const fakeProvider = await import("../lib/fakePaymentProvider");
    const result = await markOrderPaidByOrderNumber(orderNumber, fakeProvider.createFakePaymentId());
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      select: orderPublicSelect,
    });
    return res.json({ order, verified: true, alreadyVerified: !result.changed });
  } catch (err) {
    next(err);
  }
});

// Development-only fake "payment.failed" event: keeps the 30-minute stock
// reservation (same as Razorpay) and never downgrades an already-paid order.
ordersRouter.post("/:orderNumber/payment/fake/fail", async (req, res, next) => {
  try {
    if (!isFakePaymentProvider()) {
      next();
      return;
    }
    const { orderNumber } = orderNumberParamSchema.parse(req.params);
    const input = fakePaymentActionSchema.parse(req.body);

    const current = await prisma.order.findUnique({
      where: { orderNumber },
      select: { id: true, razorpayOrderId: true, paymentStatus: true },
    });
    if (!current) throw new ApiError(404, "Order not found");
    if (!current.razorpayOrderId || !isFakePaymentOrderId(current.razorpayOrderId)) {
      throw new ApiError(400, "Order is not awaiting test payment");
    }
    if (input.fake_order_id !== current.razorpayOrderId) {
      throw new ApiError(400, "Payment does not match this order");
    }

    if (current.paymentStatus !== "PAID") {
      await prisma.order.updateMany({
        where: {
          id: current.id,
          paymentStatus: { in: ["AWAITING_PAYMENT", "PAYMENT_FAILED"] },
        },
        data: { paymentStatus: "PAYMENT_FAILED" },
      });
    }

    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber },
      select: orderPublicSelect,
    });
    return res.json({ order, failed: order.paymentStatus === "PAYMENT_FAILED" });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/:orderNumber", async (req, res, next) => {
  try {
    const { orderNumber } = orderNumberParamSchema.parse(req.params);
    await releaseExpiredReservations();
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: { id: true, ...orderPublicSelect },
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    // Only reveal whether the receipt email was actually sent, never email content.
    const receipt = await prisma.orderEmail.findFirst({
      where: { order: { orderNumber }, type: "ORDER_RECEIPT", status: "SENT" },
      select: { id: true },
    });
    // Only return safe order fields (no customer PII).
    const { id, ...publicOrder } = order;
    res.json({
      order: {
        ...publicOrder,
        receiptEmailSent: receipt !== null,
        trackingPath: buildTrackingPath(id),
      },
    });
  } catch (err) {
    next(err);
  }
});

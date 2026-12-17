import { Router } from "express";
import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { orderRateLimiter } from "../lib/orderRateLimit";
import { ApiError } from "../middleware/errorHandler";
import { createOrderSchema, orderNumberParamSchema } from "./orderSchemas";

export const ordersRouter = Router();

function generateOrderNumber(): string {
  // Hard to guess (>= 60 bits of randomness) and readable.
  const token = randomBytes(10).toString("hex").toUpperCase(); // 20 chars
  return `JER-${token}`;
}

const orderSelect = {
  orderNumber: true,
  status: true,
  paymentMethod: true,
  subtotalCents: true,
  shippingCents: true,
  taxCents: true,
  totalCents: true,
  currency: true,
  createdAt: true,
  items: {
    select: {
      productName: true,
      ringSize: true,
      unitPriceCents: true,
      quantity: true,
      lineTotalCents: true,
    },
  },
} as const;

async function findOrderByIdempotencyKey(idempotencyKey: string) {
  return prisma.order.findUnique({
    where: { idempotencyKey },
    select: orderSelect,
  });
}

// Payment is intentionally separated so an online gateway can be added later
// without changing order creation/stock logic. For now we only support COD.
const SUPPORTED_PAYMENT_METHODS = ["CASH_ON_DELIVERY"] as const;

ordersRouter.post("/", orderRateLimiter, async (req, res, next) => {
  try {
    const input = createOrderSchema.parse(req.body);

    if (!SUPPORTED_PAYMENT_METHODS.includes(input.paymentMethod)) {
      throw new ApiError(400, "Unsupported payment method");
    }

    // Fast path: idempotent retry returns the original order.
    const existing = await findOrderByIdempotencyKey(input.idempotencyKey);
    if (existing) {
      return res.status(200).json({ order: existing, idempotent: true });
    }

    // Merge duplicate variant IDs (sum quantities) so the client can't bypass
    // per-variant stock checks by splitting lines.
    const qtyByVariant = new Map<number, number>();
    for (const item of input.items) {
      qtyByVariant.set(item.variantId, (qtyByVariant.get(item.variantId) ?? 0) + item.quantity);
    }
    const mergedItems = Array.from(qtyByVariant.entries()).map(([variantId, quantity]) => ({ variantId, quantity }));

    const variantIds = mergedItems.map((i) => i.variantId);

    // Load authoritative product/price data from DB (never trust client prices).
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
            isActive: true,
          },
        },
      },
    });

    const byId = new Map(variants.map((v) => [v.id, v]));
    // Validate all items exist and are purchasable before entering the transaction.
    for (const item of mergedItems) {
      const v = byId.get(item.variantId);
      if (!v || !v.product.isActive) {
        throw new ApiError(400, "One or more items are unavailable", { variantId: item.variantId });
      }
      if (item.quantity > v.stock) {
        throw new ApiError(409, "Insufficient stock for one or more items", {
          variantId: item.variantId,
          available: v.stock,
        });
      }
    }

    // Compute totals on the server using integer cents.
    const orderItemsData = mergedItems.map((item) => {
      const v = byId.get(item.variantId)!;
      const unitPriceCents = v.product.basePrice + (v.priceAdjustment ?? 0);
      const lineTotalCents = unitPriceCents * item.quantity;
      return {
        productId: v.productId,
        variantId: v.id,
        productName: v.product.name,
        ringSize: v.ringSize,
        unitPriceCents,
        quantity: item.quantity,
        lineTotalCents,
      };
    });

    const subtotalCents = orderItemsData.reduce((sum, i) => sum + i.lineTotalCents, 0);
    // Shipping and tax are not invented; shown as "To be confirmed" to the customer.
    const shippingCents: number | null = null;
    const taxCents: number | null = null;
    const totalCents = subtotalCents; // shipping/tax not charged now

    const orderNumber = generateOrderNumber();

    // Transaction: re-check stock and decrement atomically, then create order.
    // This prevents two customers from buying the last ring.
    const result = await prisma.$transaction(async (tx) => {
      // Re-check idempotency inside the transaction to close the race window.
      const existingInside = await tx.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { id: true },
      });
      if (existingInside) {
        return {
          order: await tx.order.findUniqueOrThrow({ where: { id: existingInside.id }, select: orderSelect }),
          reused: true,
        };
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
          // Determine reason for a clear, safe error (no PII).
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

      // Create the order. The unique constraint on idempotencyKey guards
      // against races; a collision throws so this whole transaction (including
      // stock changes) rolls back, and the outer handler returns the order
      // created by the concurrent request.
      return {
        order: await tx.order.create({
          data: {
            orderNumber,
            // New orders start as pending until the shop confirms them.
            status: "PENDING",
            paymentMethod: "CASH_ON_DELIVERY",
            customerName: input.customer.name,
            email: input.customer.email,
            phone: input.customer.phone,
            addressLine1: input.shippingAddress.line1,
            addressLine2: input.shippingAddress.line2 ?? null,
            city: input.shippingAddress.city,
            state: input.shippingAddress.state ?? null,
            postalCode: input.shippingAddress.postalCode,
            country: input.shippingAddress.country,
            subtotalCents,
            shippingCents,
            taxCents,
            totalCents,
            currency: "USD",
            idempotencyKey: input.idempotencyKey,
            items: { create: orderItemsData },
          },
          select: orderSelect,
        }),
        reused: false,
      };
    });

    return res
      .status(result.reused ? 200 : 201)
      .json({ order: result.order, idempotent: result.reused });
  } catch (err) {
    // A concurrent request with the same idempotency key won the race. The
    // transaction rolled back, so return that request's order instead.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const target = err.meta?.target as string[] | string | undefined;
      const targetStr = Array.isArray(target) ? target.join(",") : String(target ?? "");
      if (targetStr.includes("idempotencyKey")) {
        const body = createOrderSchema.safeParse(req.body);
        if (body.success) {
          const existing = await findOrderByIdempotencyKey(body.data.idempotencyKey);
          if (existing) return res.status(200).json({ order: existing, idempotent: true });
        }
      }
    }
    next(err);
  }
});

ordersRouter.get("/:orderNumber", async (req, res, next) => {
  try {
    const { orderNumber } = orderNumberParamSchema.parse(req.params);
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: orderSelect,
    });
    if (!order) {
      throw new ApiError(404, "Order not found");
    }
    // Only return safe order fields (no customer PII).
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

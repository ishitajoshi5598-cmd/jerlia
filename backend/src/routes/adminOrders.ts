import { Router } from "express";
import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { getAdmin, requireCsrf } from "../lib/adminAuth";
import {
  adminOrderEmailParamsSchema,
  adminOrderListQuerySchema,
  adminOrderParamsSchema,
  adminOrderStatusSchema,
} from "./adminSchemas";
import { fulfillmentTransitionSchema, recordRefundSchema } from "./fulfillmentSchemas";
import { releaseExpiredReservations } from "../lib/stockReservations";
import {
  getStoreSettings,
  isSellerDetailsComplete,
  missingSellerDetailLabels,
  type StoreSettingsRecord,
} from "../lib/storeSettings";
import { ensureInvoiceNumberForOrder } from "../lib/invoiceNumbering";
import { formatEngravingLabel, formatOrderOptionLine, parseOrderOptionSnapshots } from "../lib/productOptions";
import {
  dispatchNewOrderEmails,
  findOrderEmail,
  orderEmailSelect,
  queueOrderEmailsInTx,
  retryOrderEmail,
  SHIPPED_ORDER_EMAIL_TYPE,
} from "../lib/orderEmails";
import {
  ACTIVE_PRE_SHIPMENT_STATUSES,
  allowedFulfillmentTransitions,
  computeDispatchBy,
  isOrderLate,
  isPartiallyRefunded,
  isRefundDue,
} from "../lib/fulfillmentState";
import { performFulfillmentTransition, recordOrderRefund } from "../lib/fulfillmentService";
import { adminActionRateLimiter } from "../lib/adminActionRateLimit";

export const adminOrdersRouter = Router();

/** Only forward, sensible transitions are allowed. Completed/cancelled orders are terminal. */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

/**
 * New online-payment orders can only be fulfilled once paid. Unpaid orders can
 * still be cancelled. Legacy COD orders (paymentStatus null) behave as before.
 */
export function allowedNextStatuses(order: { status: OrderStatus; paymentStatus: PaymentStatus | null }): OrderStatus[] {
  if (order.paymentStatus && order.paymentStatus !== "PAID") {
    return ORDER_STATUS_TRANSITIONS[order.status].filter((status) => status === "CANCELLED");
  }
  return ORDER_STATUS_TRANSITIONS[order.status];
}

const orderListSelect = {
  id: true,
  orderNumber: true,
  status: true,
  paymentStatus: true,
  paymentMethod: true,
  customerName: true,
  email: true,
  subtotalCents: true,
  shippingCents: true,
  importDutyCents: true,
  totalCents: true,
  currency: true,
  createdAt: true,
  paidAt: true,
  fulfillmentStatus: true,
  version: true,
  dispatchDays: true,
  trackingNumber: true,
  carrier: true,
  shippedAt: true,
  expectedDeliveryDate: true,
  refunds: { select: { amountCents: true } },
  _count: { select: { items: true } },
} satisfies Prisma.OrderSelect;

const orderDetailSelect = {
  id: true,
  orderNumber: true,
  status: true,
  paymentStatus: true,
  paymentMethod: true,
  razorpayOrderId: true,
  razorpayPaymentId: true,
  paidAt: true,
  stockReleaseAt: true,
  stockReleasedAt: true,
  expiryCancelledAt: true,
  trackingNumber: true,
  carrier: true,
  trackingUrl: true,
  shippedAt: true,
  expectedDeliveryDate: true,
  fulfillmentStatus: true,
  version: true,
  dispatchDays: true,
  preHoldStatus: true,
  cancellationReason: true,
  invoiceNumber: true,
  invoiceFinancialYear: true,
  refundDecision: true,
  refundNote: true,
  refundDecidedAt: true,
  customerName: true,
  email: true,
  phone: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  state: true,
  postalCode: true,
  country: true,
  subtotalCents: true,
  shippingCents: true,
  taxCents: true,
  importDutyCents: true,
  importDutyRateBps: true,
  totalCents: true,
  currency: true,
  createdAt: true,
  updatedAt: true,
  items: {
    select: {
      productName: true,
      hsCode: true,
      ringSize: true,
      unitPriceCents: true,
      quantity: true,
      lineTotalCents: true,
      selectedOptions: true,
      engravingText: true,
      engravingPriceCents: true,
    },
  },
  refunds: {
    select: {
      id: true,
      amountCents: true,
      providerReference: true,
      note: true,
      createdByAdminId: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" as const },
  },
  events: {
    select: {
      id: true,
      type: true,
      fromStatus: true,
      toStatus: true,
      actorType: true,
      actorAdminId: true,
      internalNote: true,
      customerNote: true,
      metadata: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
  },
  emails: {
    select: orderEmailSelect,
    orderBy: { id: "asc" as const },
  },
} satisfies Prisma.OrderSelect;

const invoiceOrderSelect = orderDetailSelect;

type OrderListRow = Prisma.OrderGetPayload<{ select: typeof orderListSelect }>;

function summarizeOrderRow(row: OrderListRow) {
  const { _count, refunds, ...order } = row;
  const refundedCents = refunds.reduce((sum, refund) => sum + refund.amountCents, 0);
  const dispatchBy = order.fulfillmentStatus
    ? computeDispatchBy(order.createdAt, order.dispatchDays)
    : null;
  return {
    ...order,
    itemCount: _count.items,
    refundedCents,
    dispatchBy,
    isLate: isOrderLate(order),
    refundDue: isRefundDue({
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      refundedCents,
      totalCents: order.totalCents,
    }),
    partiallyRefunded: isPartiallyRefunded({
      fulfillmentStatus: order.fulfillmentStatus,
      refundedCents,
    }),
  };
}

async function getAdminOrderCounts() {
  const [statusGroups, preShipmentOrders, cancelledPaidOrders] = await Promise.all([
    prisma.order.groupBy({
      by: ["fulfillmentStatus"],
      _count: { _all: true },
    }),
    prisma.order.findMany({
      where: { fulfillmentStatus: { in: ACTIVE_PRE_SHIPMENT_STATUSES } },
      select: { createdAt: true, dispatchDays: true, fulfillmentStatus: true },
    }),
    prisma.order.findMany({
      where: { paymentStatus: "PAID", fulfillmentStatus: "CANCELLED" },
      select: { totalCents: true, refunds: { select: { amountCents: true } } },
    }),
  ]);

  const counts: Record<string, number> = {};
  for (const group of statusGroups) {
    if (group.fulfillmentStatus) counts[group.fulfillmentStatus] = group._count._all;
  }
  const late = preShipmentOrders.filter((order) => isOrderLate(order)).length;
  const refundDue = cancelledPaidOrders.filter((order) => {
    const refundedCents = order.refunds.reduce((sum, refund) => sum + refund.amountCents, 0);
    return refundedCents < order.totalCents;
  }).length;

  return {
    counts,
    toAccept: counts.PLACED ?? 0,
    inProduction: counts.IN_PRODUCTION ?? 0,
    readyToShip: counts.READY_TO_SHIP ?? 0,
    late,
    refundDue,
  };
}

adminOrdersRouter.get("/", async (req, res, next) => {
  try {
    const q = adminOrderListQuerySchema.parse(req.query);
    await releaseExpiredReservations();

    const where: Prisma.OrderWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.fulfillmentStatus ? { fulfillmentStatus: q.fulfillmentStatus } : {}),
      ...(q.search
        ? {
            OR: [
              { orderNumber: { contains: q.search, mode: "insensitive" } },
              { customerName: { contains: q.search, mode: "insensitive" } },
              { email: { contains: q.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const skip = (q.page - 1) * q.limit;
    let items: ReturnType<typeof summarizeOrderRow>[];
    let total: number;
    let counts: Awaited<ReturnType<typeof getAdminOrderCounts>>;

    if (q.filter) {
      const [rows, orderCounts] = await Promise.all([
        prisma.order.findMany({
          where,
          orderBy: { createdAt: "desc" },
          select: orderListSelect,
        }),
        getAdminOrderCounts(),
      ]);
      counts = orderCounts;
      const filtered = rows
        .map(summarizeOrderRow)
        .filter((order) => (q.filter === "LATE" ? order.isLate : order.refundDue));
      total = filtered.length;
      items = filtered.slice(skip, skip + q.limit);
    } else {
      const [rowCount, rows, orderCounts] = await Promise.all([
        prisma.order.count({ where }),
        prisma.order.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: q.limit,
          select: orderListSelect,
        }),
        getAdminOrderCounts(),
      ]);
      total = rowCount;
      items = rows.map(summarizeOrderRow);
      counts = orderCounts;
    }

    res.json({
      items,
      total,
      page: q.page,
      totalPages: Math.max(1, Math.ceil(total / q.limit)),
      counts: counts.counts,
      dashboard: counts,
    });
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.get("/dashboard", async (_req, res, next) => {
  try {
    await releaseExpiredReservations();
    const counts = await getAdminOrderCounts();
    res.json(counts);
  } catch (err) {
    next(err);
  }
});

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return ch;
    }
  });
}

const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function formatCents(cents: number): string {
  return usdFormatter.format(cents / 100);
}

function formatDate(date: Date | null): string {
  if (!date) return "—";
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function formatMultiline(text: string | null): string {
  if (!text) return "";
  return escapeHtml(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("<br />");
}

function renderInvoiceHtml(
  order: Prisma.OrderGetPayload<{ select: typeof invoiceOrderSelect }>,
  seller: StoreSettingsRecord,
  invoiceNumber: string
): string {
  const rows = order.items
    .map((item) => {
      const details = [
        ...parseOrderOptionSnapshots(item.selectedOptions).map(formatOrderOptionLine),
        ...(formatEngravingLabel(item.engravingText) ? [formatEngravingLabel(item.engravingText)!] : []),
      ];
      const detailsHtml =
        details.length > 0
          ? `<br /><span class="muted">${details.map(escapeHtml).join("<br />")}</span>`
          : "";
      return `
          <tr>
            <td>${escapeHtml(item.productName)}${detailsHtml}</td>
            <td>${escapeHtml(item.hsCode)}</td>
            <td>${escapeHtml(item.ringSize)}</td>
            <td class="num">${item.quantity}</td>
            <td class="num">${formatCents(item.unitPriceCents)}</td>
            <td class="num">${formatCents(item.lineTotalCents)}</td>
          </tr>`;
    })
    .join("");

  const shipping =
    order.shippingCents === null
      ? "—"
      : order.shippingCents === 0
        ? "$0.00"
        : formatCents(order.shippingCents);
  const duties = order.importDutyCents === null ? "—" : formatCents(order.importDutyCents);
  const dutyRate =
    order.importDutyRateBps === null
      ? ""
      : ` <span class="muted">(${(order.importDutyRateBps / 100).toFixed(2)}%)</span>`;
  const refundLine = order.refundDecision
    ? `<p><strong>Refund decision:</strong> ${escapeHtml(
        order.refundDecision === "REFUND" ? "Refund issued" : "No refund"
      )}${order.refundNote ? ` — ${escapeHtml(order.refundNote)}` : ""}${
        order.refundDecidedAt ? ` (${formatDate(order.refundDecidedAt)})` : ""
      }</p>`
    : "";
  const invoiceDate = order.paidAt ?? order.createdAt;
  const origin = seller.sellerCountryOfOrigin?.trim() || "India";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Jerlia Export Invoice ${escapeHtml(invoiceNumber)}</title>
  <style>
    body { font-family: Georgia, "Times New Roman", serif; color: #1c1a17; margin: 0; padding: 40px; background: #fcfaf6; }
    .invoice { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #ddd6c9; padding: 40px; }
    h1 { margin: 0; font-size: 30px; letter-spacing: 0.06em; }
    h2 { font-size: 16px; margin: 24px 0 8px; }
    .muted { color: #6b6358; }
    .header { display: flex; justify-content: space-between; gap: 24px; flex-wrap: wrap; border-bottom: 1px solid #ddd6c9; padding-bottom: 20px; }
    .meta p { margin: 4px 0; font-size: 14px; }
    .parties { display: flex; gap: 40px; flex-wrap: wrap; margin-top: 12px; font-size: 14px; line-height: 1.6; }
    .parties > div { flex: 1 1 300px; }
    .parties p { margin: 3px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #e7e1d6; text-align: left; }
    th { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #6b6358; }
    .num { text-align: right; white-space: nowrap; }
    .totals { margin-left: auto; width: 320px; margin-top: 20px; font-size: 14px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .totals .grand { border-top: 1px solid #1c1a17; margin-top: 6px; padding-top: 10px; font-weight: bold; }
    .declaration { margin-top: 28px; border: 1px solid #ddd6c9; background: #fcfaf6; padding: 14px 16px; font-size: 14px; line-height: 1.6; }
    .declaration p { margin: 3px 0; }
    .footer { margin-top: 32px; font-size: 12px; color: #6b6358; border-top: 1px solid #ddd6c9; padding-top: 16px; }
    @media print { body { background: #ffffff; padding: 0; } .invoice { border: 0; padding: 0; } }
  </style>
</head>
<body>
  <div class="invoice">
    <div class="header">
      <div>
        <h1>JERLIA</h1>
        <p class="muted">Export invoice · Prices in USD</p>
      </div>
      <div class="meta">
        <p><strong>Invoice number:</strong> ${escapeHtml(invoiceNumber)}</p>
        <p><strong>Invoice date:</strong> ${formatDate(invoiceDate)}</p>
        <p><strong>Order number:</strong> ${escapeHtml(order.orderNumber)}</p>
        <p><strong>Order date:</strong> ${formatDate(order.createdAt)}</p>
        <p><strong>Payment status:</strong> PAID</p>
        <p><strong>Payment reference:</strong> ${order.razorpayPaymentId ? escapeHtml(order.razorpayPaymentId) : "—"}</p>
      </div>
    </div>

    <div class="parties">
      <div>
        <h2>Exporter (Seller)</h2>
        <strong>${escapeHtml(seller.sellerLegalName ?? "")}</strong><br />
        ${formatMultiline(seller.sellerAddress)}
        <p>GSTIN: ${escapeHtml(seller.sellerGstin ?? "")}</p>
        <p>IEC: ${escapeHtml(seller.sellerIec ?? "")}</p>
        <p>LUT reference: ${escapeHtml(seller.sellerLutReference ?? "")}</p>
        <p>Country of origin: ${escapeHtml(origin)}</p>
      </div>
      <div>
        <h2>Buyer / Consignee</h2>
        <strong>${escapeHtml(order.customerName)}</strong><br />
        ${escapeHtml(order.email)}<br />
        ${escapeHtml(order.phone)}<br />
        ${escapeHtml(order.addressLine1)}<br />
        ${order.addressLine2 ? `${escapeHtml(order.addressLine2)}<br />` : ""}
        ${escapeHtml(order.city)}${order.state ? `, ${escapeHtml(order.state)}` : ""} ${escapeHtml(order.postalCode)}<br />
        ${escapeHtml(order.country)}
      </div>
    </div>

    <h2>Items</h2>
    <table>
      <thead>
        <tr>
          <th>Product</th>
          <th>HS code</th>
          <th>Size</th>
          <th class="num">Qty</th>
          <th class="num">Unit price (USD)</th>
          <th class="num">Line total (USD)</th>
        </tr>
      </thead>
      <tbody>${rows}
      </tbody>
    </table>

    <div class="totals">
      <div><span>Subtotal</span><span>${formatCents(order.subtotalCents)}</span></div>
      <div><span>Shipping</span><span>${shipping}</span></div>
      <div><span>US import duties included${dutyRate}</span><span>${duties}</span></div>
      <div class="grand"><span>Total paid (${escapeHtml(order.currency)})</span><span>${formatCents(order.totalCents)}</span></div>
    </div>

    <div class="declaration">
      <p><strong>Supply meant for export under LUT without payment of IGST</strong></p>
      <p>Country of origin: ${escapeHtml(origin)}</p>
    </div>

    <div class="footer">
      <p><strong>Order status:</strong> ${escapeHtml(order.status)}</p>
      ${refundLine}
      <p>Payment method: Online payment via Razorpay${order.razorpayOrderId ? ` (${escapeHtml(order.razorpayOrderId)})` : ""}.</p>
      <p>Payment reference: ${order.razorpayPaymentId ? escapeHtml(order.razorpayPaymentId) : "—"}</p>
    </div>
  </div>
</body>
</html>
`;
}

type OrderDetailRow = Prisma.OrderGetPayload<{ select: typeof orderDetailSelect }>;

async function buildAdminOrderDetail(order: OrderDetailRow) {
  const adminIds = Array.from(
    new Set(
      [
        ...order.events.map((event) => event.actorAdminId),
        ...order.refunds.map((refund) => refund.createdByAdminId),
      ].filter((id): id is number => typeof id === "number")
    )
  );
  const admins = adminIds.length
    ? await prisma.adminUser.findMany({
        where: { id: { in: adminIds } },
        select: { id: true, email: true },
      })
    : [];
  const adminEmailById = new Map(admins.map((admin) => [admin.id, admin.email]));

  const refundedCents = order.refunds.reduce((sum, refund) => sum + refund.amountCents, 0);
  const dispatchBy = order.fulfillmentStatus
    ? computeDispatchBy(order.createdAt, order.dispatchDays)
    : null;
  const isPaid = order.paymentStatus === "PAID";
  const { id: _id, ...orderResponse } = order;

  return {
    ...orderResponse,
    allowedNextStatuses: allowedNextStatuses(order),
    allowedFulfillmentTransitions: order.fulfillmentStatus
      ? allowedFulfillmentTransitions(order.fulfillmentStatus, {
          preHoldStatus: order.preHoldStatus,
          isPaid,
        })
      : [],
    refundedCents,
    dispatchBy,
    isLate: isOrderLate(order),
    refundDue: isRefundDue({
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      refundedCents,
      totalCents: order.totalCents,
    }),
    partiallyRefunded: isPartiallyRefunded({
      fulfillmentStatus: order.fulfillmentStatus,
      refundedCents,
    }),
    events: order.events.map((event) => ({
      ...event,
      actorEmail: event.actorAdminId ? adminEmailById.get(event.actorAdminId) ?? null : null,
    })),
    refunds: order.refunds.map((refund) => ({
      ...refund,
      createdByEmail: refund.createdByAdminId
        ? adminEmailById.get(refund.createdByAdminId) ?? null
        : null,
    })),
  };
}

adminOrdersRouter.get("/:orderNumber/invoice", async (req, res, next) => {
  try {
    const { orderNumber } = adminOrderParamsSchema.parse(req.params);
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: invoiceOrderSelect,
    });
    if (!order) throw new ApiError(404, "Order not found");
    if (order.paymentStatus !== "PAID") {
      throw new ApiError(409, "Invoices are available only for paid orders");
    }

    const seller = await getStoreSettings();
    if (!isSellerDetailsComplete(seller)) {
      const missing = missingSellerDetailLabels(seller);
      throw new ApiError(
        409,
        `Invoice download is blocked until seller details are complete in Settings (missing: ${missing.join(", ")}).`
      );
    }

    const invoiceNumber = order.invoiceNumber ?? (await ensureInvoiceNumberForOrder(order.id));
    if (!invoiceNumber) {
      throw new ApiError(409, "Invoices are available only for paid orders");
    }

    const filename = `invoice-${invoiceNumber.replace(/[^A-Za-z0-9-]+/g, "-")}.html`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
    res.send(renderInvoiceHtml(order, seller, invoiceNumber));
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.get("/:orderNumber", async (req, res, next) => {
  try {
    const { orderNumber } = adminOrderParamsSchema.parse(req.params);
    await releaseExpiredReservations();
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: orderDetailSelect,
    });
    if (!order) throw new ApiError(404, "Order not found");

    res.json({ order: await buildAdminOrderDetail(order) });
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.post(
  "/:orderNumber/fulfillment",
  requireCsrf,
  adminActionRateLimiter,
  async (req, res, next) => {
    try {
      const { orderNumber } = adminOrderParamsSchema.parse(req.params);
      const input = fulfillmentTransitionSchema.parse(req.body);
      const admin = getAdmin(req);
      if (!admin) throw new ApiError(401, "Authentication required");

      const result = await performFulfillmentTransition({
        orderNumber,
        input,
        adminId: admin.id,
      });
      if (result.queuedEmailTypes.length > 0) {
        await dispatchNewOrderEmails(result.orderId, result.queuedEmailTypes);
      }

      const order = await prisma.order.findUnique({
        where: { orderNumber },
        select: orderDetailSelect,
      });
      if (!order) throw new ApiError(404, "Order not found");
      res.json({ idempotent: result.idempotent, order: await buildAdminOrderDetail(order) });
    } catch (err) {
      next(err);
    }
  }
);

adminOrdersRouter.post(
  "/:orderNumber/refunds",
  requireCsrf,
  adminActionRateLimiter,
  async (req, res, next) => {
    try {
      const { orderNumber } = adminOrderParamsSchema.parse(req.params);
      const input = recordRefundSchema.parse(req.body);
      const admin = getAdmin(req);
      if (!admin) throw new ApiError(401, "Authentication required");

      const result = await recordOrderRefund({
        orderNumber,
        input,
        adminId: admin.id,
      });
      if (result.queuedEmailTypes.length > 0) {
        await dispatchNewOrderEmails(result.orderId, result.queuedEmailTypes);
      }

      const order = await prisma.order.findUnique({
        where: { orderNumber },
        select: orderDetailSelect,
      });
      if (!order) throw new ApiError(404, "Order not found");
      res.json({ idempotent: result.idempotent, order: await buildAdminOrderDetail(order) });
    } catch (err) {
      next(err);
    }
  }
);

adminOrdersRouter.patch("/:orderNumber/status", requireCsrf, async (req, res, next) => {
  try {
    const { orderNumber } = adminOrderParamsSchema.parse(req.params);
    const input = adminOrderStatusSchema.parse(req.body);
    const nextStatus = input.status;
    const hasTrackingInput = input.trackingNumber !== undefined || input.carrier !== undefined;

    if (nextStatus === "SHIPPED") {
      if (!input.trackingNumber || !input.carrier) {
        throw new ApiError(400, "Tracking number and carrier are required when marking an order shipped");
      }
    } else if (hasTrackingInput) {
      throw new ApiError(400, "Tracking number and carrier can only be added when marking an order shipped");
    }

    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({
        where: { orderNumber },
        select: {
          id: true,
          status: true,
          paymentStatus: true,
          stockReleasedAt: true,
          items: { select: { variantId: true, quantity: true } },
        },
      });
      if (!current) throw new ApiError(404, "Order not found");

      const allowed = allowedNextStatuses(current);
      if (!allowed.includes(nextStatus)) {
        throw new ApiError(409, `Cannot change order status from ${current.status} to ${nextStatus}`);
      }

      const isPaid = current.paymentStatus === "PAID";
      const hasRefundInput = input.refundDecision !== undefined || input.refundNote !== undefined;
      if (nextStatus === "CANCELLED" && isPaid) {
        if (!input.refundDecision) {
          throw new ApiError(400, "A refund decision is required to cancel a paid order");
        }
      } else if (hasRefundInput) {
        throw new ApiError(400, "A refund decision can only be recorded when cancelling a paid order");
      }

      const now = new Date();
      const updateData: Prisma.OrderUpdateManyMutationInput = { status: nextStatus };
      let restoreStock = false;
      if (nextStatus === "SHIPPED") {
        updateData.trackingNumber = input.trackingNumber;
        updateData.carrier = input.carrier;
        updateData.shippedAt = now;
      }
      if (nextStatus === "CANCELLED") {
        if (isPaid) {
          updateData.refundDecision = input.refundDecision;
          updateData.refundNote = input.refundNote ?? null;
          updateData.refundDecidedAt = now;
        }
        // Only restore stock if it is still held by this order (expired
        // reservations have already been returned to inventory).
        if (current.stockReleasedAt === null) {
          restoreStock = true;
          updateData.stockReleasedAt = now;
        }
      }

      // Guarded update: only the request that actually changes the status may
      // restore stock, so a double click cannot restore it twice.
      const updated = await tx.order.updateMany({
        where: { id: current.id, status: current.status },
        data: updateData,
      });
      if (updated.count !== 1) {
        throw new ApiError(409, "Order status changed. Please refresh and try again.");
      }

      if (restoreStock) {
        for (const item of current.items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      if (nextStatus === "SHIPPED") {
        // Unique (orderId, type) means the shipped email is queued once per order.
        await queueOrderEmailsInTx(tx, current.id, [SHIPPED_ORDER_EMAIL_TYPE]);
      }

      const order = await tx.order.findUniqueOrThrow({ where: { id: current.id }, select: orderDetailSelect });
      return { order, shippedOrderId: nextStatus === "SHIPPED" ? current.id : null };
    });

    if (result.shippedOrderId !== null) {
      await dispatchNewOrderEmails(result.shippedOrderId, [SHIPPED_ORDER_EMAIL_TYPE]);
    }

    const { id: _id, ...orderResponse } = result.order;
    res.json({ order: { ...orderResponse, allowedNextStatuses: allowedNextStatuses(result.order) } });
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.post("/:orderNumber/emails/:emailId/retry", requireCsrf, async (req, res, next) => {
  try {
    const { orderNumber, emailId } = adminOrderEmailParamsSchema.parse(req.params);
    const order = await prisma.order.findUnique({ where: { orderNumber }, select: { id: true } });
    if (!order) throw new ApiError(404, "Order not found");

    const existing = await findOrderEmail(emailId, order.id);
    if (!existing) throw new ApiError(404, "Email record not found");
    if (existing.status === "SENT") throw new ApiError(409, "Email has already been sent");
    if (existing.status === "SENDING") throw new ApiError(409, "Email is already being sent");

    const email = await retryOrderEmail(order.id, emailId);
    res.json({ email: email ?? existing });
  } catch (err) {
    next(err);
  }
});

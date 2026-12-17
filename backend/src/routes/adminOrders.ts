import { Router } from "express";
import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { requireCsrf } from "../lib/adminAuth";
import { adminOrderListQuerySchema, adminOrderParamsSchema, adminOrderStatusSchema } from "./adminSchemas";
import { releaseExpiredReservations } from "../lib/stockReservations";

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
  _count: { select: { items: true } },
} satisfies Prisma.OrderSelect;

const orderDetailSelect = {
  orderNumber: true,
  status: true,
  paymentStatus: true,
  paymentMethod: true,
  razorpayOrderId: true,
  razorpayPaymentId: true,
  paidAt: true,
  stockReleaseAt: true,
  stockReleasedAt: true,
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
      ringSize: true,
      unitPriceCents: true,
      quantity: true,
      lineTotalCents: true,
    },
  },
} satisfies Prisma.OrderSelect;

const invoiceOrderSelect = orderDetailSelect;

adminOrdersRouter.get("/", async (req, res, next) => {
  try {
    const q = adminOrderListQuerySchema.parse(req.query);
    await releaseExpiredReservations();

    const where: Prisma.OrderWhereInput = {
      ...(q.status ? { status: q.status } : {}),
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
    const [total, rows] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: q.limit,
        select: orderListSelect,
      }),
    ]);

    const items = rows.map(({ _count, ...order }) => ({ ...order, itemCount: _count.items }));

    res.json({
      items,
      total,
      page: q.page,
      totalPages: Math.max(1, Math.ceil(total / q.limit)),
    });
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

function renderInvoiceHtml(order: Prisma.OrderGetPayload<{ select: typeof invoiceOrderSelect }>): string {
  const rows = order.items
    .map(
      (item) => `
          <tr>
            <td>${escapeHtml(item.productName)}</td>
            <td>${escapeHtml(item.ringSize)}</td>
            <td class="num">${item.quantity}</td>
            <td class="num">${formatCents(item.unitPriceCents)}</td>
            <td class="num">${formatCents(item.lineTotalCents)}</td>
          </tr>`
    )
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

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Jerlia Invoice ${escapeHtml(order.orderNumber)}</title>
  <style>
    body { font-family: Georgia, "Times New Roman", serif; color: #1c1a17; margin: 0; padding: 40px; background: #fcfaf6; }
    .invoice { max-width: 760px; margin: 0 auto; background: #ffffff; border: 1px solid #ddd6c9; padding: 40px; }
    h1 { margin: 0; font-size: 30px; letter-spacing: 0.06em; }
    h2 { font-size: 18px; margin: 28px 0 10px; }
    .muted { color: #6b6358; }
    .header { display: flex; justify-content: space-between; gap: 24px; flex-wrap: wrap; border-bottom: 1px solid #ddd6c9; padding-bottom: 20px; }
    .meta p { margin: 4px 0; font-size: 14px; }
    .parties { display: flex; gap: 40px; flex-wrap: wrap; margin-top: 24px; font-size: 14px; line-height: 1.6; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #e7e1d6; text-align: left; }
    th { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #6b6358; }
    .num { text-align: right; white-space: nowrap; }
    .totals { margin-left: auto; width: 300px; margin-top: 20px; font-size: 14px; }
    .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
    .totals .grand { border-top: 1px solid #1c1a17; margin-top: 6px; padding-top: 10px; font-weight: bold; }
    .footer { margin-top: 36px; font-size: 12px; color: #6b6358; border-top: 1px solid #ddd6c9; padding-top: 16px; }
    @media print { body { background: #ffffff; padding: 0; } .invoice { border: 0; padding: 0; } }
  </style>
</head>
<body>
  <div class="invoice">
    <div class="header">
      <div>
        <h1>JERLIA</h1>
        <p class="muted">Fine rings · Prices in USD</p>
      </div>
      <div class="meta">
        <p><strong>Invoice:</strong> ${escapeHtml(order.orderNumber)}</p>
        <p><strong>Order date:</strong> ${formatDate(order.createdAt)}</p>
        <p><strong>Paid:</strong> ${formatDate(order.paidAt)}</p>
        <p><strong>Payment status:</strong> PAID</p>
        ${order.razorpayPaymentId ? `<p><strong>Payment reference:</strong> ${escapeHtml(order.razorpayPaymentId)}</p>` : ""}
      </div>
    </div>

    <div class="parties">
      <div>
        <h2>Billed to</h2>
        ${escapeHtml(order.customerName)}<br />
        ${escapeHtml(order.email)}<br />
        ${escapeHtml(order.phone)}
      </div>
      <div>
        <h2>Ship to</h2>
        ${escapeHtml(order.customerName)}<br />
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
          <th>Size</th>
          <th class="num">Qty</th>
          <th class="num">Unit price</th>
          <th class="num">Line total</th>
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

    <div class="footer">
      <p><strong>Order status:</strong> ${escapeHtml(order.status)}</p>
      ${refundLine}
      <p>Payment method: Online payment via Razorpay${order.razorpayOrderId ? ` (${escapeHtml(order.razorpayOrderId)})` : ""}.</p>
      <p>Thank you for shopping with Jerlia.</p>
    </div>
  </div>
</body>
</html>
`;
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

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="invoice-${order.orderNumber}.html"`);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
    res.send(renderInvoiceHtml(order));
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

    res.json({ order: { ...order, allowedNextStatuses: allowedNextStatuses(order) } });
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.patch("/:orderNumber/status", requireCsrf, async (req, res, next) => {
  try {
    const { orderNumber } = adminOrderParamsSchema.parse(req.params);
    const input = adminOrderStatusSchema.parse(req.body);
    const nextStatus = input.status;

    const order = await prisma.$transaction(async (tx) => {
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

      return tx.order.findUniqueOrThrow({ where: { id: current.id }, select: orderDetailSelect });
    });

    res.json({ order: { ...order, allowedNextStatuses: allowedNextStatuses(order) } });
  } catch (err) {
    next(err);
  }
});

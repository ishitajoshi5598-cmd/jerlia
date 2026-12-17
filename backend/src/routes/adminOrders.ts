import { Router } from "express";
import { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { requireCsrf } from "../lib/adminAuth";
import { adminOrderListQuerySchema, adminOrderParamsSchema, adminOrderStatusSchema } from "./adminSchemas";

export const adminOrdersRouter = Router();

/** Only forward, sensible transitions are allowed. Completed/cancelled orders are terminal. */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const orderListSelect = {
  orderNumber: true,
  status: true,
  paymentMethod: true,
  customerName: true,
  email: true,
  totalCents: true,
  currency: true,
  createdAt: true,
  _count: { select: { items: true } },
} satisfies Prisma.OrderSelect;

const orderDetailSelect = {
  orderNumber: true,
  status: true,
  paymentMethod: true,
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

adminOrdersRouter.get("/", async (req, res, next) => {
  try {
    const q = adminOrderListQuerySchema.parse(req.query);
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

adminOrdersRouter.get("/:orderNumber", async (req, res, next) => {
  try {
    const { orderNumber } = adminOrderParamsSchema.parse(req.params);
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: orderDetailSelect,
    });
    if (!order) throw new ApiError(404, "Order not found");

    res.json({ order: { ...order, allowedNextStatuses: ORDER_STATUS_TRANSITIONS[order.status] } });
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.patch("/:orderNumber/status", requireCsrf, async (req, res, next) => {
  try {
    const { orderNumber } = adminOrderParamsSchema.parse(req.params);
    const { status: nextStatus } = adminOrderStatusSchema.parse(req.body);

    const order = await prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({
        where: { orderNumber },
        select: {
          id: true,
          status: true,
          items: { select: { variantId: true, quantity: true } },
        },
      });
      if (!current) throw new ApiError(404, "Order not found");

      const allowed = ORDER_STATUS_TRANSITIONS[current.status];
      if (!allowed.includes(nextStatus)) {
        throw new ApiError(409, `Cannot change order status from ${current.status} to ${nextStatus}`);
      }

      // Guarded update: only the request that actually changes the status may
      // restore stock, so a double click cannot restore it twice.
      const updated = await tx.order.updateMany({
        where: { id: current.id, status: current.status },
        data: { status: nextStatus },
      });
      if (updated.count !== 1) {
        throw new ApiError(409, "Order status changed. Please refresh and try again.");
      }

      if (nextStatus === "CANCELLED") {
        for (const item of current.items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      return tx.order.findUniqueOrThrow({ where: { id: current.id }, select: orderDetailSelect });
    });

    res.json({ order: { ...order, allowedNextStatuses: ORDER_STATUS_TRANSITIONS[order.status] } });
  } catch (err) {
    next(err);
  }
});

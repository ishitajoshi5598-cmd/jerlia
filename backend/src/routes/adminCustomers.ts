import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { customerIdFor } from "../lib/customerId";

/** Read-only customers grouped from orders, addressed by opaque ids. */
export const adminCustomersRouter = Router();

const customerIdSchema = z.string().regex(/^[a-f0-9]{24}$/);

async function loadCustomerGroups() {
  const orders = await prisma.order.findMany({
    select: {
      email: true,
      customerName: true,
      totalCents: true,
      refunds: { select: { amountCents: true } },
      paymentStatus: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
  const map = new Map<
    string,
    { email: string; name: string; orders: number; spentCents: number; lastOrderAt: Date }
  >();
  for (const order of orders) {
    const key = order.email.trim().toLowerCase();
    const entry =
      map.get(key) ??
      { email: key, name: order.customerName, orders: 0, spentCents: 0, lastOrderAt: order.createdAt };
    entry.orders += 1;
    if (order.paymentStatus === "PAID") {
      const refunded = order.refunds.reduce((sum, refund) => sum + refund.amountCents, 0);
      entry.spentCents += order.totalCents - refunded;
    }
    if (order.createdAt > entry.lastOrderAt) entry.lastOrderAt = order.createdAt;
    map.set(key, entry);
  }
  return [...map.values()];
}

adminCustomersRouter.get("/", async (_req, res, next) => {
  try {
    const groups = await loadCustomerGroups();
    res.json({
      customers: groups.map((group) => ({
        id: customerIdFor(group.email),
        name: group.name,
        email: group.email,
        orders: group.orders,
        spentCents: group.spentCents,
        lastOrderAt: group.lastOrderAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminCustomersRouter.get("/:id", async (req, res, next) => {
  try {
    const id = customerIdSchema.parse(req.params.id);
    const groups = await loadCustomerGroups();
    const match = groups.find((group) => customerIdFor(group.email) === id);
    if (!match) {
      res.status(404).json({ error: "Customer not found" });
      return;
    }
    const orders = await prisma.order.findMany({
      where: { email: { equals: match.email, mode: "insensitive" } },
      orderBy: { createdAt: "desc" },
      select: {
        orderNumber: true,
        createdAt: true,
        totalCents: true,
        paymentStatus: true,
        fulfillmentStatus: true,
        city: true,
        country: true,
      },
    });
    res.json({
      customer: {
        id,
        name: match.name,
        email: match.email,
        orders: match.orders,
        spentCents: match.spentCents,
        city: orders[0]?.city ?? null,
        country: orders[0]?.country ?? null,
        orderItems: orders,
      },
    });
  } catch (err) {
    next(err);
  }
});

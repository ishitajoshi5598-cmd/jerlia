import { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export const STOCK_RESERVATION_MINUTES = 30;
const UNPAID_STATUSES: PaymentStatus[] = ["AWAITING_PAYMENT", "PAYMENT_FAILED"];

export function reservationExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + STOCK_RESERVATION_MINUTES * 60 * 1000);
}

/**
 * Releases stock held by unpaid orders whose 30-minute reservation has expired
 * and cancels those orders automatically, so they no longer stay Pending with
 * a failed payment. Each order is released at most once (guarded by
 * stockReleasedAt), so repeated sweeps or races with payment verification
 * cannot double-restore stock.
 */
export async function releaseExpiredReservations(now: Date = new Date()): Promise<number> {
  let releasedCount = 0;

  // Process in batches in case there is a backlog.
  for (let batch = 0; batch < 100; batch += 1) {
    const expired = await prisma.order.findMany({
      where: {
        stockReleaseAt: { lte: now },
        stockReleasedAt: null,
        status: "PENDING",
        paymentStatus: { in: UNPAID_STATUSES },
      },
      select: { id: true },
      orderBy: { stockReleaseAt: "asc" },
      take: 100,
    });

    if (expired.length === 0) break;

    for (const { id } of expired) {
      const released = await prisma.$transaction(async (tx) => {
        const updated = await tx.order.updateMany({
          where: {
            id,
            stockReleasedAt: null,
            status: "PENDING",
            stockReleaseAt: { lte: now },
            paymentStatus: { in: UNPAID_STATUSES },
          },
          data: {
            status: "CANCELLED",
            paymentStatus: "PAYMENT_FAILED",
            stockReleasedAt: now,
            expiryCancelledAt: now,
            version: { increment: 1 },
          },
        });
        if (updated.count !== 1) return false;

        await tx.orderEvent.create({
          data: {
            orderId: id,
            type: "AUTO_CANCELLED",
            fromStatus: null,
            toStatus: null,
            actorType: "SYSTEM",
            internalNote: "Payment hold expired",
            metadata: { reason: "RESERVATION_EXPIRED" },
          },
        });

        const items = await tx.orderItem.findMany({
          where: { orderId: id },
          select: { variantId: true, quantity: true },
        });
        for (const item of items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
        return true;
      });

      if (released) releasedCount += 1;
    }

    if (expired.length < 100) break;
  }

  return releasedCount;
}

type Tx = Prisma.TransactionClient;

/**
 * Attempts to reserve stock again for a late payment whose reservation was
 * already released. Returns true only if every item could be reserved.
 */
export async function tryReserveStockForLatePayment(tx: Tx, orderId: number): Promise<boolean> {
  const items = await tx.orderItem.findMany({
    where: { orderId },
    select: { variantId: true, quantity: true },
  });
  const reserved: { variantId: number; quantity: number }[] = [];

  for (const item of items) {
    const updated = await tx.productVariant.updateMany({
      where: { id: item.variantId, stock: { gte: item.quantity } },
      data: { stock: { decrement: item.quantity } },
    });
    if (updated.count !== 1) {
      // Roll back any partial decrements made in this transaction.
      for (const done of reserved) {
        await tx.productVariant.update({
          where: { id: done.variantId },
          data: { stock: { increment: done.quantity } },
        });
      }
      return false;
    }
    reserved.push(item);
  }

  return true;
}

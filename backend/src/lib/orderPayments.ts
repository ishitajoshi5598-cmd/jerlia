import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { tryReserveStockForLatePayment } from "./stockReservations";

export type PaidOrderResult = {
  found: boolean;
  changed: boolean;
  alreadyPaid: boolean;
  orderId: number | null;
};

type OrderUniqueWhere = { orderNumber: string } | { razorpayOrderId: string };

export async function markOrderPaidInTx(
  tx: Prisma.TransactionClient,
  where: OrderUniqueWhere,
  paymentId: string | null,
  now: Date = new Date()
): Promise<PaidOrderResult> {
  const current = await tx.order.findUnique({
    where,
    select: { id: true, paymentStatus: true, stockReleasedAt: true },
  });
  if (!current) return { found: false, changed: false, alreadyPaid: false, orderId: null };

  if (current.paymentStatus === "PAID") {
    return { found: true, changed: false, alreadyPaid: true, orderId: current.id };
  }

  const updated = await tx.order.updateMany({
    where: {
      id: current.id,
      OR: [{ paymentStatus: null }, { paymentStatus: { not: "PAID" } }],
    },
    data: {
      paymentStatus: "PAID",
      ...(paymentId ? { razorpayPaymentId: paymentId } : {}),
      paidAt: now,
      stockReleaseAt: null,
    },
  });
  if (updated.count !== 1) {
    // Another concurrent verification/webhook marked it paid first.
    return { found: true, changed: false, alreadyPaid: true, orderId: current.id };
  }

  // Re-read after the guarded update: an expiry sweep may have released the
  // reservation between our first read and this update. If the 30-minute
  // reservation was released before this payment arrived, try to reserve the
  // stock again. If unavailable, the order is still recorded as paid so the
  // payment is never lost.
  const afterUpdate = await tx.order.findUnique({
    where: { id: current.id },
    select: { stockReleasedAt: true },
  });
  if (afterUpdate?.stockReleasedAt) {
    const reserved = await tryReserveStockForLatePayment(tx, current.id);
    if (reserved) {
      await tx.order.update({ where: { id: current.id }, data: { stockReleasedAt: null } });
    }
  }

  return { found: true, changed: true, alreadyPaid: false, orderId: current.id };
}

export async function markOrderPaidByOrderNumber(orderNumber: string, paymentId: string | null) {
  return prisma.$transaction((tx) => markOrderPaidInTx(tx, { orderNumber }, paymentId));
}

export async function markOrderPaidByRazorpayOrderId(razorpayOrderId: string, paymentId: string | null) {
  return prisma.$transaction((tx) => markOrderPaidInTx(tx, { razorpayOrderId }, paymentId));
}

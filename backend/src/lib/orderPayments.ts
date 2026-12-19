import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { tryReserveStockForLatePayment } from "./stockReservations";
import { allocateInvoiceNumberInTx } from "./invoiceNumbering";
import { dispatchNewOrderEmails, PAID_ORDER_EMAIL_TYPES, queueOrderEmailsInTx } from "./orderEmails";

export type PaidOrderResult = {
  found: boolean;
  changed: boolean;
  alreadyPaid: boolean;
  orderId: number | null;
};

type OrderUniqueWhere = { orderNumber: string } | { razorpayOrderId: string };

type PaymentActorType = "SYSTEM" | "WEBHOOK";

export async function markOrderPaidInTx(
  tx: Prisma.TransactionClient,
  where: OrderUniqueWhere,
  paymentId: string | null,
  now: Date = new Date(),
  actorType: PaymentActorType = "SYSTEM"
): Promise<PaidOrderResult> {
  const current = await tx.order.findUnique({
    where,
    select: {
      id: true,
      paymentStatus: true,
      stockReleasedAt: true,
      status: true,
      invoiceNumber: true,
      fulfillmentStatus: true,
    },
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
      fulfillmentStatus: "PLACED",
      version: { increment: 1 },
    },
  });
  if (updated.count !== 1) {
    // Another concurrent verification/webhook marked it paid first.
    return { found: true, changed: false, alreadyPaid: true, orderId: current.id };
  }

  // The audit trail records the payment verification and entry into the
  // fulfilment workflow in the same transaction as the payment itself.
  const paymentEvent = await tx.orderEvent.create({
    data: {
      orderId: current.id,
      type: "PAYMENT_VERIFIED",
      fromStatus: null,
      toStatus: "PLACED",
      actorType,
      metadata: {},
    },
  });

  // Allocate this paid order's own sequential invoice number for the Indian
  // financial year inside the same transaction as the payment record.
  if (!current.invoiceNumber) {
    const invoice = await allocateInvoiceNumberInTx(tx, now);
    await tx.order.update({
      where: { id: current.id },
      data: {
        invoiceNumber: invoice.invoiceNumber,
        invoiceFinancialYear: invoice.financialYear,
      },
    });
  }

  // Queue the customer receipt and admin alert once per paid order. The
  // unique (orderId, type, orderEventId) constraint plus skipDuplicates keeps
  // this safe even if a duplicate payment notification arrives.
  await queueOrderEmailsInTx(tx, current.id, PAID_ORDER_EMAIL_TYPES, paymentEvent.id);

  // Re-read after the guarded update: an expiry sweep may have released the
  // reservation (and auto-cancelled the order) between our first read and
  // this update. If the 30-minute reservation was released before this
  // payment arrived, try to reserve the stock again. If unavailable, the
  // order is still recorded as paid so the payment is never lost.
  const afterUpdate = await tx.order.findUnique({
    where: { id: current.id },
    select: { stockReleasedAt: true, status: true, expiryCancelledAt: true },
  });
  const reviveExpiredOrder =
    afterUpdate?.status === "CANCELLED" && afterUpdate.expiryCancelledAt !== null;

  if (reviveExpiredOrder) {
    await tx.order.update({
      where: { id: current.id },
      data: { status: "PENDING", expiryCancelledAt: null },
    });
  }
  if (afterUpdate?.stockReleasedAt) {
    const reserved = await tryReserveStockForLatePayment(tx, current.id);
    if (reserved) {
      await tx.order.update({ where: { id: current.id }, data: { stockReleasedAt: null } });
    }
  }

  return { found: true, changed: true, alreadyPaid: false, orderId: current.id };
}

export async function markOrderPaidByOrderNumber(
  orderNumber: string,
  paymentId: string | null,
  actorType: PaymentActorType = "SYSTEM"
) {
  const result = await prisma.$transaction((tx) => markOrderPaidInTx(tx, { orderNumber }, paymentId, new Date(), actorType));
  if (result.changed && result.orderId !== null) {
    await dispatchNewOrderEmails(result.orderId, PAID_ORDER_EMAIL_TYPES);
  }
  return result;
}

export async function markOrderPaidByRazorpayOrderId(
  razorpayOrderId: string,
  paymentId: string | null,
  actorType: PaymentActorType = "SYSTEM"
) {
  const result = await prisma.$transaction((tx) =>
    markOrderPaidInTx(tx, { razorpayOrderId }, paymentId, new Date(), actorType)
  );
  if (result.changed && result.orderId !== null) {
    await dispatchNewOrderEmails(result.orderId, PAID_ORDER_EMAIL_TYPES);
  }
  return result;
}

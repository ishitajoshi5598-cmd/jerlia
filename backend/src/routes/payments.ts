import { createHash } from "crypto";
import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { getRazorpayWebhookSecret, verifyWebhookSignature } from "../lib/razorpay";
import { markOrderPaidInTx } from "../lib/orderPayments";
import { isFakePaymentOrderId } from "../lib/paymentProvider";
import { dispatchNewOrderEmails, PAID_ORDER_EMAIL_TYPES } from "../lib/orderEmails";

const paymentEntitySchema = z.looseObject({
  id: z.string().min(1),
  order_id: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().min(3),
  status: z.string().optional(),
});

const orderEntitySchema = z.looseObject({
  id: z.string().min(1),
  amount: z.number().int().positive().optional(),
  amount_paid: z.number().int().nonnegative().optional(),
  currency: z.string().min(3).optional(),
});

const paymentEventPayloadSchema = z.looseObject({
  payment: z.looseObject({ entity: paymentEntitySchema }),
});

const orderPaidPayloadSchema = z.looseObject({
  order: z.looseObject({ entity: orderEntitySchema }),
  payment: z
    .looseObject({
      entity: z
        .looseObject({
          id: z.string().min(1),
          order_id: z.string().min(1).optional(),
          amount: z.number().int().positive().optional(),
          currency: z.string().min(3).optional(),
        }),
    })
    .optional(),
});

const webhookBodySchema = z.looseObject({
  event: z.string().min(1),
  payload: z.record(z.string(), z.unknown()).optional(),
});

type WebhookBody = z.infer<typeof webhookBodySchema>;

function validatePaidAmount(amount: number | undefined, currency: string | undefined, expectedCents: number) {
  if (amount !== undefined && amount !== expectedCents) {
    throw new ApiError(400, "Payment amount does not match order");
  }
  if (currency !== undefined && currency !== "USD") {
    throw new ApiError(400, "Payment currency does not match order");
  }
}

async function processWebhookEvent(
  tx: Prisma.TransactionClient,
  event: WebhookBody
): Promise<{ ignored?: boolean; paidOrderId?: number }> {
  if (event.event === "order.paid") {
    const payload = orderPaidPayloadSchema.parse(event.payload);
    const orderEntity = payload.order.entity;
    const paymentEntity = payload.payment?.entity;
    // Never let a Razorpay webhook touch an order created by the
    // development-only fake provider, even if Razorpay keys are also present.
    if (isFakePaymentOrderId(orderEntity.id)) return { ignored: true };
    const local = await tx.order.findUnique({
      where: { razorpayOrderId: orderEntity.id },
      select: { id: true, totalCents: true, paymentStatus: true },
    });
    if (!local) return { ignored: true };

    validatePaidAmount(orderEntity.amount, orderEntity.currency, local.totalCents);
    if (paymentEntity) {
      validatePaidAmount(paymentEntity.amount, paymentEntity.currency, local.totalCents);
      if (paymentEntity.order_id && paymentEntity.order_id !== orderEntity.id) {
        throw new ApiError(400, "Payment does not match order");
      }
    }
    const paid = await markOrderPaidInTx(tx, { razorpayOrderId: orderEntity.id }, paymentEntity?.id ?? null, new Date(), "WEBHOOK");
    return paid.changed && paid.orderId ? { paidOrderId: paid.orderId } : {};
  }

  if (event.event === "payment.captured") {
    const payload = paymentEventPayloadSchema.parse(event.payload);
    const payment = payload.payment.entity;
    if (isFakePaymentOrderId(payment.order_id)) return { ignored: true };
    const local = await tx.order.findUnique({
      where: { razorpayOrderId: payment.order_id },
      select: { id: true, totalCents: true, paymentStatus: true },
    });
    if (!local) return { ignored: true };

    validatePaidAmount(payment.amount, payment.currency, local.totalCents);
    const paid = await markOrderPaidInTx(tx, { razorpayOrderId: payment.order_id }, payment.id, new Date(), "WEBHOOK");
    return paid.changed && paid.orderId ? { paidOrderId: paid.orderId } : {};
  }

  if (event.event === "payment.failed") {
    const payload = paymentEventPayloadSchema.parse(event.payload);
    const payment = payload.payment.entity;
    if (isFakePaymentOrderId(payment.order_id)) return { ignored: true };
    const local = await tx.order.findUnique({
      where: { razorpayOrderId: payment.order_id },
      select: { id: true, totalCents: true, paymentStatus: true },
    });
    if (!local) return { ignored: true };

    validatePaidAmount(payment.amount, payment.currency, local.totalCents);
    if (local.paymentStatus === "PAID") return { ignored: true };

    // A failed attempt does not release the reservation immediately: the
    // customer may retry Checkout and the 30-minute expiry releases stock.
    await tx.order.updateMany({
      where: {
        id: local.id,
        paymentStatus: { in: ["AWAITING_PAYMENT", "PAYMENT_FAILED"] },
      },
      data: { paymentStatus: "PAYMENT_FAILED" },
    });
    return {};
  }

  // Acknowledge other subscribed events without acting on them.
  return { ignored: true };
}

export async function razorpayWebhookHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const rawBody = req.body;
    if (!Buffer.isBuffer(rawBody)) {
      throw new ApiError(400, "Invalid webhook payload");
    }

    const secret = getRazorpayWebhookSecret();
    if (!secret) {
      throw new ApiError(503, "Webhook is not configured");
    }

    const signature = req.get("x-razorpay-signature");
    if (!signature || !verifyWebhookSignature(rawBody, signature, secret)) {
      throw new ApiError(400, "Invalid webhook signature");
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody.toString("utf8"));
    } catch {
      throw new ApiError(400, "Invalid webhook payload");
    }
    const event = webhookBodySchema.parse(json);

    const headerEventId = req.get("x-razorpay-event-id")?.trim();
    const eventId =
      headerEventId && headerEventId.length > 0
        ? headerEventId
        : `body-${createHash("sha256").update(rawBody).digest("hex")}`;

    try {
      const outcome = await prisma.$transaction(async (tx) => {
        // The unique eventId is the idempotency guard: retries of the same
        // event hit P2002 and are acknowledged as duplicates without side effects.
        await tx.paymentWebhookEvent.create({
          data: { eventId, eventType: event.event },
        });
        return processWebhookEvent(tx, event);
      });

      // Dispatch queued emails after the payment transaction commits. Failures
      // are recorded on the email outbox and never undo or block the payment.
      if (outcome.paidOrderId) {
        await dispatchNewOrderEmails(outcome.paidOrderId, PAID_ORDER_EMAIL_TYPES);
      }

      return res.status(200).json({ received: true, ...(outcome.ignored ? { ignored: true } : {}) });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        const target = err.meta?.target as string[] | string | undefined;
        const targetStr = Array.isArray(target) ? target.join(",") : String(target ?? "");
        if (targetStr.includes("eventId")) {
          return res.status(200).json({ received: true, duplicate: true });
        }
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
}

import type { FulfillmentStatus, OrderEmailType, OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { ApiError } from "../middleware/errorHandler";
import {
  DEFAULT_NOTIFY_FOR_STATUS,
  buildCarrierTrackingUrl,
  isFulfillmentTransitionAllowed,
} from "./fulfillmentState";
import { queueOrderEmailsInTx } from "./orderEmails";
import { SIZE_TO_CONFIRM } from "./sizeToConfirm";
import type {
  FulfillmentTransitionInput,
  RecordRefundInput,
} from "../routes/fulfillmentSchemas";

export const VERSION_CONFLICT_MESSAGE = "This order changed – reload";

type Tx = Prisma.TransactionClient;

export type FulfillmentActionResult = {
  orderId: number;
  idempotent: boolean;
  queuedEmailTypes: OrderEmailType[];
};

const LEGACY_STATUS_BY_FULFILLMENT: Record<FulfillmentStatus, OrderStatus> = {
  PLACED: "PENDING",
  ACCEPTED: "CONFIRMED",
  IN_PRODUCTION: "CONFIRMED",
  QUALITY_CHECK: "CONFIRMED",
  READY_TO_SHIP: "CONFIRMED",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
  ON_HOLD: "CONFIRMED",
  CANCELLED: "CANCELLED",
  RETURN_REQUESTED: "DELIVERED",
  RETURNED: "DELIVERED",
  REFUNDED: "DELIVERED",
};

const EMAIL_TYPE_BY_STATUS: Partial<Record<FulfillmentStatus, OrderEmailType>> = {
  ACCEPTED: "ORDER_ACCEPTED",
  SHIPPED: "ORDER_SHIPPED",
  DELIVERED: "ORDER_DELIVERED",
  CANCELLED: "ORDER_CANCELLED",
};

const TRANSITION_ORDER_SELECT = {
  id: true,
  orderNumber: true,
  status: true,
  fulfillmentStatus: true,
  paymentStatus: true,
  version: true,
  preHoldStatus: true,
  stockReleasedAt: true,
  totalCents: true,
  cancellationReason: true,
  items: { select: { variantId: true, quantity: true, sizeType: true, ringSize: true } },
  refunds: { select: { id: true, amountCents: true, providerReference: true } },
} satisfies Prisma.OrderSelect;

type TransitionOrder = Prisma.OrderGetPayload<{ select: typeof TRANSITION_ORDER_SELECT }>;

function dateOnlyToUtc(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function sumRefunded(order: Pick<TransitionOrder, "refunds">): number {
  return order.refunds.reduce((sum, refund) => sum + refund.amountCents, 0);
}

function assertConfirmOrderNumber(order: TransitionOrder, inputConfirm: string): void {
  if (inputConfirm !== order.orderNumber) {
    throw new ApiError(400, "Order number confirmation does not match");
  }
}

type RefundApplicationParams = {
  tx: Tx;
  current: TransitionOrder;
  refund: { amountCents: number; providerReference: string; note: string };
  confirmOrderNumber: string;
  internalNote?: string;
  customerNote?: string;
  notify: boolean;
  adminId: number;
};

async function applyRefundInTx({
  tx,
  current,
  refund,
  confirmOrderNumber,
  internalNote,
  customerNote,
  notify,
  adminId,
}: RefundApplicationParams): Promise<{ queuedEmailTypes: OrderEmailType[]; totalRefundedCents: number; fullyRefunded: boolean }> {
  assertConfirmOrderNumber(current, confirmOrderNumber);
  if (!current.fulfillmentStatus) {
    throw new ApiError(409, "This order is not in the fulfilment workflow");
  }
  if (current.fulfillmentStatus !== "CANCELLED" && current.fulfillmentStatus !== "RETURNED") {
    throw new ApiError(409, "Refunds can only be recorded for cancelled or returned orders");
  }
  const isPaid = current.paymentStatus === "PAID";
  if (!isFulfillmentTransitionAllowed(current.fulfillmentStatus, "REFUNDED", { isPaid })) {
    throw new ApiError(409, "Refunds can only be recorded for paid cancelled or returned orders");
  }

  const refundedSoFar = sumRefunded(current);
  const remainingCents = current.totalCents - refundedSoFar;
  if (remainingCents <= 0) {
    throw new ApiError(409, "This order has already been fully refunded");
  }
  if (refund.amountCents > remainingCents) {
    throw new ApiError(
      400,
      `Refund amount cannot exceed the remaining unrefunded amount of $${(remainingCents / 100).toFixed(2)}`
    );
  }

  const newTotalRefunded = refundedSoFar + refund.amountCents;
  const fullyRefunded = newTotalRefunded >= current.totalCents;
  const nextStatus: FulfillmentStatus = fullyRefunded ? "REFUNDED" : current.fulfillmentStatus;

  const updated = await tx.order.updateMany({
    where: {
      id: current.id,
      version: current.version,
      fulfillmentStatus: current.fulfillmentStatus,
    },
    data: {
      version: { increment: 1 },
      ...(fullyRefunded ? { fulfillmentStatus: "REFUNDED", preHoldStatus: null } : {}),
    },
  });
  if (updated.count !== 1) {
    throw new ApiError(409, VERSION_CONFLICT_MESSAGE);
  }

  await tx.orderRefund.create({
    data: {
      orderId: current.id,
      amountCents: refund.amountCents,
      providerReference: refund.providerReference,
      note: refund.note,
      createdByAdminId: adminId,
    },
  });

  const refundEvent = await tx.orderEvent.create({
    data: {
      orderId: current.id,
      type: "REFUND_RECORDED",
      fromStatus: current.fulfillmentStatus,
      toStatus: nextStatus,
      actorType: "ADMIN",
      actorAdminId: adminId,
      internalNote: internalNote ?? null,
      customerNote: customerNote ?? null,
      metadata: {
        amountCents: refund.amountCents,
        totalRefundedCents: newTotalRefunded,
        fullyRefunded,
      },
    },
  });

  if (fullyRefunded) {
    await tx.orderEvent.create({
      data: {
        orderId: current.id,
        type: "STATUS_CHANGE",
        fromStatus: current.fulfillmentStatus,
        toStatus: "REFUNDED",
        actorType: "ADMIN",
        actorAdminId: adminId,
        metadata: {},
      },
    });
  }

  const queuedEmailTypes: OrderEmailType[] = [];
  if (notify) {
    await queueOrderEmailsInTx(tx, current.id, ["REFUND_RECORDED"], refundEvent.id);
    queuedEmailTypes.push("REFUND_RECORDED");
  }

  return { queuedEmailTypes, totalRefundedCents: newTotalRefunded, fullyRefunded };
}

export async function performFulfillmentTransition(params: {
  orderNumber: string;
  input: FulfillmentTransitionInput;
  adminId: number;
  now?: Date;
}): Promise<FulfillmentActionResult> {
  const { orderNumber, input, adminId } = params;
  const now = params.now ?? new Date();

  return prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({
      where: { orderNumber },
      select: TRANSITION_ORDER_SELECT,
    });
    if (!current) throw new ApiError(404, "Order not found");

    const toStatus = input.toStatus;

    if (toStatus === "CANCELLED" || toStatus === "REFUNDED") {
      assertConfirmOrderNumber(current, input.confirmOrderNumber ?? "");
    }

    // Idempotency: repeating the transition that already produced the current
    // status returns the current state without new events or emails.
    if (toStatus !== "REFUNDED" && current.fulfillmentStatus === toStatus) {
      return { orderId: current.id, idempotent: true, queuedEmailTypes: [] };
    }

    // A repeated refund (same provider dashboard reference) is also idempotent
    // and must be recognized before the stale-version check.
    if (toStatus === "REFUNDED" && input.refund) {
      const existingRefund = current.refunds.find(
        (refund) => refund.providerReference === input.refund!.providerReference
      );
      if (existingRefund) {
        if (existingRefund.amountCents !== input.refund.amountCents) {
          throw new ApiError(409, "This provider reference was already used for a different refund amount");
        }
        return { orderId: current.id, idempotent: true, queuedEmailTypes: [] };
      }
    }

    if (!current.fulfillmentStatus) {
      throw new ApiError(409, "This order is not in the fulfilment workflow");
    }
    if (current.version !== input.version) {
      throw new ApiError(409, VERSION_CONFLICT_MESSAGE);
    }

    const isPaid = current.paymentStatus === "PAID";
    if (
      !isFulfillmentTransitionAllowed(current.fulfillmentStatus, toStatus, {
        preHoldStatus: current.preHoldStatus,
        isPaid,
      })
    ) {
      throw new ApiError(
        409,
        `Cannot move order from ${current.fulfillmentStatus} to ${toStatus}`
      );
    }

    const defaultNotify = DEFAULT_NOTIFY_FOR_STATUS.has(toStatus);
    const notify = input.notifyCustomer ?? defaultNotify;

    if (toStatus === "REFUNDED") {
      if (!input.refund) {
        throw new ApiError(400, "Refund details are required");
      }
      const result = await applyRefundInTx({
        tx,
        current,
        refund: input.refund,
        confirmOrderNumber: input.confirmOrderNumber ?? "",
        internalNote: input.internalNote,
        customerNote: input.customerNote,
        notify,
        adminId,
      });
      return { orderId: current.id, idempotent: false, queuedEmailTypes: result.queuedEmailTypes };
    }

    const updateData: Prisma.OrderUpdateManyMutationInput = {
      fulfillmentStatus: toStatus,
      version: { increment: 1 },
    };

    if (toStatus !== "ON_HOLD") {
      updateData.status = LEGACY_STATUS_BY_FULFILLMENT[toStatus];
    }
    if (toStatus === "ON_HOLD") {
      updateData.preHoldStatus = current.fulfillmentStatus;
    } else if (current.fulfillmentStatus === "ON_HOLD") {
      updateData.preHoldStatus = null;
    }

    let restoreStock = false;
    let trackingUrl: string | null = null;

    if (toStatus === "SHIPPED") {
      if (
        current.items.some(
          (item) => item.sizeType === "RING" && item.ringSize === SIZE_TO_CONFIRM
        )
      ) {
        throw new ApiError(409, "Set the ring size before marking this order shipped");
      }
      if (!input.carrier || !input.trackingNumber) {
        throw new ApiError(400, "Carrier and tracking number are required when marking an order shipped");
      }
      trackingUrl = buildCarrierTrackingUrl(input.carrier, input.trackingNumber, input.trackingUrl);
      if (!trackingUrl) {
        throw new ApiError(400, "Enter a valid https tracking URL for the Other carrier");
      }
      const shippedDate = input.shippedDate ? dateOnlyToUtc(input.shippedDate) : now;
      updateData.carrier = input.carrier;
      updateData.trackingNumber = input.trackingNumber;
      updateData.trackingUrl = trackingUrl;
      updateData.shippedAt = shippedDate;
      updateData.expectedDeliveryDate = input.expectedDeliveryDate
        ? dateOnlyToUtc(input.expectedDeliveryDate)
        : null;
    }

    if (toStatus === "CANCELLED") {
      updateData.cancellationReason = input.reason ?? null;
      if (current.stockReleasedAt === null) {
        restoreStock = true;
        updateData.stockReleasedAt = now;
      }
    }

    const whereGuard: Prisma.OrderWhereInput = {
      id: current.id,
      version: current.version,
      fulfillmentStatus: current.fulfillmentStatus,
      ...(restoreStock ? { stockReleasedAt: null } : {}),
    };
    const updated = await tx.order.updateMany({ where: whereGuard, data: updateData });
    if (updated.count !== 1) {
      throw new ApiError(409, VERSION_CONFLICT_MESSAGE);
    }

    if (restoreStock) {
      for (const item of current.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }

    const structuredReason =
      input.reason !== undefined
        ? {
            ...(input.reasonCategory ? { reasonCategory: input.reasonCategory } : {}),
            reason: input.reason,
          }
        : {};

    const metadata: Prisma.InputJsonObject =
      toStatus === "SHIPPED"
        ? {
            carrier: input.carrier,
            trackingNumber: input.trackingNumber,
            trackingUrl: trackingUrl ?? undefined,
            ...(input.expectedDeliveryDate ? { expectedDeliveryDate: input.expectedDeliveryDate } : {}),
          }
        : structuredReason;

    const statusEvent = await tx.orderEvent.create({
      data: {
        orderId: current.id,
        type: "STATUS_CHANGE",
        fromStatus: current.fulfillmentStatus,
        toStatus,
        actorType: "ADMIN",
        actorAdminId: adminId,
        internalNote: input.internalNote ?? null,
        customerNote: input.customerNote ?? null,
        metadata,
        createdAt: now,
      },
    });

    if (toStatus === "SHIPPED") {
      await tx.orderEvent.create({
        data: {
          orderId: current.id,
          type: "TRACKING_UPDATED",
          fromStatus: toStatus,
          toStatus,
          actorType: "ADMIN",
          actorAdminId: adminId,
          metadata,
          createdAt: now,
        },
      });
    }

    const queuedEmailTypes: OrderEmailType[] = [];
    const emailType = EMAIL_TYPE_BY_STATUS[toStatus];
    if (notify && emailType) {
      await queueOrderEmailsInTx(tx, current.id, [emailType], statusEvent.id);
      queuedEmailTypes.push(emailType);
    }

    return { orderId: current.id, idempotent: false, queuedEmailTypes };
  });
}

export async function recordOrderRefund(params: {
  orderNumber: string;
  input: RecordRefundInput;
  adminId: number;
  now?: Date;
}): Promise<FulfillmentActionResult> {
  const { orderNumber, input, adminId } = params;

  return prisma.$transaction(async (tx) => {
    const current = await tx.order.findUnique({
      where: { orderNumber },
      select: TRANSITION_ORDER_SELECT,
    });
    if (!current) throw new ApiError(404, "Order not found");
    assertConfirmOrderNumber(current, input.confirmOrderNumber);

    const existingRefund = current.refunds.find(
      (refund) => refund.providerReference === input.providerReference
    );
    if (existingRefund) {
      if (existingRefund.amountCents !== input.amountCents) {
        throw new ApiError(409, "This provider reference was already used for a different refund amount");
      }
      return { orderId: current.id, idempotent: true, queuedEmailTypes: [] };
    }

    if (!current.fulfillmentStatus) {
      throw new ApiError(409, "This order is not in the fulfilment workflow");
    }
    if (current.version !== input.version) {
      throw new ApiError(409, VERSION_CONFLICT_MESSAGE);
    }

    const notify = input.notifyCustomer ?? true;
    const result = await applyRefundInTx({
      tx,
      current,
      refund: {
        amountCents: input.amountCents,
        providerReference: input.providerReference,
        note: input.note,
      },
      confirmOrderNumber: input.confirmOrderNumber,
      internalNote: input.internalNote,
      customerNote: input.customerNote,
      notify,
      adminId,
    });
    return { orderId: current.id, idempotent: false, queuedEmailTypes: result.queuedEmailTypes };
  });
}

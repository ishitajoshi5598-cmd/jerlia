import type { FulfillmentStatus } from "@prisma/client";

export const FULFILLMENT_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "IN_PRODUCTION",
  "QUALITY_CHECK",
  "READY_TO_SHIP",
  "SHIPPED",
  "DELIVERED",
  "ON_HOLD",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
] as const satisfies readonly FulfillmentStatus[];

/** Single source of truth for server-side fulfilment transitions. */
export const ALLOWED_FULFILLMENT_TRANSITIONS: Record<FulfillmentStatus, FulfillmentStatus[]> = {
  PLACED: ["ACCEPTED", "ON_HOLD", "CANCELLED"],
  ACCEPTED: ["IN_PRODUCTION", "READY_TO_SHIP", "ON_HOLD", "CANCELLED"],
  IN_PRODUCTION: ["QUALITY_CHECK", "ON_HOLD", "CANCELLED"],
  QUALITY_CHECK: ["READY_TO_SHIP", "IN_PRODUCTION", "ON_HOLD"],
  READY_TO_SHIP: ["SHIPPED", "ON_HOLD", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: ["RETURN_REQUESTED"],
  RETURN_REQUESTED: ["RETURNED", "DELIVERED"],
  RETURNED: ["REFUNDED"],
  CANCELLED: ["REFUNDED"],
  ON_HOLD: [],
  REFUNDED: [],
};

export const STATUSES_WITH_CUSTOMER_EMAIL: FulfillmentStatus[] = [
  "ACCEPTED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

export const DEFAULT_NOTIFY_FOR_STATUS = new Set<FulfillmentStatus>(STATUSES_WITH_CUSTOMER_EMAIL);

/** Pre-shipment statuses that count toward the dispatch SLA. */
export const ACTIVE_PRE_SHIPMENT_STATUSES: FulfillmentStatus[] = [
  "PLACED",
  "ACCEPTED",
  "IN_PRODUCTION",
  "QUALITY_CHECK",
  "READY_TO_SHIP",
  "ON_HOLD",
];

export const CARRIERS = [
  "DHL Express",
  "FedEx",
  "UPS",
  "Aramex",
  "India Post",
  "Blue Dart",
  "Other",
] as const;

export type Carrier = (typeof CARRIERS)[number];

const CARRIER_TRACKING_TEMPLATES: Record<Exclude<Carrier, "Other">, string> = {
  "DHL Express": "https://www.dhl.com/en/express/tracking.html?AWB={trackingNumber}&type=express",
  FedEx: "https://www.fedex.com/fedextrack/?trknbr={trackingNumber}",
  UPS: "https://www.ups.com/track?tracknum={trackingNumber}",
  Aramex: "https://www.aramex.com/us/en/track/results?ShipmentNumber={trackingNumber}",
  "India Post": "https://www.indiapost.gov.in/vas/Pages/trackconsignment.aspx?ConsignmentNumber={trackingNumber}",
  "Blue Dart": "https://www.bluedart.com/web/guest/trackdartresult?trackFor=0&trackNo={trackingNumber}",
};

export const CANCELLATION_REASON_CATEGORIES = [
  "CUSTOMER_REQUEST",
  "PAYMENT_ISSUE",
  "OUT_OF_STOCK",
  "DELIVERY_ISSUE",
  "FRAUD_REVIEW",
  "OTHER",
] as const;

export type CancellationReasonCategory = (typeof CANCELLATION_REASON_CATEGORIES)[number];

export function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function buildCarrierTrackingUrl(
  carrier: Carrier,
  trackingNumber: string,
  customUrl?: string | null
): string | null {
  if (carrier === "Other") {
    const trimmed = customUrl?.trim() ?? "";
    return isValidHttpsUrl(trimmed) ? trimmed : null;
  }
  const template = CARRIER_TRACKING_TEMPLATES[carrier];
  return template.replace("{trackingNumber}", encodeURIComponent(trackingNumber));
}

export type TransitionContext = {
  preHoldStatus?: FulfillmentStatus | null;
  isPaid?: boolean;
};

/**
 * Allowed next fulfilment statuses. ON_HOLD can only return to the status it
 * was placed on hold from (or be cancelled). CANCELLED can only move to
 * REFUNDED for paid orders. Everything else comes from the static table.
 */
export function allowedFulfillmentTransitions(
  current: FulfillmentStatus,
  context: TransitionContext = {}
): FulfillmentStatus[] {
  if (current === "ON_HOLD") {
    const options: FulfillmentStatus[] = [];
    if (
      context.preHoldStatus &&
      context.preHoldStatus !== "ON_HOLD" &&
      context.preHoldStatus !== "CANCELLED" &&
      context.preHoldStatus !== "REFUNDED"
    ) {
      options.push(context.preHoldStatus);
    }
    if (!options.includes("CANCELLED")) options.push("CANCELLED");
    return options;
  }
  if (current === "CANCELLED") {
    return context.isPaid ? ["REFUNDED"] : [];
  }
  return [...ALLOWED_FULFILLMENT_TRANSITIONS[current]];
}

export function isFulfillmentTransitionAllowed(
  from: FulfillmentStatus,
  to: FulfillmentStatus,
  context: TransitionContext = {}
): boolean {
  return allowedFulfillmentTransitions(from, context).includes(to);
}

/** Add business days (Mon-Fri) to a placed date for the dispatch-by SLA. */
export function addBusinessDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  let added = 0;
  const target = Math.max(0, Math.floor(days));
  while (added < target) {
    result.setUTCDate(result.getUTCDate() + 1);
    const day = result.getUTCDay();
    if (day !== 0 && day !== 6) added += 1;
  }
  return result;
}

export function computeDispatchBy(createdAt: Date | string, dispatchDays: number): Date {
  return addBusinessDays(new Date(createdAt), dispatchDays);
}

export function isOrderLate(
  order: { createdAt: Date | string; dispatchDays: number; fulfillmentStatus: FulfillmentStatus | null },
  now: Date = new Date()
): boolean {
  if (!order.fulfillmentStatus) return false;
  if (!ACTIVE_PRE_SHIPMENT_STATUSES.includes(order.fulfillmentStatus)) return false;
  return now.getTime() > computeDispatchBy(order.createdAt, order.dispatchDays).getTime();
}

/** Refund due = paid order cancelled while money is still owed back. */
export function isRefundDue(order: {
  paymentStatus: string | null;
  fulfillmentStatus: FulfillmentStatus | null;
  refundedCents: number;
  totalCents: number;
}): boolean {
  return (
    order.paymentStatus === "PAID" &&
    order.fulfillmentStatus === "CANCELLED" &&
    order.refundedCents < order.totalCents
  );
}

export function isPartiallyRefunded(order: {
  fulfillmentStatus: FulfillmentStatus | null;
  refundedCents: number;
}): boolean {
  return (
    order.refundedCents > 0 &&
    order.fulfillmentStatus !== "REFUNDED"
  );
}

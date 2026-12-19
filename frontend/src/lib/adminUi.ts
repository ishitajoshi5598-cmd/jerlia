import type { AdminPaymentStatus } from "./adminApi";
import type { FulfillmentStatus } from "./fulfillment";

export function statusBadgeClass(status: string): string {
  switch (status) {
    case "PENDING":
      return "bg-ivory-200 text-ink-700";
    case "CONFIRMED":
      return "bg-emerald-50 text-emerald-800";
    case "SHIPPED":
      return "bg-amber-50 text-amber-800";
    case "DELIVERED":
      return "bg-emerald-800 text-ivory-50";
    case "CANCELLED":
      return "bg-red-50 text-red-800";
    default:
      return "bg-ivory-200 text-ink-700";
  }
}

export function paymentBadgeClass(status: AdminPaymentStatus): string {
  switch (status) {
    case "PAID":
      return "bg-emerald-50 text-emerald-800";
    case "AWAITING_PAYMENT":
      return "bg-amber-50 text-amber-800";
    case "PAYMENT_FAILED":
      return "bg-red-50 text-red-800";
    default:
      return "bg-ivory-200 text-ink-700";
  }
}

/** Atelier Brass badge tones for the 12 fulfilment workflow statuses. */
export function fulfillmentBadgeClass(status: FulfillmentStatus | null | undefined): string {
  switch (status) {
    case "PLACED":
      return "bg-ivory-200 text-ink-700";
    case "ACCEPTED":
      return "bg-lime/45 text-olive";
    case "IN_PRODUCTION":
      return "bg-brass/15 text-olive";
    case "QUALITY_CHECK":
      return "bg-champagne/70 text-olive";
    case "READY_TO_SHIP":
      return "bg-lime/70 text-olive";
    case "SHIPPED":
      return "bg-amber-50 text-amber-800";
    case "DELIVERED":
      return "bg-olive text-linen";
    case "ON_HOLD":
      return "bg-amber-100 text-amber-900";
    case "CANCELLED":
      return "bg-red-50 text-red-800";
    case "RETURN_REQUESTED":
      return "bg-orange-50 text-orange-900";
    case "RETURNED":
      return "bg-ivory-200 text-ink-700";
    case "REFUNDED":
      return "bg-brass text-linen";
    default:
      return "bg-ivory-200 text-ink-700";
  }
}

export const LATE_BADGE_CLASS = "bg-red-700 text-white";
export const REFUND_DUE_BADGE_CLASS = "bg-amber-100 text-amber-900 border border-amber-300";
export const PARTIALLY_REFUNDED_BADGE_CLASS = "bg-ivory-200 text-ink-700 border border-line";

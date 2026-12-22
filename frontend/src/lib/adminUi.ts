import type { AdminPaymentStatus } from "./adminApi";
import type { FulfillmentStatus } from "./fulfillment";

/**
 * Atelier Brass admin badges. Each class is a rounded pill with WCAG AA text on
 * its own tint (tokens live in index.css).
 */
export function statusBadgeClass(status: string): string {
  switch (status) {
    case "PENDING":
      return "admin-badge-placed";
    case "CONFIRMED":
      return "admin-badge-progress";
    case "SHIPPED":
    case "DELIVERED":
      return "admin-badge-shipped";
    case "CANCELLED":
      return "admin-badge-danger";
    default:
      return "admin-badge-neutral";
  }
}

export function paymentBadgeClass(status: AdminPaymentStatus): string {
  switch (status) {
    case "PAID":
      return "admin-badge-paid";
    case "AWAITING_PAYMENT":
      return "admin-badge-placed";
    case "PAYMENT_FAILED":
      return "admin-badge-danger";
    default:
      return "admin-badge-neutral";
  }
}

/** Atelier Brass badge tones for the 12 fulfilment workflow statuses. */
export function fulfillmentBadgeClass(status: FulfillmentStatus | null | undefined): string {
  switch (status) {
    case "PLACED":
    case "ON_HOLD":
      return "admin-badge-placed";
    case "ACCEPTED":
    case "IN_PRODUCTION":
    case "QUALITY_CHECK":
    case "READY_TO_SHIP":
      return "admin-badge-progress";
    case "SHIPPED":
    case "DELIVERED":
      return "admin-badge-shipped";
    case "CANCELLED":
      return "admin-badge-danger";
    case "RETURN_REQUESTED":
    case "RETURNED":
    case "REFUNDED":
      return "admin-badge-neutral";
    default:
      return "admin-badge-neutral";
  }
}

export const LATE_BADGE_CLASS = "admin-badge-danger";
export const REFUND_DUE_BADGE_CLASS = "admin-badge-neutral";
export const PARTIALLY_REFUNDED_BADGE_CLASS = "admin-badge-neutral";

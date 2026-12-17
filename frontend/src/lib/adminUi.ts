import type { AdminOrderStatus, AdminPaymentStatus } from "./adminApi";

export function statusBadgeClass(status: AdminOrderStatus): string {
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

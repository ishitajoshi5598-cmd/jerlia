// New orders are paid online through Razorpay. Cash on Delivery is disabled for
// new orders, but the label stays for reading legacy orders.
export const PAYMENT_METHOD = "RAZORPAY" as const;
export type PaymentMethod = typeof PAYMENT_METHOD;

export const PAYMENT_METHOD_LABEL = "Pay online (Razorpay)";

export type PaymentStatus = "AWAITING_PAYMENT" | "PAID" | "PAYMENT_FAILED";

export function paymentMethodLabel(method: string): string {
  switch (method) {
    case "RAZORPAY":
      return "Online payment (Razorpay)";
    case "CASH_ON_DELIVERY":
      return "Cash on delivery (legacy)";
    default:
      return method;
  }
}

export function paymentStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "AWAITING_PAYMENT":
      return "Awaiting payment";
    case "PAID":
      return "Paid";
    case "PAYMENT_FAILED":
      return "Payment failed";
    case null:
    case undefined:
      return "Legacy order";
    default:
      return status;
  }
}

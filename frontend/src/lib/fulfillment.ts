/**
 * Customer/admin fulfilment helpers shared by the admin order pages and the
 * customer tracking page. Kept free of React and DOM APIs so it can be unit
 * tested directly with Node's test runner.
 */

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
] as const;

export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number];

export const FULFILLMENT_STATUS_LABELS: Record<FulfillmentStatus, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  IN_PRODUCTION: "In production",
  QUALITY_CHECK: "Quality check",
  READY_TO_SHIP: "Ready to ship",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  ON_HOLD: "On hold",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return requested",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
};

export function isFulfillmentStatus(value: unknown): value is FulfillmentStatus {
  return typeof value === "string" && (FULFILLMENT_STATUSES as readonly string[]).includes(value);
}

export function fulfillmentStatusLabel(status: string | null | undefined): string {
  if (!status) return "Not placed";
  return isFulfillmentStatus(status) ? FULFILLMENT_STATUS_LABELS[status] : status;
}

/** The seven linear stages shown in the admin order stepper. */
export const MAIN_FULFILLMENT_STEPS: FulfillmentStatus[] = [
  "PLACED",
  "ACCEPTED",
  "IN_PRODUCTION",
  "QUALITY_CHECK",
  "READY_TO_SHIP",
  "SHIPPED",
  "DELIVERED",
];

export const EXCEPTION_FULFILLMENT_STATUSES: FulfillmentStatus[] = [
  "ON_HOLD",
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
];

export type StepperStep = {
  status: FulfillmentStatus;
  label: string;
  state: "done" | "current" | "upcoming";
};

/**
 * Builds the linear stepper. When the order is on a linear step the stages
 * before it are done and the stages after it are upcoming. For exception
 * states (hold, cancellation, returns, refunds) stages reached in the event
 * history are marked done.
 */
export function buildFulfillmentStepper(
  current: FulfillmentStatus | null | undefined,
  reachedStatuses: Iterable<string> = []
): StepperStep[] {
  const reached = new Set<string>(reachedStatuses);
  if (current) reached.add(current);
  const mainIndex = current ? MAIN_FULFILLMENT_STEPS.indexOf(current) : -1;
  return MAIN_FULFILLMENT_STEPS.map((status, index) => {
    let state: StepperStep["state"] = "upcoming";
    if (mainIndex >= 0) {
      if (index < mainIndex) state = "done";
      else if (index === mainIndex) state = "current";
    } else if (reached.has(status)) {
      state = "done";
    }
    return { status, label: FULFILLMENT_STATUS_LABELS[status], state };
  });
}

/** Customer email types that can be sent for a fulfilment step. */
export const NOTIFY_EMAIL_STATUSES: FulfillmentStatus[] = [
  "ACCEPTED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

export function defaultNotifyCustomer(toStatus: FulfillmentStatus): boolean {
  return NOTIFY_EMAIL_STATUSES.includes(toStatus);
}

export function statusHasCustomerEmail(toStatus: FulfillmentStatus): boolean {
  return NOTIFY_EMAIL_STATUSES.includes(toStatus);
}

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

export function isCarrier(value: unknown): value is Carrier {
  return typeof value === "string" && (CARRIERS as readonly string[]).includes(value);
}

export const CANCELLATION_REASON_CATEGORIES = [
  "CUSTOMER_REQUEST",
  "PAYMENT_ISSUE",
  "OUT_OF_STOCK",
  "DELIVERY_ISSUE",
  "FRAUD_REVIEW",
  "OTHER",
] as const;

export type CancellationReasonCategory = (typeof CANCELLATION_REASON_CATEGORIES)[number];

export const CANCELLATION_REASON_LABELS: Record<CancellationReasonCategory, string> = {
  CUSTOMER_REQUEST: "Customer request",
  PAYMENT_ISSUE: "Payment issue",
  OUT_OF_STOCK: "Out of stock",
  DELIVERY_ISSUE: "Delivery issue",
  FRAUD_REVIEW: "Fraud review",
  OTHER: "Other",
};

export function cancellationReasonLabel(value: string): string {
  return (
    CANCELLATION_REASON_LABELS[value as CancellationReasonCategory] ?? value
  );
}

/** Button labels for the "Next step" actions on the admin order page. */
export function transitionActionLabel(
  from: FulfillmentStatus | null | undefined,
  to: FulfillmentStatus
): string {
  if (from === "ON_HOLD") {
    if (to === "CANCELLED") return "Cancel order";
    return `Resume: ${FULFILLMENT_STATUS_LABELS[to]}`;
  }
  switch (to) {
    case "PLACED":
      return "Mark as placed";
    case "ACCEPTED":
      return "Accept order";
    case "IN_PRODUCTION":
      return "Start production";
    case "QUALITY_CHECK":
      return "Send to quality check";
    case "READY_TO_SHIP":
      return "Mark ready to ship";
    case "SHIPPED":
      return "Mark as shipped";
    case "DELIVERED":
      return from === "RETURN_REQUESTED" ? "Withdraw return request" : "Mark as delivered";
    case "ON_HOLD":
      return "Put on hold";
    case "CANCELLED":
      return "Cancel order";
    case "RETURN_REQUESTED":
      return "Request return";
    case "RETURNED":
      return "Mark as returned";
    case "REFUNDED":
      return "Record refund";
  }
}

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatUsdCents(cents: number): string {
  return usdFormatter.format(cents / 100);
}

export function formatCentsForAmountInput(cents: number): string {
  return (Math.max(0, cents) / 100).toFixed(2);
}

/**
 * Parses a USD amount typed by an admin into integer cents. Returns null for
 * empty, zero, negative, malformed or sub-cent values.
 */
export function parseUsdToCents(input: string): number | null {
  const normalized = input.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [dollarsPart, centsPart = ""] = normalized.split(".");
  const dollars = Number(dollarsPart);
  const cents = Number(centsPart.padEnd(2, "0"));
  if (!Number.isSafeInteger(dollars) || !Number.isFinite(cents)) return null;
  const total = dollars * 100 + cents;
  if (!Number.isSafeInteger(total) || total <= 0) return null;
  return total;
}

export function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export const TRACKING_NUMBER_PATTERN = /^[A-Za-z0-9-]{5,40}$/;

export function isValidTrackingNumber(value: string): boolean {
  return TRACKING_NUMBER_PATTERN.test(value.trim());
}

export const PROVIDER_REFERENCE_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;

export function isValidProviderReference(value: string): boolean {
  return PROVIDER_REFERENCE_PATTERN.test(value.trim());
}

export function normalizeOrderNumber(value: string): string {
  return value.trim().toUpperCase();
}

export function matchesOrderNumberConfirmation(input: string, orderNumber: string): boolean {
  return input.trim() === orderNumber;
}

/** Today's date as YYYY-MM-DD in the viewer's local timezone. */
export function todayDateInputValue(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Formats date-only values (stored as UTC midnight) without timezone drift. */
export function formatTrackingDate(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

const IST_TIME_ZONE = "Asia/Kolkata";
const EASTERN_TIME_ZONE = "America/New_York";

function formatInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/**
 * Formats an instant in both India Standard Time and US Eastern Time for the
 * admin history timeline.
 */
export function formatEventTimeDual(iso: string): { ist: string; eastern: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { ist: "", eastern: "" };
  return {
    ist: `${formatInTimeZone(date, IST_TIME_ZONE)} IST`,
    eastern: `${formatInTimeZone(date, EASTERN_TIME_ZONE)} ET`,
  };
}

/* ------------------------------------------------------------------ */
/* Admin history labels                                                */
/* ------------------------------------------------------------------ */

export const ADMIN_EVENT_TYPE_LABELS: Record<string, string> = {
  STATUS_CHANGE: "Status change",
  NOTE: "Note",
  TRACKING_UPDATED: "Tracking updated",
  REFUND_RECORDED: "Refund recorded",
  EMAIL_SENT: "Email sent",
  EMAIL_FAILED: "Email failed",
  PAYMENT_VERIFIED: "Payment verified",
  AUTO_CANCELLED: "Auto-cancelled",
  PHOTO_ADDED: "Photo added",
  PHOTO_REMOVED: "Photo deleted",
};

export const ADMIN_EMAIL_TYPE_LABELS: Record<string, string> = {
  ORDER_RECEIPT: "Customer receipt",
  ADMIN_PAID_ALERT: "Admin paid-order alert",
  ORDER_SHIPPED: "Customer shipped notification",
  ORDER_ACCEPTED: "Customer accepted notification",
  ORDER_DELIVERED: "Customer delivered notification",
  ORDER_CANCELLED: "Customer cancellation notification",
  REFUND_RECORDED: "Customer refund notification",
};

export function adminEventTypeLabel(type: string): string {
  return ADMIN_EVENT_TYPE_LABELS[type] ?? type;
}

export function adminEmailTypeLabel(type: string): string {
  return ADMIN_EMAIL_TYPE_LABELS[type] ?? type;
}

export function adminEventActorLabel(actorType: string, actorEmail?: string | null): string {
  if (actorType === "ADMIN") return actorEmail?.trim() ? `Admin (${actorEmail})` : "Admin";
  if (actorType === "WEBHOOK") return "Payment webhook";
  return "System";
}

/**
 * Renders a small allow-listed set of event metadata fields for the admin
 * history timeline. Unknown keys are ignored so nothing sensitive or noisy is
 * ever echoed from the JSON blob.
 */
export function eventMetadataLines(metadata: unknown): string[] {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return [];
  const m = metadata as Record<string, unknown>;
  const lines: string[] = [];
  if (typeof m.carrier === "string" && m.carrier.trim()) lines.push(`Carrier: ${m.carrier}`);
  if (typeof m.trackingNumber === "string" && m.trackingNumber.trim()) {
    lines.push(`Tracking number: ${m.trackingNumber}`);
  }
  if (typeof m.expectedDeliveryDate === "string" && m.expectedDeliveryDate.trim()) {
    lines.push(`Expected delivery: ${formatTrackingDate(m.expectedDeliveryDate)}`);
  }
  if (typeof m.reasonCategory === "string" && m.reasonCategory.trim()) {
    lines.push(`Reason category: ${cancellationReasonLabel(m.reasonCategory)}`);
  }
  if (typeof m.reason === "string" && m.reason.trim()) lines.push(`Reason: ${m.reason}`);
  if (typeof m.amountCents === "number" && Number.isFinite(m.amountCents)) {
    lines.push(`Refund amount: ${formatUsdCents(m.amountCents)}`);
  }
  if (typeof m.totalRefundedCents === "number" && Number.isFinite(m.totalRefundedCents)) {
    lines.push(`Total refunded: ${formatUsdCents(m.totalRefundedCents)}`);
  }
  if (typeof m.emailType === "string" && m.emailType.trim()) {
    lines.push(`Email: ${adminEmailTypeLabel(m.emailType)}`);
  }
  return lines;
}

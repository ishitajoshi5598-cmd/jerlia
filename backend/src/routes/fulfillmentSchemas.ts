import { z } from "zod";
import {
  CARRIERS,
  CANCELLATION_REASON_CATEGORIES,
  FULFILLMENT_STATUSES,
  isValidHttpsUrl,
} from "../lib/fulfillmentState";

const emptyToUndefined = (v: unknown) => (v === "" || v === undefined ? undefined : v);

const dateOnlySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD)")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Enter a valid calendar date");

const optionalCustomerNote = z.preprocess(
  emptyToUndefined,
  z.string().trim().max(300, "Customer note must be 300 characters or fewer").optional()
);

const optionalInternalNote = z.preprocess(
  emptyToUndefined,
  z.string().trim().max(2000, "Internal note must be 2000 characters or fewer").optional()
);

const trackingNumberSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{5,40}$/, "Tracking number must be 5 to 40 letters, numbers or hyphens");

const carrierSchema = z.enum(CARRIERS);

const httpsUrlSchema = z
  .string()
  .trim()
  .min(1, "Tracking URL is required for Other carrier")
  .max(500, "Tracking URL must be 500 characters or fewer")
  .refine((value) => isValidHttpsUrl(value), "Tracking URL must be a valid https:// URL");

export const refundDetailsSchema = z.object({
  amountCents: z
    .number({ error: "Refund amount is required" })
    .int("Refund amount must be in whole USD cents")
    .positive("Refund amount must be greater than zero"),
  providerReference: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{4,64}$/, "Provider reference must be 4 to 64 letters, numbers, underscores or hyphens"),
  note: z.string().trim().min(1, "Refund note is required").max(500, "Refund note must be 500 characters or fewer"),
});

export type RefundDetailsInput = z.infer<typeof refundDetailsSchema>;

const baseTransitionSchema = z.object({
  toStatus: z.enum(FULFILLMENT_STATUSES),
  version: z
    .number({ error: "Order version is required" })
    .int("Order version must be an integer")
    .positive("Order version must be positive"),
  internalNote: optionalInternalNote,
  customerNote: optionalCustomerNote,
  notifyCustomer: z.boolean().optional(),
  confirmOrderNumber: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(64, "Order number confirmation is too long").optional()
  ),

  // SHIPPED
  carrier: z.preprocess(emptyToUndefined, carrierSchema.optional()),
  trackingNumber: z.preprocess(emptyToUndefined, trackingNumberSchema.optional()),
  trackingUrl: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  shippedDate: z.preprocess(emptyToUndefined, dateOnlySchema.optional()),
  expectedDeliveryDate: z.preprocess(emptyToUndefined, dateOnlySchema.optional()),

  // CANCELLED / ON_HOLD / RETURN_REQUESTED
  reason: z.preprocess(emptyToUndefined, z.string().trim().max(500).optional()),
  reasonCategory: z.preprocess(emptyToUndefined, z.enum(CANCELLATION_REASON_CATEGORIES).optional()),

  // REFUNDED
  refund: refundDetailsSchema.optional(),
});

function addIssue(ctx: z.RefinementCtx, path: string, message: string) {
  ctx.addIssue({ code: "custom", path: [path], message });
}

export const fulfillmentTransitionSchema = baseTransitionSchema.superRefine((input, ctx) => {
  const status = input.toStatus;
  const shippingFieldsPresent =
    input.carrier !== undefined ||
    input.trackingNumber !== undefined ||
    input.trackingUrl !== undefined ||
    input.shippedDate !== undefined ||
    input.expectedDeliveryDate !== undefined;

  if (status === "SHIPPED") {
    if (!input.carrier) addIssue(ctx, "carrier", "Carrier is required when marking an order shipped");
    if (!input.trackingNumber) {
      addIssue(ctx, "trackingNumber", "Tracking number is required when marking an order shipped");
    }
    if (input.carrier === "Other") {
      if (!input.trackingUrl) addIssue(ctx, "trackingUrl", "Tracking URL is required for Other carrier");
      else if (!isValidHttpsUrl(input.trackingUrl)) {
        addIssue(ctx, "trackingUrl", "Tracking URL must be a valid https:// URL");
      }
    } else if (input.carrier && input.trackingUrl !== undefined) {
      addIssue(ctx, "trackingUrl", "Tracking URL is only accepted for Other carrier");
    }
    if (input.shippedDate && input.expectedDeliveryDate && input.expectedDeliveryDate < input.shippedDate) {
      addIssue(ctx, "expectedDeliveryDate", "Expected delivery date cannot be before the shipped date");
    }
  } else if (shippingFieldsPresent) {
    addIssue(ctx, "carrier", "Shipping details can only be provided when marking an order shipped");
  }

  if (status === "CANCELLED") {
    if (!input.reason || input.reason.length < 5) {
      addIssue(ctx, "reason", "Cancellation reason must be at least 5 characters");
    }
    if (!input.confirmOrderNumber) {
      addIssue(ctx, "confirmOrderNumber", "Type the order number to confirm cancellation");
    }
  } else if (input.reason !== undefined || input.reasonCategory !== undefined) {
    if (status !== "ON_HOLD" && status !== "RETURN_REQUESTED") {
      addIssue(ctx, "reason", "A reason is only accepted for cancellation, hold or return requests");
    }
  }

  if (status === "ON_HOLD" || status === "RETURN_REQUESTED") {
    if (!input.reason || input.reason.trim().length < 1) {
      addIssue(ctx, "reason", `A reason is required for ${status === "ON_HOLD" ? "on hold" : "return requested"}`);
    }
    if (status === "ON_HOLD" && input.reasonCategory !== undefined) {
      addIssue(ctx, "reasonCategory", "Reason category is only accepted for cancellations");
    }
  }

  if (status === "REFUNDED") {
    if (!input.refund) addIssue(ctx, "refund", "Refund details are required");
    if (!input.confirmOrderNumber) {
      addIssue(ctx, "confirmOrderNumber", "Type the order number to confirm the refund");
    }
  } else if (input.refund !== undefined) {
    addIssue(ctx, "refund", "Refund details are only accepted when recording a refund");
  }
});

export type FulfillmentTransitionInput = z.infer<typeof fulfillmentTransitionSchema>;

export const recordRefundSchema = z.object({
  version: z
    .number({ error: "Order version is required" })
    .int("Order version must be an integer")
    .positive("Order version must be positive"),
  confirmOrderNumber: z
    .string({ error: "Type the order number to confirm the refund" })
    .trim()
    .min(1, "Type the order number to confirm the refund")
    .max(64),
  amountCents: refundDetailsSchema.shape.amountCents,
  providerReference: refundDetailsSchema.shape.providerReference,
  note: refundDetailsSchema.shape.note,
  notifyCustomer: z.boolean().optional(),
  customerNote: optionalCustomerNote,
  internalNote: optionalInternalNote,
});

export type RecordRefundInput = z.infer<typeof recordRefundSchema>;

export const trackingLookupSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^JER-[A-Z0-9]{10,24}$/, "Enter a valid order number"),
  email: z.string().trim().pipe(z.email("Enter a valid email address").max(254)),
});

export const trackingTokenParamSchema = z.object({
  token: z.string().trim().min(10, "Invalid tracking token").max(2000, "Invalid tracking token"),
});



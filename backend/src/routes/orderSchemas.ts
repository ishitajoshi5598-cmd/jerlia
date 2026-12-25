import { z } from "zod";
import { ProductOptionGroupKind } from "@prisma/client";
import { normalizeUsState, US_COUNTRY_NAME, US_ZIP_PATTERN } from "../lib/usStates";
import { chosenStoneSchema } from "./stoneSchemas";
import { ENGRAVING_MAX_LENGTH, isValidEngravingText } from "../lib/productOptions";

const emptyToUndefined = (v: unknown) => (v === "" || v === undefined ? undefined : v);

const selectedOptionSchema = z.object({
  kind: z.enum(ProductOptionGroupKind),
  value: z.string().trim().min(1, "Option value is required").max(60),
});

const selectedOptionsSchema = z
  .array(selectedOptionSchema)
  .max(3, "Too many selected options")
  .refine((arr) => new Set(arr.map((option) => option.kind)).size === arr.length, {
    message: "Option kinds must be unique",
  })
  .optional()
  .default([]);

export const engravingTextInputSchema = z.preprocess(
  (value) => {
    if (value === null || value === undefined) return undefined;
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  },
  z
    .string()
    .max(ENGRAVING_MAX_LENGTH, `Engraving must be ${ENGRAVING_MAX_LENGTH} characters or fewer`)
    .refine(
      (value) => isValidEngravingText(value),
      "Engraving may only contain letters, numbers, spaces and basic punctuation"
    )
    .optional()
);

export const cartQuoteItemSchema = z.object({
  variantId: z.number().int().positive(),
  // The customer has not chosen a size; the variant only holds a piece in stock.
  sizeToConfirm: z.boolean().optional().default(false),
  selectedOptions: selectedOptionsSchema,
  stone: chosenStoneSchema.optional(),
  engravingText: engravingTextInputSchema,
});

export const cartQuoteRequestSchema = z.object({
  items: z.array(cartQuoteItemSchema).min(1, "At least one item is required").max(50, "Too many items"),
});

export type CartQuoteItemInput = z.infer<typeof cartQuoteItemSchema>;

export const cartQuoteQuerySchema = z.object({
  ids: z
    .string()
    .trim()
    .min(1, "ids is required")
    .regex(/^\d+(,\d+)*$/, "ids must be a comma-separated list of integers")
    .transform((v) => v.split(",").map((n) => Number(n)))
    .refine((arr) => arr.length >= 1 && arr.length <= 50, { message: "ids must contain 1-50 items" })
    .refine((arr) => arr.every((n) => Number.isInteger(n) && n > 0), { message: "ids must be positive integers" })
    .refine((arr) => new Set(arr).size === arr.length, { message: "ids must be unique" }),
});

export type CartQuoteQuery = z.infer<typeof cartQuoteQuerySchema>;

// Shipping is US-only: US state code/name and US ZIP code. Billing details are
// collected by the payment provider and may be international.
const shippingAddressSchema = z.object({
  line1: z.string().trim().min(1, "Address line 1 is required").max(120),
  line2: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(120).optional()),
  // Letters, plus the marks real names use: St. Louis, Coeur d'Alene, Winston-Salem.
  city: z
    .string()
    .trim()
    .min(1, "City is required")
    .max(80)
    .regex(/^\p{L}[\p{L} .'\u2019-]*$/u, "City name can only have letters"),
  state: z
    .string()
    .trim()
    .min(1, "State is required")
    .max(80)
    .transform((value, ctx) => {
      const code = normalizeUsState(value);
      if (!code) {
        ctx.addIssue({ code: "custom", message: "Select a valid US state" });
        return z.NEVER;
      }
      return code;
    }),
  postalCode: z
    .string()
    .trim()
    .regex(US_ZIP_PATTERN, "Enter a valid US ZIP code (12345 or 12345-6789)"),
  country: z
    .string()
    .trim()
    .min(2, "Country is required")
    .max(80)
    .transform((value, ctx) => {
      if (!/^(united states(?: of america)?|us|usa)$/i.test(value)) {
        ctx.addIssue({ code: "custom", message: "Shipping is available within the United States only" });
        return z.NEVER;
      }
      return US_COUNTRY_NAME;
    }),
});

export const createOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(16).max(128),
  // Cash on delivery is disabled for new orders. Existing COD orders stay readable.
  paymentMethod: z.literal("RAZORPAY"),
  customer: z.object({
    name: z.string().trim().min(1, "Name is required").max(120),
    email: z.string().trim().pipe(z.email("Enter a valid email address").max(254)),
    // US numbers: 10 digits, with or without +1, always stored as +15551234567.
    phone: z
      .string()
      .trim()
      .min(1, "Phone number is required")
      .max(30)
      .regex(/^[\d\s().+-]+$/, "Phone number must be 10 digits")
      .transform((value) => value.replace(/\D/g, "").replace(/^1/, ""))
      .refine((digits) => digits.length === 10, { message: "Phone number must be 10 digits" })
      .transform((digits) => `+1${digits}`),
  }),
  shippingAddress: shippingAddressSchema,
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(10),
        sizeToConfirm: z.boolean().optional().default(false),
        selectedOptions: selectedOptionsSchema,
        stone: chosenStoneSchema.optional(),
        engravingText: engravingTextInputSchema,
      })
    )
    .min(1, "At least one item is required")
    .max(50, "Too many items"),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderNumberParamSchema = z.object({
  orderNumber: z.string().trim().regex(/^JER-[A-Z0-9]{10,24}$/, "Invalid order number"),
});

export const paymentVerifySchema = z.object({
  razorpay_payment_id: z.string().trim().min(3, "Payment id is required").max(120),
  razorpay_order_id: z.string().trim().min(3, "Razorpay order id is required").max(120),
  razorpay_signature: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{64}$/, "Invalid payment signature"),
});

export type PaymentVerifyInput = z.infer<typeof paymentVerifySchema>;

export const fakePaymentActionSchema = z.object({
  fake_order_id: z.string().trim().min(3, "Test payment order id is required").max(120),
});

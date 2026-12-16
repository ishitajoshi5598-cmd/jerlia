import { z } from "zod";

const emptyToUndefined = (v: unknown) => (v === "" || v === undefined ? undefined : v);

const intFromQuery = (label: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d+$/, `${label} must be an integer`)
      .transform((v) => Number(v))
  );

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

const addressSchema = z.object({
  line1: z.string().trim().min(1, "Address line 1 is required").max(120),
  line2: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(120).optional()),
  city: z.string().trim().min(1, "City is required").max(80),
  state: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(80).optional()),
  postalCode: z.string().trim().min(1, "Postal code is required").max(20),
  country: z.string().trim().min(2, "Country is required").max(80),
});

export const createOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(16).max(128),
  // Payment method is fixed to Cash on Delivery for now. Kept explicit and separate
  // so an online gateway can be added later without reshaping the order model.
  paymentMethod: z.literal("CASH_ON_DELIVERY"),
  customer: z.object({
    name: z.string().trim().min(1, "Name is required").max(120),
    email: z.string().trim().email("Enter a valid email address").max(254),
    phone: z.string().trim().min(7, "Phone number is required").max(30),
  }),
  shippingAddress: addressSchema,
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(10),
      })
    )
    .min(1, "At least one item is required")
    .max(50, "Too many items"),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderNumberParamSchema = z.object({
  orderNumber: z.string().trim().regex(/^JER-[A-Z0-9]{10,24}$/, "Invalid order number"),
});

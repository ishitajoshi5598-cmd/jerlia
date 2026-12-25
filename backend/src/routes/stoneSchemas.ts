import { z } from "zod";
import { StoneType } from "@prisma/client";
import { STONE_SHAPES, gradeKey, isValidGrade } from "../lib/centreStones";

const gradeShape = {
  type: z.enum(StoneType, { error: "Choose a stone type" }),
  carat: z.string().max(10),
  colour: z.string().max(10).optional().default(""),
  clarity: z.string().max(10).optional().default(""),
};

/** The centre stone on a bag or order line. The price is never sent. */
export const chosenStoneSchema = z
  .object({ ...gradeShape, shape: z.enum(STONE_SHAPES, { error: "Choose a stone shape" }) })
  .refine(isValidGrade, { message: "This stone is not available" });

const MAX_STONE_PRICE_CENTS = 100_000_000;

/** The whole price list at once: a stone left out is a stone not sold. */
export const stonePricesSchema = z.object({
  prices: z
    .array(
      z
        .object({
          ...gradeShape,
          priceCents: z
            .number({ error: "Enter a price" })
            .int("Prices must be whole cents")
            .min(1, "A price must be more than zero")
            .max(MAX_STONE_PRICE_CENTS, "This price is too high"),
        })
        .refine(isValidGrade, { message: "Unknown stone grade" }),
    )
    .max(200, "Too many prices")
    .refine((rows) => new Set(rows.map(gradeKey)).size === rows.length, {
      message: "Each stone can only have one price",
    }),
});

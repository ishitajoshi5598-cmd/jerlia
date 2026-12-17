import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

/**
 * Indian financial year (April 1 to March 31) for a date, evaluated in IST
 * (UTC+05:30), formatted like "2026-27" for an example number JER/2026-27/0001.
 */
export function financialYearLabel(date: Date): string {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  const endYearSuffix = String((startYear + 1) % 100).padStart(2, "0");
  return `${startYear}-${endYearSuffix}`;
}

export function formatInvoiceNumber(financialYear: string, sequence: number): string {
  return `JER/${financialYear}/${String(sequence).padStart(4, "0")}`;
}

/**
 * Allocates the next sequential invoice number for the financial year inside
 * the caller's transaction. The atomic upsert increments a persistent counter,
 * so allocated numbers are never reused even if an order is later cancelled.
 */
export async function allocateInvoiceNumberInTx(
  tx: Prisma.TransactionClient,
  date: Date
): Promise<{ invoiceNumber: string; financialYear: string }> {
  const financialYear = financialYearLabel(date);
  const rows = await tx.$queryRaw<Array<{ lastNumber: number | bigint }>>`
    INSERT INTO "InvoiceSequence" ("financialYear", "lastNumber")
    VALUES (${financialYear}, 1)
    ON CONFLICT ("financialYear")
    DO UPDATE SET "lastNumber" = "InvoiceSequence"."lastNumber" + 1
    RETURNING "lastNumber"
  `;
  const sequence = Number(rows[0]?.lastNumber);
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new Error("Failed to allocate invoice number");
  }
  return {
    financialYear,
    invoiceNumber: formatInvoiceNumber(financialYear, sequence),
  };
}

/**
 * Backfills an invoice number for a paid order created before invoice
 * numbering existed. New paid orders receive their number when payment is
 * recorded; this fallback allocates once and never reuses a number.
 */
export async function ensureInvoiceNumberForOrder(orderId: number): Promise<string | null> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, paymentStatus: true, invoiceNumber: true, paidAt: true, createdAt: true },
    });
    if (!order || order.paymentStatus !== "PAID") return null;
    if (order.invoiceNumber) return order.invoiceNumber;

    const allocated = await allocateInvoiceNumberInTx(tx, order.paidAt ?? order.createdAt);
    const updated = await tx.order.updateMany({
      where: { id: order.id, invoiceNumber: null, paymentStatus: "PAID" },
      data: {
        invoiceNumber: allocated.invoiceNumber,
        invoiceFinancialYear: allocated.financialYear,
      },
    });
    if (updated.count === 1) return allocated.invoiceNumber;

    const current = await tx.order.findUnique({
      where: { id: order.id },
      select: { invoiceNumber: true },
    });
    return current?.invoiceNumber ?? null;
  });
}

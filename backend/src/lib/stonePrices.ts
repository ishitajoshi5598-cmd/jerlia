import { gradeKey } from "./centreStones";
import { prisma } from "./prisma";

/** Every stone on sale, by gradeKey. */
export async function loadStonePrices(): Promise<Map<string, number>> {
  const rows = await prisma.stonePrice.findMany();
  return new Map(rows.map((row) => [gradeKey(row), row.priceCents]));
}

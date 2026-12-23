import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { adminSearchRateLimiter } from "../lib/adminSearchRateLimit";

/**
 * Admin command-palette search. Results never include emails, addresses or
 * phone numbers - customers are matched by name and returned as name + count.
 */
export const adminSearchRouter = Router();

const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
});

function splitName(name: string): { firstName: string; lastInitial: string } {
  const parts = name.trim().split(/\s+/);
  return {
    firstName: parts[0] ?? "",
    lastInitial: parts[1]?.[0]?.toUpperCase() ?? "",
  };
}

adminSearchRouter.get("/", adminSearchRateLimiter, async (req, res, next) => {
  try {
    const parsed = searchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.json({ orders: [], products: [], customers: [] });
      return;
    }
    const q = parsed.data.q;
    const insensitive = { contains: q, mode: "insensitive" as const };

    const [orders, products, matchedCustomers] = await Promise.all([
      prisma.order.findMany({
        where: { OR: [{ orderNumber: insensitive }, { customerName: insensitive }] },
        select: { orderNumber: true, customerName: true, status: true },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.product.findMany({
        where: { OR: [{ name: insensitive }, { slug: insensitive }] },
        select: { name: true, slug: true },
        orderBy: { name: "asc" },
        take: 8,
      }),
      prisma.order.findMany({
        where: { customerName: insensitive },
        select: { email: true, customerName: true },
        distinct: ["email"],
        take: 8,
      }),
    ]);

    // Order counts per matched customer; emails stay inside this query.
    const counts = matchedCustomers.length
      ? await prisma.order.groupBy({
          by: ["email"],
          where: { email: { in: matchedCustomers.map((customer) => customer.email) } },
          _count: { _all: true },
        })
      : [];
    const countByEmail = new Map(counts.map((row) => [row.email, row._count._all]));

    res.json({
      orders: orders.map((order) => {
        const { firstName, lastInitial } = splitName(order.customerName);
        return { orderNumber: order.orderNumber, firstName, lastInitial, status: order.status };
      }),
      products,
      customers: matchedCustomers.map((customer) => ({
        name: customer.customerName,
        orderCount: countByEmail.get(customer.email) ?? 1,
      })),
    });
  } catch (err) {
    next(err);
  }
});

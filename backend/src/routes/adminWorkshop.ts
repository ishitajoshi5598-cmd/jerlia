import { Router } from "express";
import type { FulfillmentStatus } from "@prisma/client";
import { describeSize, rulesForSizeType } from "../lib/categories";
import { prisma } from "../lib/prisma";
import {
  ACTIVE_PRE_SHIPMENT_STATUSES,
  computeDispatchBy,
  isOrderLate,
} from "../lib/fulfillmentState";

export const adminWorkshopRouter = Router();

const MAX_ORDERS = 300;

/** Steps that need no extra details. Shipping and holds stay on the order page. */
export const SIMPLE_NEXT_STEP: Partial<Record<FulfillmentStatus, FulfillmentStatus>> = {
  PLACED: "ACCEPTED",
  ACCEPTED: "IN_PRODUCTION",
  IN_PRODUCTION: "QUALITY_CHECK",
  QUALITY_CHECK: "READY_TO_SHIP",
};

/** Every order still in the workshop, the most urgent first. */
adminWorkshopRouter.get("/", async (_req, res, next) => {
  try {
    const rows = await prisma.order.findMany({
      where: { paymentStatus: "PAID", fulfillmentStatus: { in: ACTIVE_PRE_SHIPMENT_STATUSES } },
      orderBy: { createdAt: "asc" },
      take: MAX_ORDERS,
      select: {
        orderNumber: true,
        fulfillmentStatus: true,
        version: true,
        createdAt: true,
        dispatchDays: true,
        _count: { select: { photos: true } },
        items: {
          select: {
            productName: true,
            sizeType: true,
            ringSize: true,
            quantity: true,
            selectedOptions: true,
            engravingText: true,
            product: {
              select: {
                category: { select: { slug: true, sizeType: true } },
                onHandImageUrl: true,
                images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
              },
            },
          },
          orderBy: { id: "asc" },
        },
      },
    });

    const orders = rows
      .map((row) => ({
        orderNumber: row.orderNumber,
        fulfillmentStatus: row.fulfillmentStatus,
        nextStatus: row.fulfillmentStatus ? (SIMPLE_NEXT_STEP[row.fulfillmentStatus] ?? null) : null,
        version: row.version,
        dispatchBy: computeDispatchBy(row.createdAt, row.dispatchDays),
        isLate: isOrderLate(row),
        photoCount: row._count.photos,
        items: row.items.map(({ product, ...item }) => ({
          ...item,
          categorySlug: product.category.slug,
          sizeLabel: rulesForSizeType(item.sizeType).sizeLabel,
          sizeText: describeSize(item.sizeType, item.ringSize),
          imageUrl: product.images[0]?.url ?? product.onHandImageUrl ?? null,
        })),
      }))
      .sort((a, b) => a.dispatchBy.getTime() - b.dispatchBy.getTime());

    res.setHeader("Cache-Control", "no-store");
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

import { Router, type Response } from "express";
import { createHash, timingSafeEqual } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import {
  trackingLookupSchema,
  trackingPhotoParamSchema,
  trackingTokenParamSchema,
} from "./fulfillmentSchemas";
import { consumeTrackingLookupAttempt } from "../lib/trackingRateLimit";
import { createTrackingToken, getTrackingLinkSecret, verifyTrackingToken } from "../lib/trackingToken";
import { readOrderPhoto } from "../lib/orderPhotos";
import { FULFILLMENT_STATUSES } from "../lib/fulfillmentState";
import { describeSize, rulesForSizeType } from "../lib/categories";

export const trackingRouter = Router();

export const TRACKING_GENERIC_ERROR =
  "We couldn't find an order with that order number and email address.";
export const TRACKING_INVALID_TOKEN_ERROR =
  "This tracking link is invalid or has expired. Enter your order number and email to continue.";

const FULFILLMENT_STATUS_LABELS: Record<string, string> = {
  PLACED: "Order placed",
  ACCEPTED: "Order accepted",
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

const CUSTOMER_EVENT_TYPES = ["PAYMENT_VERIFIED", "STATUS_CHANGE", "AUTO_CANCELLED"] as const;

/** Photo addresses stop working after this long; reloading makes new ones. */
const PHOTO_LINK_SECONDS = 60 * 60;

const safeTrackSelect = {
  id: true,
  orderNumber: true,
  email: true,
  paymentStatus: true,
  fulfillmentStatus: true,
  createdAt: true,
  paidAt: true,
  carrier: true,
  trackingNumber: true,
  trackingUrl: true,
  shippedAt: true,
  expectedDeliveryDate: true,
  items: {
    select: {
      productName: true,
      sizeType: true,
      ringSize: true,
      selectedOptions: true,
      engravingText: true,
      product: {
        select: {
          category: { select: { slug: true } },
          onHandImageUrl: true,
          images: {
            select: { url: true },
            orderBy: { sortOrder: "asc" },
            take: 1,
          },
        },
      },
    },
  },
  events: {
    where: { type: { in: [...CUSTOMER_EVENT_TYPES] }, toStatus: { not: null } },
    select: {
      id: true,
      type: true,
      toStatus: true,
      customerNote: true,
      createdAt: true,
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
  photos: {
    select: { id: true, caption: true, width: true, height: true, createdAt: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
} satisfies Prisma.OrderSelect;

type SafeTrackRow = Prisma.OrderGetPayload<{ select: typeof safeTrackSelect }>;

function customerTimeline(row: SafeTrackRow) {
  return row.events
    .filter((event) => event.toStatus !== null)
    .map((event) => ({
      status: event.toStatus as string,
      label: FULFILLMENT_STATUS_LABELS[event.toStatus as string] ?? String(event.toStatus),
      date: event.createdAt,
      note: event.customerNote ?? null,
    }));
}

function customerPhotos(row: SafeTrackRow) {
  if (row.photos.length === 0 || !getTrackingLinkSecret()) return [];
  const token = createTrackingToken(row.id, new Date(), PHOTO_LINK_SECONDS);
  return row.photos.map((photo) => ({
    url: `/api/track/${token}/photos/${photo.id}`,
    caption: photo.caption,
    width: photo.width,
    height: photo.height,
    date: photo.createdAt,
  }));
}

function toSafeTrackingOrder(row: SafeTrackRow) {
  const status = row.fulfillmentStatus as string;
  const hasTracking =
    row.carrier !== null ||
    row.trackingNumber !== null ||
    row.trackingUrl !== null ||
    row.shippedAt !== null ||
    row.expectedDeliveryDate !== null;

  return {
    orderNumber: row.orderNumber,
    placedAt: row.paidAt ?? row.createdAt,
    currentStatus: status,
    currentStatusLabel: FULFILLMENT_STATUS_LABELS[status] ?? status,
    items: row.items.map((item) => ({
      productName: item.productName,
      categorySlug: item.product.category.slug,
      sizeType: item.sizeType,
      sizeLabel: rulesForSizeType(item.sizeType).sizeLabel,
      sizeText: describeSize(item.sizeType, item.ringSize),
      ringSize: item.ringSize,
      selectedOptions: item.selectedOptions,
      engravingText: item.engravingText,
      imageUrl: item.product.images[0]?.url ?? item.product.onHandImageUrl ?? null,
    })),
    timeline: customerTimeline(row),
    photos: customerPhotos(row),
    tracking: hasTracking
      ? {
          carrier: row.carrier,
          trackingNumber: row.trackingNumber,
          trackingUrl: row.trackingUrl,
          expectedDeliveryDate: row.expectedDeliveryDate,
        }
      : null,
  };
}

function emailsMatchConstantTime(inputEmail: string, storedEmail: string | null): boolean {
  if (!storedEmail) return false;
  const left = createHash("sha256").update(inputEmail.trim().toLowerCase()).digest();
  const right = createHash("sha256").update(storedEmail.trim().toLowerCase()).digest();
  return left.length === right.length && timingSafeEqual(left, right);
}

function isTrackableOrder(row: {
  paymentStatus: string | null;
  fulfillmentStatus: string | null;
}): boolean {
  return Boolean(
    row.paymentStatus === "PAID" &&
      row.fulfillmentStatus &&
      (FULFILLMENT_STATUSES as readonly string[]).includes(row.fulfillmentStatus)
  );
}

function setNoStore(res: Response) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
}

trackingRouter.use((_req, res, next) => {
  setNoStore(res);
  next();
});

trackingRouter.post("/lookup", async (req, res, next) => {
  try {
    const input = trackingLookupSchema.parse(req.body);
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const rate = consumeTrackingLookupAttempt(ip, input.orderNumber);
    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfterSeconds));
      throw new ApiError(429, "Too many tracking attempts. Please wait and try again.");
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: input.orderNumber },
      select: safeTrackSelect,
    });

    if (
      !order ||
      !isTrackableOrder(order) ||
      !emailsMatchConstantTime(input.email, order.email)
    ) {
      // Same generic response whether the order is unknown or the email is wrong.
      throw new ApiError(404, TRACKING_GENERIC_ERROR);
    }

    res.json({ order: toSafeTrackingOrder(order) });
  } catch (err) {
    next(err);
  }
});

trackingRouter.get("/:token", async (req, res, next) => {
  try {
    const parsed = trackingTokenParamSchema.safeParse(req.params);
    if (!parsed.success) {
      throw new ApiError(401, TRACKING_INVALID_TOKEN_ERROR);
    }
    const verified = verifyTrackingToken(parsed.data.token);
    if (!verified) {
      throw new ApiError(401, TRACKING_INVALID_TOKEN_ERROR);
    }

    const order = await prisma.order.findUnique({
      where: { id: verified.orderId },
      select: safeTrackSelect,
    });
    if (!order || !isTrackableOrder(order)) {
      throw new ApiError(404, TRACKING_GENERIC_ERROR);
    }

    res.json({ order: toSafeTrackingOrder(order) });
  } catch (err) {
    next(err);
  }
});

trackingRouter.get("/:token/photos/:photoId", async (req, res, next) => {
  try {
    const parsed = trackingPhotoParamSchema.safeParse(req.params);
    const verified = parsed.success ? verifyTrackingToken(parsed.data.token) : null;
    if (!parsed.success || !verified) {
      throw new ApiError(401, TRACKING_INVALID_TOKEN_ERROR);
    }
    const data = await readOrderPhoto(parsed.data.photoId, {
      id: verified.orderId,
      paymentStatus: "PAID",
      fulfillmentStatus: { not: null },
    });
    res.type("image/jpeg").send(data);
  } catch (err) {
    next(err);
  }
});

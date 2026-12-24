import sharp from "sharp";
import type { FulfillmentStatus, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { ApiError } from "../middleware/errorHandler";
import { detectImageType } from "./imageType";

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTOS_PER_ORDER = 12;
const MAX_SIDE_PX = 1600;
const MAX_INPUT_PIXELS = 60_000_000;

const CLOSED_STATUSES: FulfillmentStatus[] = ["CANCELLED", "RETURNED", "REFUNDED"];

/** Everything about a photo except its bytes, which are only read to serve it. */
export const orderPhotoSelect = {
  id: true,
  caption: true,
  stage: true,
  width: true,
  height: true,
  createdAt: true,
} satisfies Prisma.OrderPhotoSelect;

/**
 * Re-encodes a photo from a phone. That turns it the right way up, limits its
 * size and drops everything hidden in the file, including where it was taken.
 */
export async function prepareOrderPhoto(source: Buffer) {
  if (!detectImageType(source)) {
    throw new ApiError(400, "Only JPG, PNG and WebP photos are allowed");
  }
  try {
    const { data, info } = await sharp(source, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    throw new ApiError(400, "This photo could not be read. Try saving it again as a JPG");
  }
}

export async function addOrderPhoto(params: {
  orderNumber: string;
  source: Buffer;
  caption: string | null;
  adminId: number;
}) {
  const { orderNumber, source, caption, adminId } = params;
  const photo = await prepareOrderPhoto(source);

  return prisma.$transaction(async (tx) => {
    // Lock the order so two uploads at once cannot both take the last place.
    const locked = await tx.$queryRaw<{ id: number }[]>`
      SELECT "id" FROM "Order" WHERE "orderNumber" = ${orderNumber} FOR UPDATE`;
    if (locked.length === 0) throw new ApiError(404, "Order not found");
    const order = await tx.order.findUniqueOrThrow({
      where: { id: locked[0].id },
      select: { id: true, fulfillmentStatus: true, _count: { select: { photos: true } } },
    });
    if (!order.fulfillmentStatus || CLOSED_STATUSES.includes(order.fulfillmentStatus)) {
      throw new ApiError(409, "Photos can only be added to paid orders that are still open");
    }
    if (order._count.photos >= MAX_PHOTOS_PER_ORDER) {
      throw new ApiError(409, `An order can have up to ${MAX_PHOTOS_PER_ORDER} photos`);
    }
    const created = await tx.orderPhoto.create({
      data: {
        orderId: order.id,
        ...photo,
        caption,
        stage: order.fulfillmentStatus,
        createdByAdminId: adminId,
      },
      select: orderPhotoSelect,
    });
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: "PHOTO_ADDED",
        actorType: "ADMIN",
        actorAdminId: adminId,
        internalNote: caption,
      },
    });
    return created;
  });
}

export async function removeOrderPhoto(params: {
  orderNumber: string;
  photoId: number;
  adminId: number;
}) {
  const { orderNumber, photoId, adminId } = params;
  await prisma.$transaction(async (tx) => {
    const photo = await tx.orderPhoto.findFirst({
      where: { id: photoId, order: { orderNumber } },
      select: { orderId: true, caption: true },
    });
    const removed = photo ? await tx.orderPhoto.deleteMany({ where: { id: photoId } }) : null;
    if (!photo || removed?.count !== 1) throw new ApiError(404, "Photo not found");
    await tx.orderEvent.create({
      data: {
        orderId: photo.orderId,
        type: "PHOTO_REMOVED",
        actorType: "ADMIN",
        actorAdminId: adminId,
        internalNote: photo.caption,
      },
    });
  });
}

/** The bytes of one photo, only when it belongs to the order in `where`. */
export async function readOrderPhoto(
  photoId: number,
  order: Prisma.OrderWhereInput
): Promise<Buffer> {
  const photo = await prisma.orderPhoto.findFirst({
    where: { id: photoId, order },
    select: { data: true },
  });
  if (!photo) throw new ApiError(404, "Photo not found");
  return Buffer.from(photo.data);
}

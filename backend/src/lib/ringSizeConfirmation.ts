import { prisma } from "./prisma";
import { ApiError } from "../middleware/errorHandler";
import { ACTIVE_PRE_SHIPMENT_STATUSES } from "./fulfillmentState";
import { VERSION_CONFLICT_MESSAGE } from "./fulfillmentService";
import { SIZE_TO_CONFIRM } from "./sizeToConfirm";

/**
 * Sets the size of a ring that was ordered without one. The reserved piece
 * moves from the stand-in size to the real one; the price paid never changes.
 */
export async function confirmRingSize(params: {
  orderNumber: string;
  itemId: number;
  variantId: number;
  version: number;
  adminId: number;
}): Promise<void> {
  const { orderNumber, itemId, variantId, version, adminId } = params;

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { orderNumber },
      select: {
        id: true,
        version: true,
        fulfillmentStatus: true,
        stockReleasedAt: true,
        items: {
          where: { id: itemId },
          select: {
            productId: true,
            productName: true,
            variantId: true,
            quantity: true,
            sizeType: true,
            ringSize: true,
          },
        },
      },
    });
    const item = order?.items[0];
    if (!order || !item) throw new ApiError(404, "Order item not found");
    if (order.version !== version) throw new ApiError(409, VERSION_CONFLICT_MESSAGE);
    if (item.sizeType !== "RING") {
      throw new ApiError(409, "This item does not take a ring size");
    }
    if (item.ringSize !== SIZE_TO_CONFIRM) {
      throw new ApiError(409, "This ring already has a size");
    }
    if (
      !order.fulfillmentStatus ||
      !ACTIVE_PRE_SHIPMENT_STATUSES.includes(order.fulfillmentStatus)
    ) {
      throw new ApiError(409, "The size can only be set on a paid order that has not shipped");
    }

    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, productId: item.productId },
      select: { ringSize: true },
    });
    if (!variant) throw new ApiError(400, "This size does not belong to the ordered ring");

    const claimed = await tx.order.updateMany({
      where: { id: order.id, version },
      data: { version: { increment: 1 } },
    });
    if (claimed.count !== 1) throw new ApiError(409, VERSION_CONFLICT_MESSAGE);

    if (variantId !== item.variantId && order.stockReleasedAt === null) {
      const reserved = await tx.productVariant.updateMany({
        where: { id: variantId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (reserved.count !== 1) {
        throw new ApiError(
          409,
          `Size ${variant.ringSize} is out of stock. Add stock on the product first.`,
        );
      }
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
    }

    await tx.orderItem.update({
      where: { id: itemId },
      data: { variantId, ringSize: variant.ringSize },
    });
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        type: "NOTE",
        actorType: "ADMIN",
        actorAdminId: adminId,
        internalNote: `Ring size set to ${variant.ringSize} for ${item.productName}.`,
      },
    });
  });
}

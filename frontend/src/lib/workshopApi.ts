import { AdminApiError, adminRequest } from "./adminApi";
import type { FulfillmentStatus } from "./fulfillment";

export type OrderPhoto = {
  id: number;
  caption: string | null;
  stage: FulfillmentStatus;
  width: number;
  height: number;
  createdAt: string;
};

export type WorkshopItem = {
  productName: string;
  categorySlug: string;
  ringSize: string;
  sizeType: "RING" | "CHAIN_LENGTH" | "NONE";
  sizeLabel: string | null;
  sizeText: string | null;
  quantity: number;
  selectedOptions: unknown;
  engravingText: string | null;
  imageUrl: string | null;
};

export type WorkshopOrder = {
  orderNumber: string;
  fulfillmentStatus: FulfillmentStatus;
  /** The next step, when it needs no extra details such as a tracking number. */
  nextStatus: FulfillmentStatus | null;
  version: number;
  dispatchBy: string;
  isLate: boolean;
  photoCount: number;
  items: WorkshopItem[];
};

const orderPath = (orderNumber: string) => `/api/admin/orders/${encodeURIComponent(orderNumber)}`;

export async function fetchWorkshop(): Promise<WorkshopOrder[]> {
  const data = await adminRequest<{ orders: WorkshopOrder[] }>("/api/admin/workshop");
  return data.orders;
}

export async function moveWorkshopOrder(
  order: Pick<WorkshopOrder, "orderNumber" | "version" | "nextStatus">,
  csrfToken: string,
): Promise<void> {
  await adminRequest(`${orderPath(order.orderNumber)}/fulfillment`, {
    method: "POST",
    csrfToken,
    body: { toStatus: order.nextStatus, version: order.version },
  });
}

export function orderPhotoUrl(orderNumber: string, photoId: number): string {
  return `${orderPath(orderNumber)}/photos/${photoId}`;
}

export async function addOrderPhoto(
  orderNumber: string,
  file: File,
  caption: string,
  csrfToken: string,
): Promise<OrderPhoto> {
  const form = new FormData();
  form.append("caption", caption);
  form.append("photo", file);
  const res = await fetch(`${orderPath(orderNumber)}/photos`, {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRF-Token": csrfToken },
    body: form,
  });
  const data = (await res.json().catch(() => null)) as {
    photo?: OrderPhoto;
    error?: string;
    details?: { message?: string }[];
  } | null;
  if (!res.ok || !data?.photo) {
    const reason = data?.details?.[0]?.message ?? data?.error ?? "The photo could not be saved.";
    throw new AdminApiError(res.status, reason);
  }
  return data.photo;
}

export function removeOrderPhoto(
  orderNumber: string,
  photoId: number,
  csrfToken: string,
): Promise<void> {
  return adminRequest(orderPhotoUrl(orderNumber, photoId), { method: "DELETE", csrfToken });
}

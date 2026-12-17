import { API_BASE } from "./apiBase";

export const ADMIN_API_BASE = API_BASE;

export class AdminApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  csrfToken?: string | null;
};

function messageFromBody(data: unknown): string {
  if (!data || typeof data !== "object") return "Request failed";
  const body = data as { error?: string; details?: Array<{ message?: string }> };
  const details = Array.isArray(body.details)
    ? body.details
        .map((d) => d?.message)
        .filter((m): m is string => Boolean(m))
        .join("; ")
    : "";
  if (body.error && details) return `${body.error}: ${details}`;
  return body.error || details || "Request failed";
}

export async function adminRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.csrfToken) headers["X-CSRF-Token"] = options.csrfToken;

  const res = await fetch(`${ADMIN_API_BASE}${path}`, {
    method: options.method ?? "GET",
    credentials: "include",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new AdminApiError(res.status, messageFromBody(data), (data as { details?: unknown } | null)?.details);
  }
  return data as T;
}

export async function adminUploadImage(
  file: File,
  csrfToken: string
): Promise<{ url: string; filename: string; mimeType: string }> {
  const form = new FormData();
  form.append("image", file);

  const res = await fetch(`${ADMIN_API_BASE}/api/admin/uploads`, {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRF-Token": csrfToken },
    body: form,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new AdminApiError(res.status, messageFromBody(data), (data as { details?: unknown } | null)?.details);
  }
  return data as { url: string; filename: string; mimeType: string };
}

export type AdminProductVariant = {
  id: number;
  ringSize: string;
  stock: number;
  sku: string;
  priceAdjustment: number | null;
};

export type AdminProduct = {
  id: number;
  name: string;
  slug: string;
  description: string;
  basePrice: number;
  metal: string;
  purity: string;
  stone: string;
  style: string;
  weightGrams: string;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
  category: { name: string; slug: string };
  images: { url: string; altText: string; sortOrder: number }[];
  variants: AdminProductVariant[];
};

export type AdminProductListResponse = {
  items: AdminProduct[];
  total: number;
  page: number;
  totalPages: number;
};

export type AdminOrderStatus = "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
export type AdminPaymentStatus = "AWAITING_PAYMENT" | "PAID" | "PAYMENT_FAILED" | null;
export type AdminRefundDecision = "REFUND" | "NO_REFUND";

export type AdminOrderListItem = {
  orderNumber: string;
  status: AdminOrderStatus;
  paymentStatus: AdminPaymentStatus;
  paymentMethod: string;
  customerName: string;
  email: string;
  subtotalCents: number;
  shippingCents: number | null;
  importDutyCents: number | null;
  totalCents: number;
  currency: string;
  createdAt: string;
  paidAt: string | null;
  itemCount: number;
};

export type AdminOrderDetail = {
  orderNumber: string;
  status: AdminOrderStatus;
  paymentStatus: AdminPaymentStatus;
  paymentMethod: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  paidAt: string | null;
  stockReleaseAt: string | null;
  stockReleasedAt: string | null;
  refundDecision: AdminRefundDecision | null;
  refundNote: string | null;
  refundDecidedAt: string | null;
  customerName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string;
  country: string;
  subtotalCents: number;
  shippingCents: number | null;
  taxCents: number | null;
  importDutyCents: number | null;
  importDutyRateBps: number | null;
  totalCents: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  items: {
    productName: string;
    ringSize: string;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
  }[];
  allowedNextStatuses: AdminOrderStatus[];
};

export type AdminStoreSettings = {
  configured: boolean;
  shippingFeeCents: number;
  shippingFeeDollars: string;
  importDutyRateBps: number;
  importDutyPercent: string;
  updatedAt: string;
};

/** Downloads a paid order's invoice using the authenticated admin cookie. */
export async function adminDownloadOrderInvoice(orderNumber: string): Promise<void> {
  const res = await fetch(
    `${ADMIN_API_BASE}/api/admin/orders/${encodeURIComponent(orderNumber)}/invoice`,
    { credentials: "include" }
  );
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new AdminApiError(res.status, messageFromBody(data));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `invoice-${orderNumber}.html`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export type AdminOrderListResponse = {
  items: AdminOrderListItem[];
  total: number;
  page: number;
  totalPages: number;
};

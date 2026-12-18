import { API_BASE } from "./apiBase";
import type { TrustIcon } from "./checkoutApi";
import type { HomeSettings, StyleTileSetting } from "./homeApi";
import type { AdminRingPageSections } from "./ringPageTypes";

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

export async function adminUploadVideo(
  file: File,
  csrfToken: string
): Promise<{ url: string; filename: string; mimeType: string }> {
  const form = new FormData();
  form.append("video", file);

  const res = await fetch(`${ADMIN_API_BASE}/api/admin/uploads/video`, {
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

export async function adminListPairingOptions(excludeId?: number): Promise<AdminPairingOption[]> {
  const query = excludeId !== undefined ? `?excludeId=${encodeURIComponent(String(excludeId))}` : "";
  const data = await adminRequest<{ items: AdminPairingOption[] }>(`/api/admin/products/pairing-options${query}`);
  return data.items;
}

export type AdminProductVariant = {
  id: number;
  ringSize: string;
  stock: number;
  sku: string;
  priceAdjustment: number | null;
};

export type AdminProductOption = {
  value: string;
  label: string;
  priceAdjustment: number;
  enabled: boolean;
  sortOrder: number;
};

export type AdminProductOptionGroup = {
  kind: "METAL_COLOUR" | "PURITY" | "CARAT";
  label: string;
  sortOrder: number;
  options: AdminProductOption[];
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
  shape: string | null;
  style: string;
  weightGrams: string;
  hsCode: string;
  onHandImageUrl: string | null;
  badge: "NEW" | "BEST_SELLER" | "LIMITED" | null;
  compareAtPrice: number | null;
  isFeatured: boolean;
  isActive: boolean;
  madeToOrder: boolean;
  dispatchDays: number;
  createdAt: string;
  category: { name: string; slug: string };
  images: { url: string; altText: string; metal: string | null; sortOrder: number }[];
  variants: AdminProductVariant[];
  optionGroups: AdminProductOptionGroup[];
  pairings: {
    sortOrder: number;
    pairedProduct: { id: number; name: string; slug: string; metal: string; style: string; isActive: boolean };
  }[];
};

export type AdminPairingOption = {
  id: number;
  name: string;
  slug: string;
  metal: string;
  style: string;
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

export type AdminOrderEmail = {
  id: number;
  type: "ORDER_RECEIPT" | "ADMIN_PAID_ALERT" | "ORDER_SHIPPED";
  status: "PENDING" | "SENDING" | "SENT" | "FAILED";
  attempts: number;
  lastAttemptAt: string | null;
  sentAt: string | null;
  lastError: string | null;
  createdAt: string;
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
  expiryCancelledAt: string | null;
  trackingNumber: string | null;
  carrier: string | null;
  shippedAt: string | null;
  invoiceNumber: string | null;
  invoiceFinancialYear: string | null;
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
    hsCode: string;
    ringSize: string;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
    selectedOptions: unknown;
    engravingText: string | null;
    engravingPriceCents: number;
  }[];
  emails: AdminOrderEmail[];
  allowedNextStatuses: AdminOrderStatus[];
};

export type AdminTrustItem = {
  icon: TrustIcon;
  label: string;
  enabled: boolean;
};

export type AdminStoreSettings = {
  configured: boolean;
  shippingFeeCents: number;
  shippingFeeDollars: string;
  importDutyRateBps: number;
  importDutyPercent: string;
  sellerLegalName: string | null;
  sellerAddress: string | null;
  sellerGstin: string | null;
  sellerIec: string | null;
  sellerLutReference: string | null;
  sellerCountryOfOrigin: string;
  sellerDetailsComplete: boolean;
  engravingPriceCents: number;
  engravingPriceDollars: string;
  trustItems: AdminTrustItem[];
  returnsLineText: string;
  ringPageSections: AdminRingPageSections;
  updatedAt: string;
};

export type AdminPolicyPage = {
  slug: string;
  title: string;
  description: string | null;
  content: string;
  updatedAt: string;
};

export type AdminPolicyUpdateInput = {
  title?: string;
  description?: string | null;
  content?: string;
};

export async function adminListPolicies(): Promise<AdminPolicyPage[]> {
  const data = await adminRequest<{ pages: AdminPolicyPage[] }>("/api/admin/policies");
  return data.pages;
}

export async function adminGetPolicy(slug: string): Promise<AdminPolicyPage> {
  const data = await adminRequest<{ page: AdminPolicyPage }>(
    `/api/admin/policies/${encodeURIComponent(slug)}`
  );
  return data.page;
}

export async function adminUpdatePolicy(
  slug: string,
  input: AdminPolicyUpdateInput,
  csrfToken: string
): Promise<AdminPolicyPage> {
  const data = await adminRequest<{ page: AdminPolicyPage }>(
    `/api/admin/policies/${encodeURIComponent(slug)}`,
    { method: "PATCH", csrfToken, body: input }
  );
  return data.page;
}

/** Retries a failed or pending order email and returns the updated record. */
export async function adminRetryOrderEmail(
  orderNumber: string,
  emailId: number,
  csrfToken: string
): Promise<AdminOrderEmail> {
  const data = await adminRequest<{ email: AdminOrderEmail }>(
    `/api/admin/orders/${encodeURIComponent(orderNumber)}/emails/${emailId}/retry`,
    { method: "POST", csrfToken }
  );
  return data.email;
}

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

export type AdminHomeSettings = HomeSettings & { updatedAt: string };

export type AdminReview = {
  id: number;
  name: string;
  city: string | null;
  rating: number;
  text: string;
  approved: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminReviewInput = {
  name: string;
  city: string | null;
  rating: number;
  text: string;
  approved: boolean;
};

export type AdminNewsletterSubscriber = {
  id: number;
  email: string;
  consentText: string;
  createdAt: string;
};

export type AdminNewsletterListResponse = {
  subscribers: AdminNewsletterSubscriber[];
  total: number;
};

export async function adminGetHome(): Promise<AdminHomeSettings> {
  const data = await adminRequest<{ settings: AdminHomeSettings }>("/api/admin/home");
  return data.settings;
}

export async function adminUpdateHome(
  input: Partial<Omit<HomeSettings, "styleTiles" | "updatedAt">> & {
    styleTiles?: StyleTileSetting[];
  },
  csrfToken: string
): Promise<AdminHomeSettings> {
  const data = await adminRequest<{ settings: AdminHomeSettings }>("/api/admin/home", {
    method: "PATCH",
    csrfToken,
    body: input,
  });
  return data.settings;
}

export async function adminListReviews(): Promise<AdminReview[]> {
  const data = await adminRequest<{ reviews: AdminReview[] }>("/api/admin/reviews");
  return data.reviews;
}

export async function adminCreateReview(
  input: AdminReviewInput,
  csrfToken: string
): Promise<AdminReview> {
  const data = await adminRequest<{ review: AdminReview }>("/api/admin/reviews", {
    method: "POST",
    csrfToken,
    body: input,
  });
  return data.review;
}

export async function adminUpdateReview(
  id: number,
  input: Partial<AdminReviewInput>,
  csrfToken: string
): Promise<AdminReview> {
  const data = await adminRequest<{ review: AdminReview }>(`/api/admin/reviews/${id}`, {
    method: "PATCH",
    csrfToken,
    body: input,
  });
  return data.review;
}

export async function adminDeleteReview(id: number, csrfToken: string): Promise<void> {
  await adminRequest<void>(`/api/admin/reviews/${id}`, {
    method: "DELETE",
    csrfToken,
  });
}

export async function adminListNewsletterSubscribers(): Promise<AdminNewsletterListResponse> {
  return adminRequest<AdminNewsletterListResponse>("/api/admin/newsletter");
}

export async function adminDownloadNewsletterCsv(): Promise<void> {
  const res = await fetch(`${ADMIN_API_BASE}/api/admin/newsletter/export`, {
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new AdminApiError(res.status, messageFromBody(data));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "jerlia-newsletter-subscribers.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

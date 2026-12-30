import { API_BASE } from "./apiBase";
import type { TrustIcon } from "./checkoutApi";
import type { HomeSettings, StyleTileSetting } from "./homeApi";
import type { StonePrice } from "./stones";
import type { AdminRingPageSections } from "./ringPageTypes";
import type { OrderPhoto } from "./workshopApi";
import type { CancellationReasonCategory, Carrier, FulfillmentStatus } from "./fulfillment";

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
  weightGrams: string | null;
  sideStones: string | null;
  bandWidthMm: string | null;
  settingHeightMm: string | null;
  hsCode: string;
  onHandImageUrl: string | null;
  videoUrl: string | null;
  detailBoxes: { title: string; text: string }[];
  isSetting: boolean;
  settingShapes: string[];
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
export type AdminFulfillmentStatus = FulfillmentStatus;

export type AdminOrderEventType =
  | "STATUS_CHANGE"
  | "NOTE"
  | "TRACKING_UPDATED"
  | "REFUND_RECORDED"
  | "EMAIL_SENT"
  | "EMAIL_FAILED"
  | "PAYMENT_VERIFIED"
  | "AUTO_CANCELLED"
  | "PHOTO_ADDED"
  | "PHOTO_REMOVED";

export type AdminOrderEventActorType = "ADMIN" | "SYSTEM" | "WEBHOOK";

export type AdminOrderEvent = {
  id: number;
  type: AdminOrderEventType;
  fromStatus: AdminFulfillmentStatus | null;
  toStatus: AdminFulfillmentStatus | null;
  actorType: AdminOrderEventActorType;
  actorAdminId: number | null;
  actorEmail: string | null;
  internalNote: string | null;
  customerNote: string | null;
  metadata: unknown;
  createdAt: string;
};

export type AdminOrderRefund = {
  id: number;
  amountCents: number;
  providerReference: string;
  note: string;
  createdByAdminId: number | null;
  createdByEmail: string | null;
  createdAt: string;
};

export type AdminOrderEmailType =
  | "ORDER_RECEIPT"
  | "ADMIN_PAID_ALERT"
  | "ORDER_SHIPPED"
  | "ORDER_ACCEPTED"
  | "ORDER_DELIVERED"
  | "ORDER_CANCELLED"
  | "REFUND_RECORDED";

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
  fulfillmentStatus: AdminFulfillmentStatus | null;
  version: number;
  dispatchDays: number;
  trackingNumber: string | null;
  carrier: string | null;
  shippedAt: string | null;
  expectedDeliveryDate: string | null;
  refundedCents: number;
  dispatchBy: string | null;
  isLate: boolean;
  refundDue: boolean;
  partiallyRefunded: boolean;
};

export type AdminOrderEmail = {
  id: number;
  type: AdminOrderEmailType;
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
  trackingUrl: string | null;
  shippedAt: string | null;
  expectedDeliveryDate: string | null;
  fulfillmentStatus: AdminFulfillmentStatus | null;
  version: number;
  dispatchDays: number;
  preHoldStatus: AdminFulfillmentStatus | null;
  cancellationReason: string | null;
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
    id: number;
    product: {
      shape: string | null;
      stone: string;
      metal: string;
      purity: string;
      variants: { id: number; ringSize: string; stock: number }[];
    };
    productName: string;
    hsCode: string;
    categorySlug?: string;
    ringSize: string;
    sizeType: "RING" | "CHAIN_LENGTH" | "NONE";
    sizeLabel: string | null;
    sizeText: string | null;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
    selectedOptions: unknown;
    engravingText: string | null;
    engravingPriceCents: number;
  }[];
  refunds: AdminOrderRefund[];
  events: AdminOrderEvent[];
  emails: AdminOrderEmail[];
  photos: OrderPhoto[];
  allowedNextStatuses: AdminOrderStatus[];
  allowedFulfillmentTransitions: AdminFulfillmentStatus[];
  refundedCents: number;
  dispatchBy: string | null;
  isLate: boolean;
  refundDue: boolean;
  partiallyRefunded: boolean;
};

export type AdminOrderDashboard = {
  counts: Record<string, number>;
  toAccept: number;
  inProduction: number;
  readyToShip: number;
  late: number;
  refundDue: number;
};

/** Launch checks - booleans and counts only, never setting values. */
export type AdminAlerts = {
  trackingLinkSecret: { ok: boolean };
  sellerDetails: { complete: boolean };
  storeAlertEmail: { set: boolean };
  paymentProvider: { fake: boolean; name: string };
  demoProducts: { count: number };
  failedEmails: { count: number };
};

export async function adminGetAlerts(): Promise<AdminAlerts> {
  return adminRequest<AdminAlerts>("/api/admin/alerts");
}

export type AdminCustomerSummary = {
  id: string;
  name: string;
  email: string;
  orders: number;
  spentCents: number;
  lastOrderAt: string;
};

export type AdminCustomerDetail = AdminCustomerSummary & {
  city: string | null;
  country: string | null;
  orderItems: Array<{
    orderNumber: string;
    createdAt: string;
    totalCents: number;
    paymentStatus: AdminPaymentStatus;
    fulfillmentStatus: AdminFulfillmentStatus | null;
    city: string | null;
    country: string | null;
  }>;
};

export async function adminListCustomers(): Promise<AdminCustomerSummary[]> {
  const data = await adminRequest<{ customers: AdminCustomerSummary[] }>("/api/admin/customers");
  return data.customers;
}

export async function adminGetCustomer(id: string): Promise<AdminCustomerDetail> {
  const data = await adminRequest<{ customer: AdminCustomerDetail }>(
    `/api/admin/customers/${encodeURIComponent(id)}`
  );
  return data.customer;
}

export type AdminFulfillmentTransitionInput = {
  toStatus: AdminFulfillmentStatus;
  version: number;
  internalNote?: string;
  customerNote?: string;
  notifyCustomer?: boolean;
  confirmOrderNumber?: string;
  carrier?: Carrier;
  trackingNumber?: string;
  trackingUrl?: string;
  shippedDate?: string;
  expectedDeliveryDate?: string;
  reason?: string;
  reasonCategory?: CancellationReasonCategory;
  refund?: {
    amountCents: number;
    providerReference: string;
    note: string;
  };
};

export type AdminRefundInput = {
  version: number;
  confirmOrderNumber: string;
  amountCents: number;
  providerReference: string;
  note: string;
  notifyCustomer?: boolean;
  customerNote?: string;
  internalNote?: string;
};

export type AdminOrderActionResult = {
  idempotent: boolean;
  order: AdminOrderDetail;
};

export async function adminGetOrderDashboard(): Promise<AdminOrderDashboard> {
  return adminRequest<AdminOrderDashboard>("/api/admin/orders/dashboard");
}

export async function adminTransitionOrderFulfillment(
  orderNumber: string,
  input: AdminFulfillmentTransitionInput,
  csrfToken: string
): Promise<AdminOrderActionResult> {
  return adminRequest<AdminOrderActionResult>(
    `/api/admin/orders/${encodeURIComponent(orderNumber)}/fulfillment`,
    { method: "POST", csrfToken, body: input }
  );
}

/** Fills in the size of a ring that was ordered without one. */
export async function adminConfirmRingSize(
  orderNumber: string,
  itemId: number,
  input: { variantId: number; version: number },
  csrfToken: string
): Promise<AdminOrderDetail> {
  const data = await adminRequest<{ order: AdminOrderDetail }>(
    `/api/admin/orders/${encodeURIComponent(orderNumber)}/items/${itemId}/size`,
    { method: "POST", csrfToken, body: input }
  );
  return data.order;
}

export async function adminRecordOrderRefund(
  orderNumber: string,
  input: AdminRefundInput,
  csrfToken: string
): Promise<AdminOrderActionResult> {
  return adminRequest<AdminOrderActionResult>(
    `/api/admin/orders/${encodeURIComponent(orderNumber)}/refunds`,
    { method: "POST", csrfToken, body: input }
  );
}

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

export type AdminCustomPageInput = {
  slug: string;
  title: string;
  description: string | null;
  content: string;
  isPublished: boolean;
  showInFooter: boolean;
};

export type AdminCustomPage = AdminCustomPageInput & { id: number; updatedAt: string };

export async function adminListPages(): Promise<AdminCustomPage[]> {
  return (await adminRequest<{ pages: AdminCustomPage[] }>("/api/admin/pages")).pages;
}

export async function adminGetPage(id: string): Promise<AdminCustomPage> {
  const path = `/api/admin/pages/${encodeURIComponent(id)}`;
  return (await adminRequest<{ page: AdminCustomPage }>(path)).page;
}

export async function adminGetStonePrices(): Promise<StonePrice[]> {
  return (await adminRequest<{ prices: StonePrice[] }>("/api/admin/stones")).prices;
}

export async function adminSaveStonePrices(
  prices: StonePrice[],
  csrfToken: string
): Promise<StonePrice[]> {
  const res = await adminRequest<{ prices: StonePrice[] }>("/api/admin/stones", {
    method: "PUT",
    csrfToken,
    body: { prices },
  });
  return res.prices;
}

/** Creates the page when there is no id yet. */
export async function adminSavePage(
  id: string | null,
  input: AdminCustomPageInput,
  csrfToken: string
): Promise<void> {
  await adminRequest(id ? `/api/admin/pages/${encodeURIComponent(id)}` : "/api/admin/pages", {
    method: id ? "PATCH" : "POST",
    csrfToken,
    body: input,
  });
}

export async function adminDeletePage(id: string, csrfToken: string): Promise<void> {
  await adminRequest(`/api/admin/pages/${encodeURIComponent(id)}`, { method: "DELETE", csrfToken });
}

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

export type AdminOrderListQuery = {
  fulfillmentStatus?: "" | AdminFulfillmentStatus;
  filter?: "" | "LATE" | "REFUND_DUE";
  search?: string;
  page?: number;
  limit?: number;
};

/** Builds the admin order list URL query string. */
export function buildAdminOrderListQuery(query: AdminOrderListQuery): string {
  const q = new URLSearchParams();
  q.set("page", String(query.page ?? 1));
  q.set("limit", String(query.limit ?? 20));
  if (query.fulfillmentStatus) q.set("fulfillmentStatus", query.fulfillmentStatus);
  if (query.filter) q.set("filter", query.filter);
  if (query.search) q.set("search", query.search);
  return q.toString();
}

export type AdminOrderListResponse = {
  items: AdminOrderListItem[];
  total: number;
  page: number;
  totalPages: number;
  counts: Record<string, number>;
  dashboard: AdminOrderDashboard;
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
  link.download = "aaveri-newsletter-subscribers.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

import { API_BASE } from "./apiBase";

export type TrackingOrderItem = {
  productName: string;
  categorySlug: string;
  ringSize: string;
  sizeType: "RING" | "CHAIN_LENGTH" | "NONE";
  sizeLabel: string | null;
  sizeText: string | null;
  selectedOptions?: unknown;
  engravingText?: string | null;
  imageUrl: string | null;
};

export type TrackingTimelineEntry = {
  status: string;
  label: string;
  date: string;
  note: string | null;
};

export type TrackingInfo = {
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  expectedDeliveryDate: string | null;
};

export type TrackingPhoto = {
  /** Works for an hour, for this order only. */
  url: string;
  caption: string | null;
  width: number;
  height: number;
  date: string;
};

export type TrackingOrder = {
  orderNumber: string;
  placedAt: string;
  currentStatus: string;
  currentStatusLabel: string;
  items: TrackingOrderItem[];
  timeline: TrackingTimelineEntry[];
  photos: TrackingPhoto[];
  tracking: TrackingInfo | null;
};

export class TrackingApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "TrackingApiError";
    this.status = status;
  }
}

export const TRACKING_LOOKUP_GENERIC_ERROR =
  "We couldn't find an order with that order number and email address.";

type TrackingResponseBody = {
  order?: TrackingOrder;
  error?: string;
  details?: Array<{ message?: string }>;
};

function messageFromTrackingError(body: TrackingResponseBody | null, status: number): string {
  if (status === 429) {
    return body?.error || "Too many attempts. Please wait a little while and try again.";
  }
  if (status === 400) {
    const detail = Array.isArray(body?.details)
      ? body.details
          .map((d) => d?.message)
          .filter((m): m is string => Boolean(m))
          .join("; ")
      : "";
    return detail || "Check the order number and email address and try again.";
  }
  return body?.error || "We couldn't load tracking information right now. Please try again.";
}

async function readTrackingResponse(res: Response): Promise<TrackingOrder> {
  const data = (await res.json().catch(() => null)) as TrackingResponseBody | null;
  if (!res.ok) {
    throw new TrackingApiError(res.status, messageFromTrackingError(data, res.status));
  }
  if (!data?.order) {
    throw new TrackingApiError(500, "We couldn't load tracking information right now. Please try again.");
  }
  return data.order;
}

/** Looks up a trackable order using its order number and the email on the order. */
export async function lookupTrackingOrder(input: {
  orderNumber: string;
  email: string;
}): Promise<TrackingOrder> {
  const res = await fetch(`${API_BASE}/api/track/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return readTrackingResponse(res);
}

/** Loads tracking information from a signed link token. */
export async function fetchTrackingOrderByToken(token: string): Promise<TrackingOrder> {
  const res = await fetch(`${API_BASE}/api/track/${encodeURIComponent(token)}`);
  return readTrackingResponse(res);
}

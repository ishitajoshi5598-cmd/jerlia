import { createHmac, timingSafeEqual } from "crypto";

export const TRACKING_TOKEN_TTL_DAYS = 180;
export const TRACKING_TOKEN_TTL_SECONDS = TRACKING_TOKEN_TTL_DAYS * 24 * 60 * 60;

type TrackingTokenPayload = {
  orderId: number;
  exp: number;
};

export function getTrackingLinkSecret(): string | null {
  const secret = process.env.TRACKING_LINK_SECRET?.trim() ?? "";
  return secret.length > 0 ? secret : null;
}

function base64UrlEncode(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function createTrackingToken(
  orderId: number,
  now: Date = new Date(),
  ttlSeconds: number = TRACKING_TOKEN_TTL_SECONDS
): string {
  const secret = getTrackingLinkSecret();
  if (!secret) {
    throw new Error("TRACKING_LINK_SECRET is not configured");
  }
  if (!Number.isInteger(orderId) || orderId <= 0) {
    throw new Error("Invalid order id for tracking token");
  }
  const exp = Math.floor(now.getTime() / 1000) + Math.max(1, Math.floor(ttlSeconds));
  const payload: TrackingTokenPayload = { orderId, exp };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  return `${encodedPayload}.${signPayload(encodedPayload, secret)}`;
}

export function verifyTrackingToken(token: string, now: Date = new Date()): { orderId: number } | null {
  const secret = getTrackingLinkSecret();
  if (!secret || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) return null;

  const expectedSignature = signPayload(encodedPayload, secret);
  const providedBuffer = Buffer.from(providedSignature);
  const expectedBuffer = Buffer.from(expectedSignature);
  if (providedBuffer.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(providedBuffer, expectedBuffer)) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const { orderId, exp } = parsed as Partial<TrackingTokenPayload>;
  if (typeof orderId !== "number" || !Number.isInteger(orderId) || orderId <= 0) return null;
  if (typeof exp !== "number" || !Number.isFinite(exp)) return null;
  if (exp <= Math.floor(now.getTime() / 1000)) return null;
  return { orderId };
}

function frontendBaseUrl(): string {
  const raw =
    process.env.FRONTEND_URL?.trim() ||
    process.env.SITE_URL?.trim() ||
    "http://localhost:5173";
  return raw.replace(/\/+$/, "");
}

/** Builds the signed customer tracking path, or null if signing is unavailable. */
export function buildTrackingPath(orderId: number, now: Date = new Date()): string | null {
  try {
    return `/track/${createTrackingToken(orderId, now)}`;
  } catch {
    return null;
  }
}

export function buildTrackingUrl(orderId: number, now: Date = new Date()): string | null {
  const path = buildTrackingPath(orderId, now);
  return path ? `${frontendBaseUrl()}${path}` : null;
}

import { NextFunction, Request, Response } from "express";

export const ORDER_RATE_LIMIT_MAX = 10;
const ORDER_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_TRACKED_CLIENTS = 5000;

type Window = {
  count: number;
  resetAt: number;
};

const windows = new Map<string, Window>();

function keyFor(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

function pruneExpired(now: number) {
  if (windows.size < MAX_TRACKED_CLIENTS) return;
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}

/**
 * Limits order-creation requests per client IP with a fixed 10-minute window.
 * In production Express trusts exactly one proxy hop (Nginx), so req.ip is the
 * visitor address rather than the proxy's internal address.
 */
export function orderRateLimiter(req: Request, res: Response, next: NextFunction) {
  const key = keyFor(req);
  const now = Date.now();
  pruneExpired(now);

  let window = windows.get(key);
  if (!window || window.resetAt <= now) {
    window = { count: 1, resetAt: now + ORDER_RATE_LIMIT_WINDOW_MS };
    windows.set(key, window);
    return next();
  }

  if (window.count >= ORDER_RATE_LIMIT_MAX) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((window.resetAt - now) / 1000))));
    return res.status(429).json({ error: "Too many order attempts. Please try again later." });
  }

  window.count += 1;
  return next();
}

/** Test helper: clears all counters without touching application data. */
export function resetOrderRateLimit() {
  windows.clear();
}

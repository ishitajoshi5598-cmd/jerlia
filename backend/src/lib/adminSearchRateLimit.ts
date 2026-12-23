import { NextFunction, Request, Response } from "express";

export const ADMIN_SEARCH_RATE_LIMIT_MAX = 30;
const WINDOW_MS = 60 * 1000;
const MAX_TRACKED_CLIENTS = 5000;

type Window = { count: number; resetAt: number };
const windows = new Map<string, Window>();

/** Limits admin search requests to 30 per minute per client. */
export function adminSearchRateLimiter(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();

  if (windows.size >= MAX_TRACKED_CLIENTS) {
    for (const [client, window] of windows) {
      if (window.resetAt <= now) windows.delete(client);
    }
  }

  let window = windows.get(key);
  if (!window || window.resetAt <= now) {
    window = { count: 1, resetAt: now + WINDOW_MS };
    windows.set(key, window);
    return next();
  }
  if (window.count >= ADMIN_SEARCH_RATE_LIMIT_MAX) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((window.resetAt - now) / 1000))));
    return res.status(429).json({ error: "Too many searches. Please try again shortly." });
  }
  window.count += 1;
  return next();
}

/** Test helper: clears all counters. */
export function resetAdminSearchRateLimit() {
  windows.clear();
}

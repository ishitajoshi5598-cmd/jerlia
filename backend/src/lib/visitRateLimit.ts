import { NextFunction, Request, Response } from "express";

export const VISIT_RATE_LIMIT_MAX = 60;
const VISIT_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_TRACKED_CLIENTS = 5000;

type Window = { count: number; resetAt: number };
const windows = new Map<string, Window>();

/** Limits visit pings per client IP with a fixed one-minute window. */
export function visitRateLimiter(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();

  if (windows.size >= MAX_TRACKED_CLIENTS) {
    for (const [client, window] of windows) {
      if (window.resetAt <= now) windows.delete(client);
    }
  }

  let window = windows.get(key);
  if (!window || window.resetAt <= now) {
    window = { count: 1, resetAt: now + VISIT_RATE_LIMIT_WINDOW_MS };
    windows.set(key, window);
    return next();
  }
  if (window.count >= VISIT_RATE_LIMIT_MAX) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((window.resetAt - now) / 1000))));
    return res.status(429).json({ error: "Too many requests. Please try again later." });
  }
  window.count += 1;
  return next();
}

/** Test helper: clears all counters. */
export function resetVisitRateLimit() {
  windows.clear();
}

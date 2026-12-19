import type { NextFunction, Request, Response } from "express";
import { getAdmin } from "./adminAuth";

export const ADMIN_ACTION_RATE_LIMIT_MAX = 60;
export const ADMIN_ACTION_RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_TRACKED_ADMINS = 1000;

type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();

/**
 * Limits workflow actions (transitions and refunds) per authenticated admin:
 * 60 actions per rolling fixed 10-minute window. Keyed by admin id, not IP.
 */
export function adminActionRateLimiter(req: Request, res: Response, next: NextFunction) {
  const admin = getAdmin(req);
  if (!admin) {
    return res.status(401).json({ error: "Authentication required" });
  }
  const now = Date.now();
  if (windows.size >= MAX_TRACKED_ADMINS) {
    for (const [key, window] of windows) {
      if (window.resetAt <= now) windows.delete(key);
    }
  }
  const key = String(admin.id);
  let window = windows.get(key);
  if (!window || window.resetAt <= now) {
    window = { count: 1, resetAt: now + ADMIN_ACTION_RATE_WINDOW_MS };
    windows.set(key, window);
    return next();
  }
  if (window.count >= ADMIN_ACTION_RATE_LIMIT_MAX) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((window.resetAt - now) / 1000))));
    return res.status(429).json({ error: "Too many order actions. Please wait and try again." });
  }
  window.count += 1;
  return next();
}

/** Test helper: clears all counters without touching application data. */
export function resetAdminActionRateLimit() {
  windows.clear();
}

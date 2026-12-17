import { NextFunction, Request, Response } from "express";

export const LOGIN_RATE_LIMIT_MAX = 5;
const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

type Attempt = {
  count: number;
  resetAt: number;
};

const attempts = new Map<string, Attempt>();

function keyFor(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

/**
 * Counts failed logins per client IP. A successful login clears the counter.
 * The limiter is intentionally in-memory: this app runs as a single backend.
 */
export function loginRateLimiter(req: Request, res: Response, next: NextFunction) {
  const key = keyFor(req);
  const now = Date.now();
  const attempt = attempts.get(key);

  if (!attempt || attempt.resetAt <= now) {
    attempts.set(key, { count: 0, resetAt: now + LOGIN_RATE_LIMIT_WINDOW_MS });
    return next();
  }

  if (attempt.count >= LOGIN_RATE_LIMIT_MAX) {
    res.setHeader("Retry-After", String(Math.ceil((attempt.resetAt - now) / 1000)));
    return res.status(429).json({ error: "Too many login attempts. Please try again later." });
  }

  return next();
}

export function recordFailedLogin(req: Request) {
  const key = keyFor(req);
  const now = Date.now();
  const attempt = attempts.get(key);

  if (!attempt || attempt.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + LOGIN_RATE_LIMIT_WINDOW_MS });
    return;
  }
  attempt.count += 1;
}

export function clearLoginAttempts(req: Request) {
  attempts.delete(keyFor(req));
}

/** Test helper: clears all counters without touching application data. */
export function resetLoginRateLimit() {
  attempts.clear();
}

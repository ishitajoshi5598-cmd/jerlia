export const TRACKING_IP_LIMIT = 10;
export const TRACKING_ORDER_LIMIT = 5;
export const TRACKING_RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED_KEYS = 5000;

type Window = { count: number; resetAt: number };

const ipWindows = new Map<string, Window>();
const orderWindows = new Map<string, Window>();

function prune(map: Map<string, Window>, now: number) {
  if (map.size < MAX_TRACKED_KEYS) return;
  for (const [key, window] of map) {
    if (window.resetAt <= now) map.delete(key);
  }
}

function consume(
  map: Map<string, Window>,
  key: string,
  limit: number,
  now: number
): { allowed: boolean; retryAfterSeconds: number } {
  prune(map, now);
  let window = map.get(key);
  if (!window || window.resetAt <= now) {
    window = { count: 1, resetAt: now + TRACKING_RATE_WINDOW_MS };
    map.set(key, window);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (window.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((window.resetAt - now) / 1000)),
    };
  }
  window.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Counts a customer order-lookup attempt against both the per-IP limit (10 per
 * 15 minutes) and the per-order-number limit (5 per 15 minutes). If either
 * limit is exhausted the attempt is refused with a generic retry delay.
 */
export function consumeTrackingLookupAttempt(
  ip: string,
  orderNumber: string,
  now: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const ipKey = ip || "unknown";
  const orderKey = orderNumber.trim().toUpperCase();

  // Evaluate current state before consuming anything so a blocked attempt
  // never consumes the other limiter's budget.
  const ipWindow = ipWindows.get(ipKey);
  if (ipWindow && ipWindow.resetAt > now && ipWindow.count >= TRACKING_IP_LIMIT) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((ipWindow.resetAt - now) / 1000)),
    };
  }
  const orderWindow = orderWindows.get(orderKey);
  if (orderWindow && orderWindow.resetAt > now && orderWindow.count >= TRACKING_ORDER_LIMIT) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((orderWindow.resetAt - now) / 1000)),
    };
  }

  consume(ipWindows, ipKey, TRACKING_IP_LIMIT, now);
  consume(orderWindows, orderKey, TRACKING_ORDER_LIMIT, now);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetTrackingRateLimit() {
  ipWindows.clear();
  orderWindows.clear();
}

import { createHmac } from "crypto";

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86400000;

/** IST calendar day as YYYY-MM-DD. */
export function istDayKey(moment: Date = new Date()): string {
  return new Date(moment.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Prisma value for the date-only "day" column. */
export function istDayValue(moment: Date = new Date()): Date {
  return new Date(`${istDayKey(moment)}T00:00:00.000Z`);
}

function secret(): string {
  return (
    process.env.VISIT_HASH_SECRET ??
    process.env.TRACKING_LINK_SECRET ??
    "development-visit-salt"
  );
}

/**
 * Per-day salt. It is derived from a server secret and the date, so it rotates
 * every IST day and yesterday's salt is never kept anywhere.
 */
export function visitSalt(dayKey: string): string {
  return createHmac("sha256", secret()).update(`visit-salt:${dayKey}`).digest("hex");
}

/**
 * Daily-rotating hash of IP + user agent. The inputs are used in memory only;
 * callers never store them.
 */
export function visitorHash(ip: string, userAgent: string, dayKey: string): string {
  return createHmac("sha256", visitSalt(dayKey)).update(`${ip}|${userAgent}`).digest("hex");
}

const BOT_PATTERN =
  /bot|crawl|spider|slurp|headless|puppeteer|playwright|lighthouse|curl|wget|python-requests|axios|node-fetch/i;

/** Crawlers, scripts and monitoring tools are not counted. */
export function isBotUserAgent(userAgent: string): boolean {
  return BOT_PATTERN.test(userAgent);
}

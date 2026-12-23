import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import {
  adminGetAlerts,
  adminGetOrderDashboard,
  adminRequest,
  buildAdminOrderListQuery,
  type AdminAlerts,
  type AdminOrderDashboard,
  type AdminOrderListItem,
  type AdminOrderListResponse,
  type AdminProductListResponse,
} from "../../lib/adminApi";
import { fulfillmentBadgeClass, paymentBadgeClass } from "../../lib/adminUi";
import { formatPriceCents } from "../../lib/format";
import { ResponsiveImage } from "../../components/ResponsiveImage";

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86400000;

const PERIODS = [
  { key: "today", label: "Today", days: 1 },
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
] as const;
type PeriodKey = (typeof PERIODS)[number]["key"];

/** Start of the current IST day for a timestamp. */
function istDayStart(ms: number): number {
  return Math.floor((ms + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}

function greetingLine(): string {
  const hour = new Date(Date.now() + IST_OFFSET_MS).getUTCHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function relativeTime(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

type Kpis = {
  sales: number;
  orders: number;
  aov: number;
  items: number;
  refunds: number;
  series: number[];
};

/** KPIs for a window: only PAID orders, sales net of refunds. */
function computeKpis(orders: AdminOrderListItem[], start: number, end: number): Kpis {
  const paid = orders.filter((order) => {
    if (order.paymentStatus !== "PAID" || !order.paidAt) return false;
    const paidAt = new Date(order.paidAt).getTime();
    return paidAt >= start && paidAt < end;
  });
  const days = Math.max(1, Math.round((end - start) / DAY_MS));
  const series = Array.from({ length: days }, () => 0);
  let sales = 0;
  let refunds = 0;
  let items = 0;
  for (const order of paid) {
    const net = order.totalCents - order.refundedCents;
    sales += net;
    refunds += order.refundedCents;
    items += order.itemCount;
    const day = Math.floor((new Date(order.paidAt as string).getTime() - start) / DAY_MS);
    if (day >= 0 && day < series.length) series[day] += net;
  }
  return {
    sales,
    orders: paid.length,
    aov: paid.length > 0 ? Math.round(sales / paid.length) : 0,
    items,
    refunds,
    series,
  };
}

function delta(current: number, previous: number): { label: string; className: string } {
  if (previous <= 0) return { label: "No earlier data", className: "text-stone" };
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { label: "0%", className: "text-stone" };
  return pct > 0
    ? { label: `+${pct}%`, className: "admin-delta-up" }
    : { label: `${pct}%`, className: "admin-delta-down" };
}

type AlertTone = "danger" | "warn" | "info";

/** Dismissible (per session) launch alert with a Fix link. */
function AlertBanner({
  id,
  tone,
  message,
  fixTo,
  fixLabel = "Fix",
}: {
  id: string;
  tone: AlertTone;
  message: string;
  fixTo: string;
  fixLabel?: string;
}) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem(`admin-alert-${id}`) === "1";
    } catch {
      return false;
    }
  });
  if (dismissed) return null;
  const toneClass =
    tone === "danger"
      ? "border-[rgb(var(--color-admin-danger-fg))]/30 bg-[rgb(var(--color-admin-danger-bg))] text-[rgb(var(--color-admin-danger-fg))]"
      : tone === "warn"
        ? "border-[#F3EBDD] border-l-4 border-l-[#D4BC8D] bg-[#F3EBDD] text-midnight"
        : "border-line bg-mist text-midnight";
  return (
    <div
      className={`flex items-center gap-3 border px-4 py-2 text-sm ${toneClass}`}
      role={tone === "danger" ? "alert" : "status"}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
        {tone === "danger" ? (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5M12 16.5h.01" />
          </>
        ) : tone === "warn" ? (
          <>
            <path d="M12 3 22 21H2L12 3Z" />
            <path d="M12 10v5M12 18h.01" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 10.5V17M12 7h.01" />
          </>
        )}
      </svg>
      <p className="min-w-0 flex-1">{message}</p>
      <Link to={fixTo} className="shrink-0 text-sm font-medium text-blue underline underline-offset-4 hover:text-midnight">
        {fixLabel}
      </Link>
      <button
        type="button"
        onClick={() => {
          try {
            window.sessionStorage.setItem(`admin-alert-${id}`, "1");
          } catch {
            // Storage can be unavailable (private mode); dismissal still applies.
          }
          setDismissed(true);
        }}
        aria-label="Dismiss alert"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-current opacity-70 hover:opacity-100"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

function Sparkline({ points }: { points: number[] }) {
  const width = 92;
  const height = 26;
  const max = Math.max(...points, 1);
  const coords = points.map((value, index) => {
    const x = points.length > 1 ? (index / (points.length - 1)) * width : width;
    const y = height - (value / max) * (height - 4) - 2;
    return { x, y };
  });
  const last = coords[coords.length - 1] ?? { x: 0, y: height };
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="h-auto max-w-full shrink overflow-visible">
      <polyline
        points={coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke="rgb(var(--color-blue))"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={last.x} cy={last.y} r="2.5" fill="rgb(var(--color-serenity))" stroke="rgb(var(--color-blue))" strokeWidth="1" />
    </svg>
  );
}

function SalesChart({ series, periodLabel }: { series: number[]; periodLabel: string }) {
  const width = 600;
  const height = 160;
  const max = Math.max(...series, 1);
  const points = series.map((value, index) => {
    const x = series.length > 1 ? (index / (series.length - 1)) * width : width;
    const y = height - (value / max) * (height - 16) - 8;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const total = series.reduce((sum, value) => sum + value, 0);
  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-40 w-full" role="img" aria-label={`Sales chart for ${periodLabel}`}>
        <line x1="0" y1={height - 1} x2={width} y2={height - 1} stroke="rgb(var(--color-line))" strokeWidth="1" />
        <polyline points={points.join(" ")} fill="none" stroke="rgb(var(--color-blue))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-blue">View data table</summary>
        <table className="mt-2 w-full text-left text-xs text-stone">
          <caption className="sr-only">Daily sales for {periodLabel}</caption>
          <thead>
            <tr>
              <th scope="col" className="py-1 font-semibold text-midnight">Day</th>
              <th scope="col" className="py-1 text-right font-semibold text-midnight">Sales</th>
            </tr>
          </thead>
          <tbody>
            {series.map((value, index) => (
              <tr key={index} className="border-t border-line">
                <td className="py-1">Day {index + 1}</td>
                <td className="py-1 text-right tabular-nums">{formatPriceCents(value)}</td>
              </tr>
            ))}
            <tr className="border-t border-line font-semibold text-midnight">
              <td className="py-1">Total</td>
              <td className="py-1 text-right tabular-nums">{formatPriceCents(total)}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </div>
  );
}

export function AdminDashboardPage() {
  useDocumentTitle("Home | Jerlia Admin", { noindex: true });
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [fulfilment, setFulfilment] = useState<AdminOrderDashboard | null>(null);
  const [alerts, setAlerts] = useState<AdminAlerts | null>(null);
  const [visits, setVisits] = useState<{ uniqueVisits: number; visitorsNow: number; windowFrom: string } | null>(null);
  const [topRings, setTopRings] = useState<
    { productId: number; name: string; units: number; salesCents: number; imageUrl: string | null }[] | null
  >(null);
  const [lowStock, setLowStock] = useState<{ id: number; name: string; lowVariants: number }[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashboard, allOrders] = await Promise.all([
        adminGetOrderDashboard(),
        (async () => {
          const all: AdminOrderListItem[] = [];
          for (let page = 1; page <= 10; page += 1) {
            const res = await adminRequest<AdminOrderListResponse>(
              `/api/admin/orders?${buildAdminOrderListQuery({ page, limit: 50 })}`
            );
            all.push(...res.items);
            if (page >= res.totalPages) break;
          }
          return all;
        })(),
      ]);
      setFulfilment(dashboard);
      setOrders(allOrders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    adminGetAlerts()
      .then(setAlerts)
      .catch(() => {
        // Banners are optional; the dashboard still renders.
      });
  }, []);

  // Store visits for the selected period (anonymous counter).
  useEffect(() => {
    const days = PERIODS.find((item) => item.key === period)?.days ?? 30;
    const end = new Date();
    const start = new Date(istDayStart(end.getTime()) - (days - 1) * DAY_MS);
    adminRequest<{ uniqueVisits: number; visitorsNow: number; windowFrom: string }>(
      `/api/admin/visits?from=${encodeURIComponent(start.toISOString())}&to=${encodeURIComponent(end.toISOString())}`
    )
      .then(setVisits)
      .catch(() => setVisits(null));
  }, [period]);

  // Top rings for the selected period.
  useEffect(() => {
    const days = PERIODS.find((item) => item.key === period)?.days ?? 30;
    const end = new Date();
    const start = new Date(istDayStart(end.getTime()) - (days - 1) * DAY_MS);
    adminRequest<{ items: { productId: number; name: string; units: number; salesCents: number; imageUrl: string | null }[] }>(
      `/api/admin/orders/top-rings?from=${encodeURIComponent(start.toISOString())}&to=${encodeURIComponent(end.toISOString())}`
    )
      .then((res) => setTopRings(res.items))
      .catch(() => setTopRings(null));
  }, [period]);

  // Variants with one item or fewer left.
  useEffect(() => {
    adminRequest<AdminProductListResponse>("/api/admin/products?limit=100")
      .then((res) =>
        setLowStock(
          res.items
            .filter((product) => product.isActive && product.variants.some((variant) => variant.stock <= 1))
            .map((product) => ({
              id: product.id,
              name: product.name,
              lowVariants: product.variants.filter((variant) => variant.stock <= 1).length,
            }))
            .slice(0, 8)
        )
      )
      .catch(() => setLowStock(null));
  }, []);

  const periodConfig = PERIODS.find((item) => item.key === period) ?? PERIODS[2];
  const { current, previous } = useMemo(() => {
    const end = Date.now();
    const start = istDayStart(end) - (periodConfig.days - 1) * DAY_MS;
    const previousEnd = start;
    const previousStart = start - periodConfig.days * DAY_MS;
    return {
      current: computeKpis(orders, start, end + 1),
      previous: computeKpis(orders, previousStart, previousEnd),
    };
  }, [orders, periodConfig.days]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5),
    [orders]
  );

  // Conversion uses the same window as the visit count: visits only exist
  // since the counter was deployed, so older orders are not counted.
  const ordersInVisitWindow = useMemo(() => {
    if (!visits) return 0;
    const from = new Date(visits.windowFrom).getTime();
    return orders.filter(
      (order) =>
        order.paymentStatus === "PAID" && order.paidAt && new Date(order.paidAt).getTime() >= from
    ).length;
  }, [orders, visits]);
  const conversion =
    visits && visits.uniqueVisits >= 50 ? (ordersInVisitWindow / visits.uniqueVisits) * 100 : null;
  const conversionNote = !visits
    ? "Loading"
    : visits.uniqueVisits < 50
      ? "Collecting visit data"
      : conversion !== null && conversion > 100
        ? "Check data"
        : "Paid orders \u00f7 visits";

  const kpiTiles = [
    { label: "Total sales", value: formatPriceCents(current.sales), series: current.series, change: delta(current.sales, previous.sales) },
    { label: "Orders", value: String(current.orders), series: current.series, change: delta(current.orders, previous.orders) },
    { label: "Average order value", value: formatPriceCents(current.aov), series: current.series, change: delta(current.aov, previous.aov) },
    { label: "Items sold", value: String(current.items), series: current.series, change: delta(current.items, previous.items) },
    { label: "Refunds", value: formatPriceCents(current.refunds), series: current.series, change: delta(current.refunds, previous.refunds) },
    { label: "Store visits", value: visits ? String(visits.uniqueVisits) : "\u2014", series: current.series, change: { label: "Unique per day", className: "text-stone" } },
    { label: "Conversion rate", value: conversion === null ? "\u2014" : `${conversion.toFixed(1)}%`, series: current.series, change: { label: conversionNote, className: "text-stone" } },
  ];

  const chips = fulfilment
    ? [
        { label: "Accept orders", count: fulfilment.toAccept, to: "/admin/orders?fulfillmentStatus=PLACED" },
        { label: "Ship orders", count: fulfilment.readyToShip, to: "/admin/orders?fulfillmentStatus=READY_TO_SHIP" },
        { label: "Late", count: fulfilment.late, to: "/admin/orders?filter=LATE" },
        { label: "Refunds due", count: fulfilment.refundDue, to: "/admin/orders?filter=REFUND_DUE" },
      ].filter((chip) => chip.count > 0)
    : [];

  const lowStockCount = lowStock?.reduce((sum, item) => sum + item.lowVariants, 0) ?? 0;
  const allChips = [
    ...chips,
    ...(lowStockCount > 0 ? [{ label: "Low stock", count: lowStockCount, to: "/admin/products" }] : []),
    ...(alerts && alerts.failedEmails.count > 0
      ? [{ label: "Failed emails", count: alerts.failedEmails.count, to: "/admin/orders" }]
      : []),
  ];

  return (
    <div>
      {alerts ? (
        <div className="mb-6 space-y-2">
          {!alerts.trackingLinkSecret.ok ? (
            <AlertBanner id="tracking" tone="danger" message="Tracking link secret is missing or shorter than 32 characters." fixTo="/admin/settings" />
          ) : null}
          {!alerts.sellerDetails.complete ? (
            <AlertBanner id="seller" tone="warn" message="Seller / invoice details are incomplete." fixTo="/admin/settings" />
          ) : null}
          {!alerts.storeAlertEmail.set ? (
            <AlertBanner id="alert-email" tone="warn" message="Store alert email is not set." fixTo="/admin/settings" />
          ) : null}
          {alerts.paymentProvider.fake ? (
            <AlertBanner id="payments" tone="info" message="Test payments: the fake payment provider is in use, so no real money can be charged." fixTo="/admin/settings" fixLabel="View" />
          ) : null}
          {alerts.demoProducts.count > 0 ? (
            <AlertBanner id="demo" tone="warn" message={`${alerts.demoProducts.count} active products still start with "DEMO".`} fixTo="/admin/products" />
          ) : null}
          {alerts.failedEmails.count > 0 ? (
            <AlertBanner id="emails" tone="danger" message={`${alerts.failedEmails.count} emails failed and may need a retry.`} fixTo="/admin/orders" />
          ) : null}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-[14px] border border-line bg-paper p-1">
          {PERIODS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setPeriod(item.key)}
              aria-pressed={period === item.key}
              className={`min-h-[44px] px-3 text-sm transition-colors ${
                period === item.key ? "bg-blue text-paper" : "text-stone hover:text-midnight"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.06em] text-stone">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${visits ? "bg-emerald-600" : "bg-stone"}`} />
            Visitors now <span className="text-midnight">{visits?.visitorsNow ?? 0}</span>
          </span>
          <span>
            {periodConfig.label} &middot; Online store
          </span>
        </p>
      </div>

      <div className="mt-8 text-center">
        <h1 className="font-display text-4xl leading-tight text-midnight md:text-5xl">
          {greetingLine()}
        </h1>
        <p className="mt-1 font-accent text-2xl text-blue md:text-3xl">
          Here&apos;s what needs your attention.
        </p>
      </div>

      {allChips.length > 0 ? (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {allChips.map((chip) => (
            <Link
              key={chip.label}
              to={chip.to}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-paper px-4 text-sm text-midnight transition-colors hover:bg-blue hover:text-paper"
            >
              {chip.label}
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue px-1 text-[10px] font-semibold text-paper">
                {chip.count}
              </span>
            </Link>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="mx-auto mt-8 max-w-xl rounded-[14px] border border-line bg-paper p-6 text-center">
          <p className="text-sm text-midnight">{error}</p>
          <button type="button" onClick={() => void load()} className="admin-btn-secondary mt-3">
            Try again
          </button>
        </div>
      ) : null}

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {kpiTiles.map((tile) => (
          <article key={tile.label} className="min-w-0 rounded-[14px] border border-line bg-paper p-4">
            <p className="text-[10px] uppercase tracking-[0.06em] text-blue">{tile.label}</p>
            <p className="mt-2 font-display text-2xl leading-none text-midnight tabular-nums">
              {loading && orders.length === 0 ? "\u2026" : tile.value}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-1">
              <Sparkline points={tile.series} />
              <span className={`shrink-0 text-[11px] ${tile.change.className}`}>{tile.change.label}</span>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-[14px] border border-line bg-paper p-5" aria-labelledby="recent-orders-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-orders-heading" className="text-[11px] font-semibold uppercase tracking-[0.06em] text-blue">
              Recent orders
            </h2>
            <Link to="/admin/orders" className="text-xs text-blue underline underline-offset-4 hover:text-midnight">
              View all
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="mt-4 text-sm text-stone">{loading ? "Loading orders..." : "No orders yet."}</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {recentOrders.map((order) => (
                <li key={order.orderNumber}>
                  <Link to={`/admin/orders/${order.orderNumber}`} className="flex min-h-[44px] flex-wrap items-center gap-x-3 gap-y-1 py-3 transition-colors hover:text-blue">
                    <span className="font-display text-base text-midnight">{order.orderNumber}</span>
                    <span className="text-sm text-stone">
                      {order.customerName.split(" ")[0]} {order.customerName.split(" ").slice(-1)[0]?.[0] ?? ""}.
                    </span>
                    <span className="ml-auto text-sm tabular-nums text-midnight">{formatPriceCents(order.totalCents)}</span>
                    <span className={`admin-badge ${paymentBadgeClass(order.paymentStatus)}`}>{order.paymentStatus ?? "Legacy"}</span>
                    <span className={`admin-badge ${fulfillmentBadgeClass(order.fulfillmentStatus)}`}>
                      {order.fulfillmentStatus ?? "Placed"}
                    </span>
                    <span className="w-full text-[11px] text-stone sm:w-auto">{relativeTime(order.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[14px] border border-line bg-paper p-5" aria-labelledby="sales-heading">
          <h2 id="sales-heading" className="text-[11px] font-semibold uppercase tracking-[0.06em] text-blue">
            Sales over time
          </h2>
          <p className="mt-1 text-sm text-stone">{periodConfig.label} &middot; paid orders only</p>
          <div className="mt-4">
            <SalesChart series={current.series} periodLabel={periodConfig.label} />
          </div>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="min-w-0 overflow-hidden rounded-[14px] border border-line bg-paper p-5" aria-labelledby="top-rings-heading">
          <h2 id="top-rings-heading" className="text-[11px] font-semibold uppercase tracking-[0.06em] text-blue">
            Top rings
          </h2>
          {topRings && topRings.length > 0 ? (
            <ol className="mt-3 divide-y divide-line">
              {topRings.map((ring) => (
                <li key={ring.productId} className="flex min-w-0 items-center gap-3 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line bg-mist">
                    {ring.imageUrl ? (
                      <ResponsiveImage src={ring.imageUrl} alt="" width={40} height={40} sizes="40px" className="h-full w-full object-cover" />
                    ) : null}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-midnight">{ring.name}</span>
                  <span className="shrink-0 whitespace-nowrap text-xs text-stone">{ring.units} sold</span>
                  <span className="shrink-0 whitespace-nowrap text-sm tabular-nums text-midnight">{formatPriceCents(ring.salesCents)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-stone">{topRings ? "No sales in this period." : "Loading..."}</p>
          )}
        </section>

        <section className="min-w-0 overflow-hidden rounded-[14px] border border-line bg-paper p-5" aria-labelledby="low-stock-heading">
          <h2 id="low-stock-heading" className="text-[11px] font-semibold uppercase tracking-[0.06em] text-blue">
            Low stock
          </h2>
          {lowStock && lowStock.length > 0 ? (
            <ul className="mt-3 divide-y divide-line">
              {lowStock.map((product) => (
                <li key={product.id} className="flex min-w-0 items-center gap-3 py-3">
                  <span className="min-w-0 flex-1 truncate text-sm text-midnight">{product.name}</span>
                  <span className="shrink-0 whitespace-nowrap text-xs text-[rgb(var(--color-admin-danger-fg))]">
                    {product.lowVariants} {product.lowVariants === 1 ? "size" : "sizes"} low
                  </span>
                  <Link
                    to={`/admin/products/${product.id}/edit`}
                    className="text-xs text-blue underline underline-offset-4 hover:text-midnight"
                  >
                    Edit
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-stone">{lowStock ? "Nothing running low." : "Loading..."}</p>
          )}
        </section>
      </div>

      <p className="mt-6 text-xs text-stone">
        Sales, refunds and orders use paid orders only; visits are anonymous and counted without cookies.
      </p>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import {
  adminRequest,
  buildAdminOrderListQuery,
  type AdminFulfillmentStatus,
  type AdminOrderListResponse,
} from "../../lib/adminApi";
import {
  FULFILLMENT_STATUSES,
  fulfillmentStatusLabel,
  isFulfillmentStatus,
} from "../../lib/fulfillment";
import { formatPriceCents } from "../../lib/format";
import {
  LATE_BADGE_CLASS,
  PARTIALLY_REFUNDED_BADGE_CLASS,
  REFUND_DUE_BADGE_CLASS,
  fulfillmentBadgeClass,
  paymentBadgeClass,
} from "../../lib/adminUi";
import { paymentStatusLabel } from "../../lib/payment";

type OrderFilter =
  | { kind: "all" }
  | { kind: "status"; status: AdminFulfillmentStatus }
  | { kind: "late" }
  | { kind: "refundDue" };

type FilterChip = {
  key: string;
  label: string;
  filter: OrderFilter;
};

const FILTER_CHIPS: FilterChip[] = [
  { key: "all", label: "All", filter: { kind: "all" } },
  ...FULFILLMENT_STATUSES.map((status) => ({
    key: status,
    label: fulfillmentStatusLabel(status),
    filter: { kind: "status", status } as OrderFilter,
  })),
  { key: "late", label: "Late", filter: { kind: "late" } },
  { key: "refund-due", label: "Refund due", filter: { kind: "refundDue" } },
];

function filterKey(filter: OrderFilter): string {
  switch (filter.kind) {
    case "all":
      return "all";
    case "status":
      return filter.status;
    case "late":
      return "late";
    case "refundDue":
      return "refund-due";
  }
}

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86400000;

/** Start of the current IST day for a timestamp. */
function istDayStart(ms: number): number {
  return Math.floor((ms + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
}

function formatOrderDate(iso: string): string {
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(iso))
    .toLowerCase();
  return `${day} at ${time}`;
}

function formatDispatchDate(iso: string | null): string {
  return iso ? formatOrderDate(iso) : "—";
}

function filterLabel(filter: OrderFilter): string {
  switch (filter.kind) {
    case "all":
      return "all orders";
    case "status":
      return `${fulfillmentStatusLabel(filter.status).toLowerCase()} orders`;
    case "late":
      return "late orders";
    case "refundDue":
      return "orders with a refund due";
  }
}

/** CSV-safe cell: quotes escaped, formula prefixes neutralised. */
function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  const guarded = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export function AdminOrdersPage() {
  useDocumentTitle("Orders | Jerlia Admin", { noindex: true });
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<OrderFilter>(() => {
    const queryFilter = searchParams.get("filter");
    if (queryFilter === "LATE") return { kind: "late" };
    if (queryFilter === "REFUND_DUE") return { kind: "refundDue" };
    const status = searchParams.get("fulfillmentStatus");
    if (isFulfillmentStatus(status)) return { kind: "status", status };
    return { kind: "all" };
  });
  const [searchInput, setSearchInput] = useState(() => searchParams.get("search") ?? "");
  const [search, setSearch] = useState(() => (searchParams.get("search") ?? "").trim());
  const [page, setPage] = useState(() => {
    const raw = Number(searchParams.get("page") ?? "1");
    return Number.isInteger(raw) && raw >= 1 ? raw : 1;
  });
  const [data, setData] = useState<AdminOrderListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [todaySummary, setTodaySummary] = useState<{
    orders: number;
    items: number;
    refunds: number;
    shipped: number;
    delivered: number;
  } | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const query = buildAdminOrderListQuery({
        page,
        limit: 50,
        search,
        fulfillmentStatus: filter.kind === "status" ? filter.status : "",
        filter: filter.kind === "late" ? "LATE" : filter.kind === "refundDue" ? "REFUND_DUE" : "",
      });
      const res = await adminRequest<AdminOrderListResponse>(`/api/admin/orders?${query}`);
      if (requestId !== requestIdRef.current) return;
      setData(res);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : "Unable to load orders.");
      setData(null);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [page, search, filter]);

  useEffect(() => {
    void load();
  }, [load]);

  // Today (IST) summary strip.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all: AdminOrderListResponse["items"] = [];
        let currentPage = 1;
        let pages = 1;
        do {
          const res = await adminRequest<AdminOrderListResponse>(
            `/api/admin/orders?${buildAdminOrderListQuery({ page: currentPage, limit: 50 })}`
          );
          all.push(...res.items);
          pages = Math.min(res.totalPages, 10);
          currentPage += 1;
        } while (currentPage <= pages);
        const start = istDayStart(Date.now());
        const today = all.filter((order) => new Date(order.createdAt).getTime() >= start);
        if (!cancelled) {
          setTodaySummary({
            orders: today.length,
            items: today.reduce((sum, order) => sum + order.itemCount, 0),
            refunds: today.reduce((sum, order) => sum + order.refundedCents, 0),
            shipped: today.filter(
              (order) => order.shippedAt && new Date(order.shippedAt).getTime() >= start
            ).length,
            delivered: today.filter((order) => order.fulfillmentStatus === "DELIVERED").length,
          });
        }
      } catch {
        // The strip is optional.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the list state in the URL so Back and browser history restore it.
  useEffect(() => {
    const next = new URLSearchParams();
    if (filter.kind === "status") next.set("fulfillmentStatus", filter.status);
    if (filter.kind === "late") next.set("filter", "LATE");
    if (filter.kind === "refundDue") next.set("filter", "REFUND_DUE");
    if (search) next.set("search", search);
    if (page > 1) next.set("page", String(page));
    setSearchParams(next, { replace: true });
  }, [filter, search, page, setSearchParams]);

  function applySearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function clearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
  }

  /** Export every order in the current filter (no addresses, CSV-safe). */
  async function exportCsv() {
    try {
      const rows: AdminOrderListResponse["items"] = [];
      let currentPage = 1;
      let pages = 1;
      do {
        const query = buildAdminOrderListQuery({
          page: currentPage,
          limit: 50,
          search,
          fulfillmentStatus: filter.kind === "status" ? filter.status : "",
          filter: filter.kind === "late" ? "LATE" : filter.kind === "refundDue" ? "REFUND_DUE" : "",
        });
        const res = await adminRequest<AdminOrderListResponse>(`/api/admin/orders?${query}`);
        rows.push(...res.items);
        pages = Math.min(res.totalPages, 20);
        currentPage += 1;
      } while (currentPage <= pages);

      const header = ["Order", "Date (IST)", "Customer", "Fulfil by", "Total USD", "Payment", "Fulfilment", "Items", "Delivery status", "Delivery method"];
      const lines = [header.map(csvCell).join(",")];
      for (const order of rows) {
        lines.push(
          [
            order.orderNumber,
            formatOrderDate(order.createdAt),
            order.customerName,
            order.dispatchBy ? formatOrderDate(order.dispatchBy) : "",
            (order.totalCents / 100).toFixed(2),
            order.paymentStatus ?? "",
            order.fulfillmentStatus ?? "",
            order.itemCount,
            order.shippedAt ? "Shipped" : order.fulfillmentStatus === "DELIVERED" ? "Delivered" : "Not shipped",
            "International",
          ]
            .map(csvCell)
            .join(",")
        );
      }
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to export orders.");
    }
  }

  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const items = data?.items ?? [];
  const counts = data?.counts ?? {};
  const dashboard = data?.dashboard;

  function chipCount(chip: FilterChip): number | null {
    if (chip.filter.kind === "all") return null;
    if (chip.filter.kind === "status") return counts[chip.filter.status] ?? 0;
    if (chip.filter.kind === "late") return dashboard?.late ?? 0;
    return dashboard?.refundDue ?? 0;
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-caps">Sales</p>
          <h1 className="mt-2 font-serif text-4xl text-ink-900">Orders</h1>
        </div>
        <Link
          to="/admin"
          className="text-sm text-ink-700 underline decoration-brass underline-offset-4 hover:text-olive"
        >
          Fulfilment dashboard
        </Link>
        <button type="button" onClick={() => void exportCsv()} className="admin-btn-secondary">
          Export
        </button>
      </div>

      {todaySummary ? (
        <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            ["Orders", String(todaySummary.orders)],
            ["Items ordered", String(todaySummary.items)],
            ["Refunds", formatPriceCents(todaySummary.refunds)],
            ["Orders shipped", String(todaySummary.shipped)],
            ["Orders delivered", String(todaySummary.delivered)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-[14px] border border-hairline bg-linen px-4 py-3">
              <dt className="text-[10px] uppercase tracking-[0.16em] text-brass">{label} · today</dt>
              <dd className="mt-1 font-display text-xl text-olive tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div
        className="no-scrollbar -mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-2"
        role="group"
        aria-label="Filter orders by fulfilment status"
      >
        {FILTER_CHIPS.map((chip) => {
          const active = filterKey(filter) === chip.key;
          const count = chipCount(chip);
          const isAlertChip = chip.filter.kind === "late" || chip.filter.kind === "refundDue";
          return (
            <button
              key={chip.key}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(chip.filter);
                setPage(1);
              }}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap border px-3.5 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                active
                  ? "border-olive bg-olive text-linen"
                  : isAlertChip
                    ? "border-hairline bg-linen text-brass hover:border-brass hover:text-olive"
                    : "border-hairline bg-linen text-stone hover:border-brass hover:text-olive"
              }`}
            >
              <span>{chip.label}</span>
              {count !== null && (
                <span
                  className={`tabular-nums ${active ? "text-lime" : "text-brass"}`}
                  aria-label={`${count} ${count === 1 ? "order" : "orders"}`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={applySearch}
        className="mt-4 flex w-full max-w-2xl flex-col gap-3 sm:flex-row"
        role="search"
      >
        <label htmlFor="admin-order-search" className="sr-only">
          Search orders by order number or customer email
        </label>
        <input
          id="admin-order-search"
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Order number or customer email..."
          className="min-h-[44px] w-full border border-hairline bg-linen px-4 py-3 text-sm text-olive placeholder:text-stone focus-visible:border-brass"
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap border border-olive px-5 text-sm text-olive transition-colors hover:bg-parchment"
        >
          Search
        </button>
        {(search || searchInput) && (
          <button
            type="button"
            onClick={clearSearch}
            className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap px-2 text-sm text-brass underline decoration-brass/60 underline-offset-4 hover:text-olive"
          >
            Clear
          </button>
        )}
      </form>

      {loading && !data && <p className="mt-8 text-sm text-stone">Loading orders...</p>}

      {error && (
        <div className="mt-8 max-w-2xl border border-hairline bg-linen p-6">
          <p className="text-sm text-ink-900">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 text-sm text-brass underline underline-offset-4 hover:text-olive"
          >
            Try again
          </button>
        </div>
      )}

      {!error && (data || !loading) && (
        <>
          <p className="mt-6 text-sm text-stone" aria-live="polite">
            {loading ? "Updating orders…" : (
              <>
                Showing <span className="text-olive">{total}</span>{" "}
                {total === 1 ? "order" : "orders"} · {filterLabel(filter)}
                {search ? ` · matching “${search}”` : ""}
              </>
            )}
          </p>

          {!loading && items.length === 0 ? (
            <div className="mt-4 border border-hairline bg-linen px-6 py-10 text-center">
              <p className="font-serif text-2xl text-ink-900">No orders found</p>
              <p className="mt-2 text-sm text-stone">
                Try a different status filter or search by order number or customer email.
              </p>
            </div>
          ) : items.length > 0 ? (
            <>
              <ul className="mt-4 space-y-4 lg:hidden" aria-busy={loading}>
                  {items.map((order) => (
                    <li key={order.orderNumber} className="border border-hairline bg-linen p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                            className="font-medium text-olive underline decoration-brass/50 underline-offset-4 break-all hover:text-brass"
                          >
                            {order.orderNumber}
                          </Link>
                          <p className="mt-1 text-xs text-stone">
                            Placed {formatOrderDate(order.createdAt)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <span
                            className={`inline-block px-2 py-1 text-xs ${fulfillmentBadgeClass(order.fulfillmentStatus)}`}
                          >
                            {fulfillmentStatusLabel(order.fulfillmentStatus)}
                          </span>
                          {order.isLate && (
                            <span
                              className={`inline-block px-2 py-1 text-[11px] font-semibold uppercase tracking-wide ${LATE_BADGE_CLASS}`}
                            >
                              Late
                            </span>
                          )}
                          {order.refundDue && (
                            <span
                              className={`inline-block px-2 py-1 text-[11px] font-semibold ${REFUND_DUE_BADGE_CLASS}`}
                            >
                              Refund due
                            </span>
                          )}
                          {order.partiallyRefunded && (
                            <span
                              className={`inline-block px-2 py-1 text-[11px] font-semibold ${PARTIALLY_REFUNDED_BADGE_CLASS}`}
                            >
                              Partially refunded
                            </span>
                          )}
                        </div>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                        <div className="min-w-0">
                          <dt className="text-xs text-stone">Customer</dt>
                          <dd className="mt-0.5 break-words text-ink-900">{order.customerName}</dd>
                          <dd className="break-all text-xs text-stone">{order.email}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-stone">Dispatch by</dt>
                          <dd className="mt-0.5 text-ink-900">
                            {formatDispatchDate(order.dispatchBy)}
                          </dd>
                          <dt className="mt-2 text-xs text-stone">Total</dt>
                          <dd className="mt-0.5 text-ink-900">{formatPriceCents(order.totalCents)}</dd>
                        </div>
                      </dl>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-xs ${paymentBadgeClass(order.paymentStatus)}`}
                        >
                          {paymentStatusLabel(order.paymentStatus)}
                        </span>
                        <Link
                          to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                          className="text-sm text-brass underline underline-offset-4 hover:text-olive"
                        >
                          View order
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 hidden max-h-[70vh] overflow-auto border border-hairline bg-linen lg:block">
                  <table className="w-full min-w-[960px] border-collapse text-sm">
                    <caption className="sr-only">Admin order list</caption>
                    <thead className="sticky top-0 z-10 bg-parchment">
                      <tr className="border-b border-hairline text-left text-[11px] uppercase tracking-[0.14em] text-stone">
                        <th scope="col" className="px-4 py-3 font-semibold">Order</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Customer</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Fulfil by</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Total</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Payment</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Fulfilment</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Items</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Delivery status</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Delivery method</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {items.map((order) => (
                        <tr
                          key={order.orderNumber}
                          tabIndex={0}
                          aria-label={`Open order ${order.orderNumber}`}
                          onClick={() => navigate(`/admin/orders/${encodeURIComponent(order.orderNumber)}`)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              navigate(`/admin/orders/${encodeURIComponent(order.orderNumber)}`);
                            }
                          }}
                          className="cursor-pointer align-top transition-colors hover:bg-champagne/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass"
                        >
                          <td className="px-4 py-4 font-medium text-ink-900 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <Link
                                to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                                className="underline decoration-brass/50 underline-offset-4 hover:text-brass"
                              >
                                {order.orderNumber}
                              </Link>
                              {order.isLate ? (
                                <span
                                  title="Late: past the fulfilment deadline"
                                  aria-label="Late order"
                                  className="inline-flex text-[rgb(var(--color-admin-danger-fg))]"
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M12 3 22 21H2L12 3Z" />
                                    <path d="M12 10v5M12 18h.01" />
                                  </svg>
                                </span>
                              ) : null}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-ink-700 whitespace-nowrap">
                            {formatOrderDate(order.createdAt)}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap">
                            <span className="text-ink-700">{formatDispatchDate(order.dispatchBy)}</span>
                            {order.isLate && (
                              <span
                                className={`ml-2 inline-block px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${LATE_BADGE_CLASS}`}
                              >
                                Late
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <p className="text-ink-900">{order.customerName}</p>
                            <p className="mt-1 text-xs text-stone break-all">{order.email}</p>
                          </td>
                          <td className="px-4 py-4 text-ink-700">{order.itemCount} {order.itemCount === 1 ? "item" : "items"}</td>
                          <td className="px-4 py-4 whitespace-nowrap">
                            <p className="text-ink-900">{formatPriceCents(order.totalCents)}</p>
                          </td>
                          <td className="px-4 py-4">
                            <span className={paymentBadgeClass(order.paymentStatus)}>
                              {paymentStatusLabel(order.paymentStatus)}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-block px-2 py-1 text-xs ${fulfillmentBadgeClass(order.fulfillmentStatus)}`}
                              >
                                {fulfillmentStatusLabel(order.fulfillmentStatus)}
                              </span>
                              {order.refundDue && (
                                <span
                                  className={`inline-block px-2 py-1 text-[11px] font-semibold ${REFUND_DUE_BADGE_CLASS}`}
                                >
                                  Refund due
                                </span>
                              )}
                              {order.partiallyRefunded && (
                                <span
                                  className={`inline-block px-2 py-1 text-[11px] font-semibold ${PARTIALLY_REFUNDED_BADGE_CLASS}`}
                                >
                                  Partially refunded
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-ink-700 whitespace-nowrap">
                            {order.shippedAt ? (order.fulfillmentStatus === "DELIVERED" ? "Delivered" : "Shipped") : "Not shipped"}
                          </td>
                          <td className="px-4 py-4 text-ink-700 whitespace-nowrap">International</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
            </>
          ) : null}

          {totalPages > 1 && !loading && (
            <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="min-h-[44px] border border-hairline bg-linen px-4 text-sm text-ink-900 hover:bg-parchment disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <p className="px-2 text-sm text-stone">
                Page <span className="text-olive">{page}</span> of{" "}
                <span className="text-olive">{totalPages}</span>
              </p>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="min-h-[44px] border border-hairline bg-linen px-4 text-sm text-ink-900 hover:bg-parchment disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

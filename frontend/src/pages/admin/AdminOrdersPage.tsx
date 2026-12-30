import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import {
  adminRequest,
  buildAdminOrderListQuery,
  type AdminFulfillmentStatus,
  type AdminOrderListItem,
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
import {
  ALL_ORDER_COLUMNS,
  ORDER_COLUMNS,
  readStoredOrderColumns,
  storeOrderColumns,
  type OrderColumnKey,
} from "../../lib/adminOrderColumns";
import type { QuickOrderAction } from "../../lib/orderQuickActions";
import { OrderActionDialog, OrderQuickActions } from "./OrderQuickActions";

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

/**
 * One renderer per column key. Headings, cells and the column toggle all come
 * from ORDER_COLUMNS, so they can never drift out of order.
 */
const ORDER_CELLS: Record<OrderColumnKey, (order: AdminOrderListItem) => React.ReactNode> = {
  order: (order) => (
    <span className="inline-flex items-center gap-1.5">
      <Link
        to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
        className="underline decoration-blue/50 underline-offset-4 hover:text-blue"
        onClick={(event) => event.stopPropagation()}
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
  ),
  date: (order) => <span className="whitespace-nowrap">{formatOrderDate(order.createdAt)}</span>,
  customer: (order) => (
    <>
      <p className="text-midnight">{order.customerName}</p>
      <p className="mt-1 break-all text-xs text-stone">{order.email}</p>
    </>
  ),
  fulfilBy: (order) => (
    <>
      <span className="whitespace-nowrap">{formatDispatchDate(order.dispatchBy)}</span>
      {order.isLate ? (
        <span className={`ml-2 inline-block px-2 py-0.5 text-xs font-medium ${LATE_BADGE_CLASS}`}>
          Late
        </span>
      ) : null}
    </>
  ),
  items: (order) => `${order.itemCount} ${order.itemCount === 1 ? "item" : "items"}`,
  total: (order) => <span className="whitespace-nowrap tabular-nums">{formatPriceCents(order.totalCents)}</span>,
  payment: (order) => (
    <span className={paymentBadgeClass(order.paymentStatus)}>{paymentStatusLabel(order.paymentStatus)}</span>
  ),
  fulfilment: (order) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={fulfillmentBadgeClass(order.fulfillmentStatus)}>
        {fulfillmentStatusLabel(order.fulfillmentStatus)}
      </span>
      {order.refundDue ? <span className={REFUND_DUE_BADGE_CLASS}>Refund due</span> : null}
      {order.partiallyRefunded ? <span className={PARTIALLY_REFUNDED_BADGE_CLASS}>Partially refunded</span> : null}
    </div>
  ),
  deliveryStatus: (order) => (
    <span className="whitespace-nowrap">
      {order.shippedAt ? (order.fulfillmentStatus === "DELIVERED" ? "Delivered" : "Shipped") : "Not shipped"}
    </span>
  ),
  deliveryMethod: () => <span className="whitespace-nowrap">International</span>,
};

export function AdminOrdersPage() {
  useDocumentTitle("Orders | Aaveri Admin", { noindex: true });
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
  const [columns, setColumns] = useState<OrderColumnKey[]>(readStoredOrderColumns);
  const [columnsOpen, setColumnsOpen] = useState(false);
  useEffect(() => {
    storeOrderColumns(columns);
  }, [columns]);
  const visibleColumns = ORDER_COLUMNS.filter(
    (column) => column.key === "order" || columns.includes(column.key)
  );
  const requestIdRef = useRef(0);
  const [pending, setPending] = useState<{ order: AdminOrderListItem; action: QuickOrderAction } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function chooseAction(order: AdminOrderListItem, action: QuickOrderAction) {
    setNotice(null);
    setPending({ order, action });
  }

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
          <h1 className="font-serif text-4xl text-midnight">Orders</h1>
        </div>
        <Link
          to="/admin"
          className="text-sm text-midnight underline decoration-blue underline-offset-4 hover:text-midnight"
        >
          Fulfilment dashboard
        </Link>
        <button type="button" onClick={() => void exportCsv()} className="admin-btn-secondary">
          Export
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={() => setColumnsOpen((open) => !open)}
            aria-expanded={columnsOpen}
            className="admin-btn-secondary"
          >
            Columns
          </button>
          {columnsOpen ? (
            <div className="absolute right-0 z-20 mt-1 w-56 border border-line bg-paper p-2 shadow-float">
              {ORDER_COLUMNS.map((column) => (
                <label key={column.key} className="flex min-h-[40px] cursor-pointer items-center gap-2 px-1 text-sm text-midnight">
                  <input
                    type="checkbox"
                    checked={column.key === "order" || columns.includes(column.key)}
                    disabled={column.key === "order"}
                    onChange={() =>
                      setColumns((current) =>
                        current.includes(column.key)
                          ? current.filter((key) => key !== column.key)
                          : ALL_ORDER_COLUMNS.filter((key) => key === column.key || current.includes(key))
                      )
                    }
                  />
                  {column.heading}
                </label>
              ))}
            </div>
          ) : null}
        </div>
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
            <div key={label} className="rounded-[14px] border border-line bg-paper px-4 py-3">
              <dt className="text-xs text-blue">{label} today</dt>
              <dd className="mt-1 font-display text-xl text-midnight tabular-nums">{value}</dd>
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
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap border px-3.5 text-sm font-medium transition-colors ${
                active
                  ? "border-midnight bg-midnight text-paper"
                  : isAlertChip
                    ? "border-line bg-paper text-blue hover:border-blue hover:text-midnight"
                    : "border-line bg-paper text-stone hover:border-blue hover:text-midnight"
              }`}
            >
              <span>{chip.label}</span>
              {count !== null && (
                <span
                  className={`tabular-nums ${active ? "text-aqua" : "text-blue"}`}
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
          placeholder="Order number or customer email…"
          className="min-h-[44px] w-full border border-line bg-paper px-4 py-3 text-sm text-midnight placeholder:text-stone focus-visible:border-blue"
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap border border-midnight px-5 text-sm text-midnight transition-colors hover:bg-mist"
        >
          Search
        </button>
        {(search || searchInput) && (
          <button
            type="button"
            onClick={clearSearch}
            className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap px-2 text-sm text-blue underline decoration-blue/60 underline-offset-4 hover:text-midnight"
          >
            Clear
          </button>
        )}
      </form>

      {notice ? (
        <p role="status" className="mt-4 border border-line bg-mist px-4 py-3 text-sm text-midnight">
          {notice}
        </p>
      ) : null}

      {pending ? (
        <OrderActionDialog
          order={pending.order}
          action={pending.action}
          onClose={() => {
            setPending(null);
            void load();
          }}
          onDone={(message) => {
            setPending(null);
            setNotice(message);
            void load();
          }}
        />
      ) : null}

      {loading && !data && <p className="mt-8 text-sm text-stone">Loading orders…</p>}

      {error && (
        <div className="mt-8 max-w-2xl border border-line bg-paper p-6">
          <p className="text-sm text-midnight">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 text-sm text-blue underline underline-offset-4 hover:text-midnight"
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
                Showing <span className="text-midnight">{total}</span>{" "}
                {total === 1 ? "order" : "orders"} in {filterLabel(filter)}
                {search ? ` matching “${search}”` : ""}
              </>
            )}
          </p>

          {!loading && items.length === 0 ? (
            <div className="mt-4 border border-line bg-paper px-6 py-10 text-center">
              <p className="font-serif text-2xl text-midnight">No orders found</p>
              <p className="mt-2 text-sm text-stone">
                Try a different status filter or search by order number or customer email.
              </p>
            </div>
          ) : items.length > 0 ? (
            <>
              <ul className="mt-4 space-y-4 lg:hidden" aria-busy={loading}>
                  {items.map((order) => (
                    <li key={order.orderNumber} className="border border-line bg-paper p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                            className="font-medium text-midnight underline decoration-blue/50 underline-offset-4 break-all hover:text-blue"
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
                              className={`inline-block px-2 py-1 text-xs font-medium ${LATE_BADGE_CLASS}`}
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
                          <dd className="mt-0.5 break-words text-midnight">{order.customerName}</dd>
                          <dd className="break-all text-xs text-stone">{order.email}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-stone">Dispatch by</dt>
                          <dd className="mt-0.5 text-midnight">
                            {formatDispatchDate(order.dispatchBy)}
                          </dd>
                          <dt className="mt-2 text-xs text-stone">Total</dt>
                          <dd className="mt-0.5 text-midnight tabular-nums">{formatPriceCents(order.totalCents)}</dd>
                        </div>
                      </dl>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-xs ${paymentBadgeClass(order.paymentStatus)}`}
                        >
                          {paymentStatusLabel(order.paymentStatus)}
                        </span>
                        <Link
                          to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                          className="text-sm text-blue underline underline-offset-4 hover:text-midnight"
                        >
                          View order
                        </Link>
                      </div>
                      <div className="mt-3">
                        <OrderQuickActions order={order} busy={loading} onChoose={chooseAction} />
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="relative mt-4 hidden max-h-[70vh] overflow-auto border border-line bg-paper lg:block">
                  <table className="w-full min-w-[960px] border-collapse text-sm">
                    <caption className="sr-only">Admin order list</caption>
                    <thead className="sticky top-0 z-10 bg-mist">
                      <tr className="border-b border-line text-left text-xs text-stone">
                        {visibleColumns.map((column) => (
                          <th key={column.key} scope="col" className="px-4 py-3 font-semibold">
                            {column.heading}
                          </th>
                        ))}
                        <th scope="col" className="sticky right-0 border-l border-line bg-mist px-4 py-3 font-semibold">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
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
                          className="cursor-pointer align-top transition-colors hover:bg-champagne/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue"
                        >
                          {visibleColumns.map((column) => (
                            <td key={column.key} className="px-4 py-4 align-top">
                              {ORDER_CELLS[column.key](order)}
                            </td>
                          ))}
                          <td className="sticky right-0 border-l border-line bg-paper px-4 py-2 align-top">
                            <OrderQuickActions order={order} busy={loading} onChoose={chooseAction} />
                          </td>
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
                className="min-h-[44px] border border-line bg-paper px-4 text-sm text-midnight hover:bg-mist disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <p className="px-2 text-sm text-stone">
                Page <span className="text-midnight">{page}</span> of{" "}
                <span className="text-midnight">{totalPages}</span>
              </p>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="min-h-[44px] border border-line bg-paper px-4 text-sm text-midnight hover:bg-mist disabled:cursor-not-allowed disabled:opacity-40"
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

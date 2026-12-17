import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { adminRequest, type AdminOrderListResponse, type AdminOrderStatus } from "../../lib/adminApi";
import { formatEnumLabel } from "../../lib/catalog";
import { formatPriceCents } from "../../lib/format";
import { paymentBadgeClass, statusBadgeClass } from "../../lib/adminUi";
import { paymentStatusLabel } from "../../lib/payment";

const STATUS_OPTIONS: { value: "" | AdminOrderStatus; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
];

function formatOrderDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function AdminOrdersPage() {
  useDocumentTitle("Orders | Jerlia Admin", { noindex: true });

  const [status, setStatus] = useState<"" | AdminOrderStatus>("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminOrderListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams();
      q.set("page", String(page));
      q.set("limit", "20");
      if (status) q.set("status", status);
      if (search) q.set("search", search);
      const res = await adminRequest<AdminOrderListResponse>(`/api/admin/orders?${q.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load orders.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    void load();
  }, [load]);

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const items = data?.items ?? [];

  return (
    <div>
      <div>
        <p className="text-xs tracking-wideish uppercase text-ink-500">Sales</p>
        <h1 className="mt-2 font-serif text-4xl text-ink-900">Orders</h1>
      </div>

      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={onSearchSubmit} className="flex flex-col gap-3 sm:flex-row max-w-xl w-full" role="search">
          <label htmlFor="admin-order-search" className="sr-only">
            Search orders
          </label>
          <input
            id="admin-order-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Order number, customer name or email..."
            className="w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-500"
          />
          <button
            type="submit"
            className="px-5 py-3 text-sm border border-ink-900 text-ink-900 hover:bg-ivory-100 whitespace-nowrap"
          >
            Search
          </button>
        </form>
        <div>
          <label htmlFor="admin-order-status" className="sr-only">
            Filter by status
          </label>
          <select
            id="admin-order-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "" | AdminOrderStatus);
              setPage(1);
            }}
            className="border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value || "all"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && <p className="mt-8 text-sm text-ink-700">Loading orders...</p>}

      {!loading && error && (
        <div className="mt-8 border border-line bg-ivory-100 p-6 max-w-2xl">
          <p className="text-sm text-ink-900">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 text-sm text-emerald-800 underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <p className="mt-6 text-sm text-ink-700" aria-live="polite">
            {total} {total === 1 ? "order" : "orders"}
          </p>

          {items.length === 0 ? (
            <div className="mt-6 border border-line bg-ivory-100 px-6 py-10 text-center">
              <p className="font-serif text-2xl text-ink-900">No orders found</p>
              <p className="mt-2 text-sm text-ink-700">Try a different status or search.</p>
            </div>
          ) : (
            <>
              <ul className="mt-4 space-y-4 lg:hidden">
                {items.map((order) => (
                  <li key={order.orderNumber} className="border border-line bg-ivory-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-ink-900 break-all">{order.orderNumber}</p>
                        <p className="mt-1 text-xs text-ink-500">{formatOrderDate(order.createdAt)}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className={`inline-block px-2 py-1 text-xs ${statusBadgeClass(order.status)}`}>
                          {formatEnumLabel(order.status)}
                        </span>
                        <span className={`inline-block px-2 py-1 text-xs ${paymentBadgeClass(order.paymentStatus)}`}>
                          {paymentStatusLabel(order.paymentStatus)}
                        </span>
                      </div>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <div className="min-w-0">
                        <dt className="text-xs text-ink-500">Customer</dt>
                        <dd className="mt-0.5 text-ink-900 break-words">{order.customerName}</dd>
                        <dd className="text-xs text-ink-500 break-all">{order.email}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-500">Items</dt>
                        <dd className="mt-0.5 text-ink-900">{order.itemCount}</dd>
                        <dt className="mt-2 text-xs text-ink-500">Total</dt>
                        <dd className="mt-0.5 text-ink-900">{formatPriceCents(order.totalCents)}</dd>
                      </div>
                    </dl>
                    <div className="mt-4 border-t border-line pt-3">
                      <Link
                        to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                        className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
                      >
                        Details
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-4 hidden overflow-x-auto border border-line lg:block">
                <table className="w-full text-sm border-collapse min-w-[760px]">
                  <caption className="sr-only">Admin order list</caption>
                  <thead>
                    <tr className="border-b border-line bg-ivory-100 text-left">
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Order</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Date</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Customer</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Items</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Total</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Status</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Payment</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {items.map((order) => (
                      <tr key={order.orderNumber} className="align-top">
                        <td className="px-4 py-4 font-medium text-ink-900 whitespace-nowrap">{order.orderNumber}</td>
                        <td className="px-4 py-4 text-ink-700 whitespace-nowrap">{formatOrderDate(order.createdAt)}</td>
                        <td className="px-4 py-4">
                          <p className="text-ink-900">{order.customerName}</p>
                          <p className="mt-1 text-xs text-ink-500">{order.email}</p>
                        </td>
                        <td className="px-4 py-4 text-ink-700">{order.itemCount}</td>
                        <td className="px-4 py-4 text-ink-900 whitespace-nowrap">{formatPriceCents(order.totalCents)}</td>
                        <td className="px-4 py-4">
                          <span className={`inline-block px-2 py-1 text-xs ${statusBadgeClass(order.status)}`}>
                            {formatEnumLabel(order.status)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`inline-block px-2 py-1 text-xs ${paymentBadgeClass(order.paymentStatus)}`}>
                            {paymentStatusLabel(order.paymentStatus)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <Link
                            to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`}
                            className="text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
                          >
                            Details
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {totalPages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-4 py-2 text-sm border border-line text-ink-900 hover:bg-ivory-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <p className="text-sm text-ink-700 px-2">
                Page <span className="text-ink-900">{page}</span> of <span className="text-ink-900">{totalPages}</span>
              </p>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-4 py-2 text-sm border border-line text-ink-900 hover:bg-ivory-100 disabled:opacity-40 disabled:cursor-not-allowed"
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

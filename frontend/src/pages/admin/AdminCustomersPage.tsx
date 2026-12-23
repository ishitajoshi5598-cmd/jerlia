import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import {
  adminRequest,
  buildAdminOrderListQuery,
  type AdminOrderListItem,
  type AdminOrderListResponse,
} from "../../lib/adminApi";
import { formatPriceCents } from "../../lib/format";

type CustomerRow = {
  email: string;
  name: string;
  orders: number;
  spent: number;
  lastOrder: string;
};

/**
 * Read-only customer list built from orders grouped by email. No editing and
 * no address data is shown.
 */
export function AdminCustomersPage() {
  useDocumentTitle("Customers | Jerlia Admin", { noindex: true });
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all: AdminOrderListItem[] = [];
      let page = 1;
      let totalPages = 1;
      do {
        const res = await adminRequest<AdminOrderListResponse>(
          `/api/admin/orders?${buildAdminOrderListQuery({ page, limit: 50 })}`
        );
        all.push(...res.items);
        totalPages = Math.min(res.totalPages, 10);
        page += 1;
      } while (page <= totalPages);
      setOrders(all);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const customers = useMemo<CustomerRow[]>(() => {
    const map = new Map<string, CustomerRow>();
    for (const order of orders) {
      const email = order.email.toLowerCase();
      const entry =
        map.get(email) ??
        ({ email, name: order.customerName, orders: 0, spent: 0, lastOrder: order.createdAt } as CustomerRow);
      entry.orders += 1;
      if (order.paymentStatus === "PAID") entry.spent += order.totalCents - order.refundedCents;
      if (new Date(order.createdAt) > new Date(entry.lastOrder)) entry.lastOrder = order.createdAt;
      map.set(email, entry);
    }
    return [...map.values()].sort((a, b) => b.spent - a.spent);
  }, [orders]);

  const filtered = customers.filter((customer) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return customer.name.toLowerCase().includes(query) || customer.email.includes(query);
  });

  return (
    <div>
      <h1 className="font-display text-3xl text-olive md:text-4xl">Customers</h1>
      <p className="mt-1 text-sm text-stone">Read-only, grouped from orders by email.</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name or email"
          aria-label="Search customers"
          className="input-base max-w-sm"
        />
        <span className="text-xs text-stone">
          {loading ? "Loading..." : `${filtered.length} ${filtered.length === 1 ? "customer" : "customers"}`}
        </span>
      </div>

      {error ? (
        <div className="mt-6 rounded-[14px] border border-hairline bg-linen p-6">
          <p className="text-sm text-olive">{error}</p>
          <button type="button" onClick={() => void load()} className="admin-btn-secondary mt-3">
            Try again
          </button>
        </div>
      ) : null}

      <div className="mt-6 overflow-x-auto rounded-[14px] border border-hairline bg-linen">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">Customers grouped by email</caption>
          <thead className="bg-parchment text-[11px] uppercase tracking-[0.14em] text-stone">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Customer</th>
              <th scope="col" className="px-4 py-3 font-semibold">Email</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Orders</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Total spent</th>
              <th scope="col" className="px-4 py-3 font-semibold">Last order</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {filtered.map((customer) => (
              <tr key={customer.email} className="transition-colors hover:bg-champagne/20">
                <td className="px-4 py-3 text-olive">{customer.name}</td>
                <td className="px-4 py-3 text-stone">
                  <Link
                    to={`/admin/customers/${encodeURIComponent(customer.email)}`}
                    className="underline decoration-brass/50 underline-offset-4 hover:text-brass"
                  >
                    {customer.email}
                  </Link>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{customer.orders}</td>
                <td className="px-4 py-3 text-right tabular-nums text-olive">{formatPriceCents(customer.spent)}</td>
                <td className="px-4 py-3 text-stone">
                  {new Date(customer.lastOrder).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </td>
              </tr>
            ))}
            {!loading && filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-stone">
                  No customers yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-stone">
        City and country come from the order address, which the list API does not return - open an order for the full address.
      </p>
    </div>
  );
}

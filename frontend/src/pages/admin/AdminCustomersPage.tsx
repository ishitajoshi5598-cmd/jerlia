import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { adminListCustomers, type AdminCustomerSummary } from "../../lib/adminApi";
import { formatPriceCents } from "../../lib/format";

/**
 * Read-only customer list grouped from orders by the admin API. Customers are
 * addressed by an opaque id, never by email, in URLs.
 */
export function AdminCustomersPage() {
  useDocumentTitle("Customers | Jerlia Admin", { noindex: true });
  const [customers, setCustomers] = useState<AdminCustomerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCustomers(await adminListCustomers());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const query = search.trim().toLowerCase();
  const filtered = customers.filter(
    (customer) =>
      !query ||
      customer.name.toLowerCase().includes(query) ||
      customer.email.toLowerCase().includes(query)
  );

  return (
    <div>
      <h1 className="font-display text-3xl text-midnight md:text-4xl">Customers</h1>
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
        <div className="mt-6 rounded-[14px] border border-line bg-paper p-6">
          <p className="text-sm text-midnight">{error}</p>
          <button type="button" onClick={() => void load()} className="admin-btn-secondary mt-3">
            Try again
          </button>
        </div>
      ) : null}

      <div className="relative mt-6 overflow-x-auto rounded-[14px] border border-line bg-paper">
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">Customers grouped by email</caption>
          <thead className="bg-mist text-[11px] uppercase tracking-[0.06em] text-stone">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Customer</th>
              <th scope="col" className="px-4 py-3 font-semibold">Email</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Orders</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Total spent</th>
              <th scope="col" className="px-4 py-3 font-semibold">Last order</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((customer) => (
              <tr key={customer.id} className="transition-colors hover:bg-champagne/20">
                <td className="px-4 py-3 text-midnight">
                  <Link
                    to={`/admin/customers/${encodeURIComponent(customer.id)}`}
                    className="underline decoration-blue/50 underline-offset-4 hover:text-blue"
                  >
                    {customer.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-stone">{customer.email}</td>
                <td className="px-4 py-3 text-right tabular-nums">{customer.orders}</td>
                <td className="px-4 py-3 text-right tabular-nums text-midnight">{formatPriceCents(customer.spentCents)}</td>
                <td className="px-4 py-3 text-stone">
                  {new Date(customer.lastOrderAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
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
    </div>
  );
}

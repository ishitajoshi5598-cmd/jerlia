import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { adminGetCustomer, type AdminCustomerDetail } from "../../lib/adminApi";
import { fulfillmentBadgeClass, paymentBadgeClass } from "../../lib/adminUi";
import { formatPriceCents } from "../../lib/format";

/** Read-only customer view addressed by an opaque id (never an email). */
export function AdminCustomerDetailPage() {
  useDocumentTitle("Customer | Jerlia Admin", { noindex: true });
  const { id } = useParams();
  const [customer, setCustomer] = useState<AdminCustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setCustomer(await adminGetCustomer(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load this customer.");
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 className="font-display text-3xl text-olive md:text-4xl">{customer?.name ?? "Customer"}</h1>
      {customer ? (
        <>
          <p className="mt-1 text-sm text-stone">{customer.email}</p>
          {customer.city || customer.country ? (
            <p className="mt-1 text-sm text-stone">
              {[customer.city, customer.country].filter(Boolean).join(", ")}
            </p>
          ) : null}

          <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3">
            <div className="rounded-[14px] border border-hairline bg-linen px-4 py-3">
              <dt className="text-[10px] uppercase tracking-[0.16em] text-brass">Orders</dt>
              <dd className="mt-1 font-display text-xl text-olive tabular-nums">{customer.orders}</dd>
            </div>
            <div className="rounded-[14px] border border-hairline bg-linen px-4 py-3">
              <dt className="text-[10px] uppercase tracking-[0.16em] text-brass">Total spent (net)</dt>
              <dd className="mt-1 font-display text-xl text-olive tabular-nums">{formatPriceCents(customer.spentCents)}</dd>
            </div>
            <div className="rounded-[14px] border border-hairline bg-linen px-4 py-3">
              <dt className="text-[10px] uppercase tracking-[0.16em] text-brass">Last order</dt>
              <dd className="mt-1 text-sm text-olive">
                {customer.orderItems[0]
                  ? new Date(customer.orderItems[0].createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                  : "\u2014"}
              </dd>
            </div>
          </dl>

          <div className="relative mt-6 overflow-x-auto rounded-[14px] border border-hairline bg-linen">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Orders for this customer</caption>
              <thead className="bg-parchment text-[11px] uppercase tracking-[0.14em] text-stone">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Order</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Total</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Payment</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Fulfilment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {customer.orderItems.map((order) => (
                  <tr key={order.orderNumber} className="transition-colors hover:bg-champagne/20">
                    <td className="px-4 py-3">
                      <Link to={`/admin/orders/${encodeURIComponent(order.orderNumber)}`} className="text-olive underline decoration-brass/50 underline-offset-4 hover:text-brass">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-stone">
                      {new Date(order.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-olive">{formatPriceCents(order.totalCents)}</td>
                    <td className="px-4 py-3">
                      <span className={paymentBadgeClass(order.paymentStatus)}>{order.paymentStatus ?? "Legacy"}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={fulfillmentBadgeClass(order.fulfillmentStatus)}>{order.fulfillmentStatus ?? "Placed"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {error ? (
        <div className="mt-5 rounded-[14px] border border-hairline bg-linen p-6">
          <p className="text-sm text-olive">{error}</p>
          <button type="button" onClick={() => void load()} className="admin-btn-secondary mt-3">
            Try again
          </button>
        </div>
      ) : null}
      {loading ? <p className="mt-5 text-sm text-stone">Loading customer...</p> : null}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import {
  adminRequest,
  buildAdminOrderListQuery,
  type AdminOrderDetail,
  type AdminOrderListItem,
  type AdminOrderListResponse,
} from "../../lib/adminApi";
import { fulfillmentBadgeClass, paymentBadgeClass } from "../../lib/adminUi";
import { formatPriceCents } from "../../lib/format";

/** Read-only customer view built from their orders (grouped by email). */
export function AdminCustomerDetailPage() {
  useDocumentTitle("Customer | Jerlia Admin", { noindex: true });
  const { id } = useParams();
  const email = decodeURIComponent(id ?? "").toLowerCase();
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [address, setAddress] = useState<{ city: string; country: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      const mine = all
        .filter((order) => order.email.toLowerCase() === email)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setOrders(mine);
      if (mine[0]) {
        const detail = await adminRequest<{ order: AdminOrderDetail }>(
          `/api/admin/orders/${encodeURIComponent(mine[0].orderNumber)}`
        );
        setAddress({ city: detail.order.city, country: detail.order.country });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load this customer.");
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalSpent = useMemo(
    () =>
      orders.reduce(
        (sum, order) =>
          order.paymentStatus === "PAID" ? sum + order.totalCents - order.refundedCents : sum,
        0
      ),
    [orders]
  );
  const name = orders[0]?.customerName ?? "Customer";

  return (
    <div>
      <h1 className="font-display text-3xl text-olive md:text-4xl">{name}</h1>
      <p className="mt-1 text-sm text-stone">{email}</p>
      {address ? (
        <p className="mt-1 text-sm text-stone">
          {address.city}, {address.country}
        </p>
      ) : null}

      <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3">
        <div className="rounded-[14px] border border-hairline bg-linen px-4 py-3">
          <dt className="text-[10px] uppercase tracking-[0.16em] text-brass">Orders</dt>
          <dd className="mt-1 font-display text-xl text-olive tabular-nums">{orders.length}</dd>
        </div>
        <div className="rounded-[14px] border border-hairline bg-linen px-4 py-3">
          <dt className="text-[10px] uppercase tracking-[0.16em] text-brass">Total spent (net)</dt>
          <dd className="mt-1 font-display text-xl text-olive tabular-nums">{formatPriceCents(totalSpent)}</dd>
        </div>
        <div className="rounded-[14px] border border-hairline bg-linen px-4 py-3">
          <dt className="text-[10px] uppercase tracking-[0.16em] text-brass">Last order</dt>
          <dd className="mt-1 text-sm text-olive">
            {orders[0]
              ? new Date(orders[0].createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
              : "\u2014"}
          </dd>
        </div>
      </dl>

      {error ? (
        <div className="mt-5 rounded-[14px] border border-hairline bg-linen p-6">
          <p className="text-sm text-olive">{error}</p>
          <button type="button" onClick={() => void load()} className="admin-btn-secondary mt-3">
            Try again
          </button>
        </div>
      ) : null}

      <div className="mt-6 overflow-x-auto rounded-[14px] border border-hairline bg-linen">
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
            {orders.map((order) => (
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
            {!loading && orders.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-stone">
                  No orders for this customer.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

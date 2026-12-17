import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminRequest, type AdminOrderDetail, type AdminOrderStatus } from "../../lib/adminApi";
import { formatEnumLabel } from "../../lib/catalog";
import { formatPriceCents } from "../../lib/format";
import { statusBadgeClass } from "../../lib/adminUi";

export function AdminOrderDetailPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const { csrfToken } = useAdminAuth();
  useDocumentTitle(orderNumber ? `Order ${orderNumber} | Jerlia Admin` : "Order | Jerlia Admin", { noindex: true });

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updating, setUpdating] = useState<AdminOrderStatus | null>(null);
  const updatingRef = useRef(false);

  const load = useCallback(async () => {
    if (!orderNumber) return;
    setLoading(true);
    setError(null);
    try {
      const res = await adminRequest<{ order: AdminOrderDetail }>(
        `/api/admin/orders/${encodeURIComponent(orderNumber)}`
      );
      setOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load order.");
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateStatus(nextStatus: AdminOrderStatus) {
    if (!orderNumber || !csrfToken || updatingRef.current) return;
    if (nextStatus === "CANCELLED" && !window.confirm("Cancel this order and restore stock?")) return;
    updatingRef.current = true;
    setUpdating(nextStatus);
    setActionError(null);
    try {
      const res = await adminRequest<{ order: AdminOrderDetail }>(
        `/api/admin/orders/${encodeURIComponent(orderNumber)}/status`,
        { method: "PATCH", csrfToken, body: { status: nextStatus } }
      );
      setOrder(res.order);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update order status.");
      await load();
    } finally {
      updatingRef.current = false;
      setUpdating(null);
    }
  }

  if (loading) {
    return <p className="text-sm text-ink-700">Loading order...</p>;
  }

  if (error || !order) {
    return (
      <div>
        <div className="border border-line bg-ivory-100 p-6 max-w-2xl">
          <p className="text-sm text-ink-900">{error || "Order not found."}</p>
          <div className="mt-3 flex gap-4">
            <button
              type="button"
              onClick={() => void load()}
              className="text-sm text-emerald-800 underline underline-offset-4"
            >
              Try again
            </button>
            <Link to="/admin/orders" className="text-sm text-emerald-800 underline underline-offset-4">
              Back to orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/admin/orders" className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700">
            Back to orders
          </Link>
          <h1 className="mt-3 font-serif text-4xl text-ink-900">{order.orderNumber}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-ink-700">
            <span className={`inline-block px-2 py-1 text-xs ${statusBadgeClass(order.status)}`}>
              {formatEnumLabel(order.status)}
            </span>
            <span>
              Placed{" "}
              {new Date(order.createdAt).toLocaleString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
          </div>
        </div>
      </div>

      <section className="mt-8 border border-line bg-ivory-100 p-6" aria-labelledby="status-update-heading">
        <h2 id="status-update-heading" className="font-serif text-2xl text-ink-900">Update status</h2>
        {order.allowedNextStatuses.length === 0 ? (
          <p className="mt-3 text-sm text-ink-700">
            This order is {formatEnumLabel(order.status).toLowerCase()} and cannot be changed further.
          </p>
        ) : (
          <div className="mt-4 flex flex-wrap gap-3" aria-busy={updating !== null}>
            {order.allowedNextStatuses.map((next) => (
              <button
                key={next}
                type="button"
                disabled={updating !== null}
                onClick={() => void updateStatus(next)}
                className={`inline-flex items-center justify-center px-5 py-3 text-sm tracking-wide disabled:opacity-50 disabled:cursor-not-allowed ${
                  next === "CANCELLED"
                    ? "border border-red-800 text-red-800 hover:bg-red-50"
                    : "bg-emerald-800 text-ivory-50 hover:bg-emerald-700"
                }`}
              >
                {updating === next
                  ? "Updating..."
                  : next === "CANCELLED"
                    ? "Cancel order (restore stock)"
                    : `Mark as ${formatEnumLabel(next)}`}
              </button>
            ))}
          </div>
        )}
        {actionError && (
          <p className="mt-4 text-sm text-red-800" role="alert">{actionError}</p>
        )}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-7 space-y-8" aria-label="Order items">
          <div>
            <h2 className="font-serif text-2xl text-ink-900">Items</h2>
            <div className="mt-4 overflow-x-auto border border-line">
              <table className="w-full text-sm border-collapse min-w-[520px]">
                <caption className="sr-only">Order items</caption>
                <thead>
                  <tr className="border-b border-line bg-ivory-100 text-left">
                    <th scope="col" className="px-4 py-3 font-medium text-ink-900">Product</th>
                    <th scope="col" className="px-4 py-3 font-medium text-ink-900">Size</th>
                    <th scope="col" className="px-4 py-3 font-medium text-ink-900">Qty</th>
                    <th scope="col" className="px-4 py-3 font-medium text-ink-900">Unit price</th>
                    <th scope="col" className="px-4 py-3 font-medium text-ink-900">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {order.items.map((item, index) => (
                    <tr key={`${item.productName}-${item.ringSize}-${index}`}>
                      <td className="px-4 py-3 text-ink-900">{item.productName}</td>
                      <td className="px-4 py-3 text-ink-700">{item.ringSize}</td>
                      <td className="px-4 py-3 text-ink-700">{item.quantity}</td>
                      <td className="px-4 py-3 text-ink-700 whitespace-nowrap">{formatPriceCents(item.unitPriceCents)}</td>
                      <td className="px-4 py-3 text-ink-900 whitespace-nowrap">{formatPriceCents(item.lineTotalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border border-line bg-ivory-100 p-6">
            <h2 className="font-serif text-2xl text-ink-900">Totals</h2>
            <dl className="mt-4 space-y-3 text-sm max-w-sm ml-auto">
              <div className="flex items-center justify-between">
                <dt className="text-ink-700">Subtotal</dt>
                <dd className="text-ink-900">{formatPriceCents(order.subtotalCents)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-700">Shipping</dt>
                <dd className="text-ink-500">
                  {order.shippingCents === null ? "To be confirmed" : formatPriceCents(order.shippingCents)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-700">Tax</dt>
                <dd className="text-ink-500">
                  {order.taxCents === null ? "To be confirmed" : formatPriceCents(order.taxCents)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-3">
                <dt className="text-ink-900">Total</dt>
                <dd className="text-ink-900">{formatPriceCents(order.totalCents)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-ink-500">Payment method: Cash on delivery</p>
          </div>
        </section>

        <aside className="lg:col-span-5 space-y-6" aria-label="Customer details">
          <div className="border border-line bg-ivory-50 p-6">
            <h2 className="font-serif text-2xl text-ink-900">Customer</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-ink-500">Name</dt>
                <dd className="mt-1 text-ink-900">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Email</dt>
                <dd className="mt-1 text-ink-900 break-all">{order.email}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Phone</dt>
                <dd className="mt-1 text-ink-900">{order.phone}</dd>
              </div>
            </dl>
          </div>

          <div className="border border-line bg-ivory-50 p-6">
            <h2 className="font-serif text-2xl text-ink-900">Shipping address</h2>
            <address className="mt-4 text-sm text-ink-900 not-italic leading-7">
              {order.customerName}
              <br />
              {order.addressLine1}
              {order.addressLine2 ? (
                <>
                  <br />
                  {order.addressLine2}
                </>
              ) : null}
              <br />
              {order.city}
              {order.state ? `, ${order.state}` : ""} {order.postalCode}
              <br />
              {order.country}
            </address>
          </div>
        </aside>
      </div>
    </div>
  );
}

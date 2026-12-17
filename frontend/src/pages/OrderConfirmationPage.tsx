import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Layout } from "../components/Layout";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { formatPriceCents } from "../lib/format";
import { formatEnumLabel } from "../lib/catalog";
import { PAYMENT_METHOD_LABEL, paymentMethodLabel } from "../lib/payment";

type OrderItem = {
  productName: string;
  ringSize: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
};

type Order = {
  orderNumber: string;
  status: string;
  paymentMethod: string;
  subtotalCents: number;
  shippingCents: number | null;
  taxCents: number | null;
  totalCents: number;
  currency: string;
  createdAt: string;
  items: OrderItem[];
};

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  useDocumentTitle(
    order
      ? `Order ${order.orderNumber} | Jerlia`
      : notFound
        ? "Order not found | Jerlia"
        : "Order confirmation | Jerlia"
  );

  useEffect(() => {
    if (!orderNumber) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setNotFound(false);
      try {
        const apiBase = import.meta.env.VITE_API_URL || "http://localhost:4000";
        const res = await fetch(`${apiBase}/api/orders/${encodeURIComponent(orderNumber)}`);
        if (res.status === 404) {
          if (!cancelled) {
            setNotFound(true);
            setError("We couldn't find an order with that number. Please check the link and try again.");
            setOrder(null);
          }
          return;
        }
        if (!res.ok) throw new Error("Unable to load order.");
        const data = (await res.json()) as { order: Order };
        if (!cancelled) setOrder(data.order);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Unable to load order.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [orderNumber]);

  return (
    <Layout>
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">Order confirmation</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">
          {notFound ? "Order not found" : error ? "Order confirmation" : "Thank you"}
        </h1>

        {loading && <p className="mt-8 text-sm text-ink-700">Loading your order...</p>}
        {!loading && error && (
          <div className="mt-8 max-w-2xl">
            <p className="text-base text-ink-700">{error}</p>
            <Link to="/rings" className="mt-6 inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700">Browse rings</Link>
          </div>
        )}

        {!loading && !error && order && (
          <div className="mt-8 max-w-3xl">
            <p className="text-base leading-8 text-ink-700">
              Your order has been received. We’ll confirm shipping and delivery details with you. Payment is <span className="text-ink-900">{PAYMENT_METHOD_LABEL.toLowerCase()}</span>.
            </p>

            <div className="mt-8 border border-line bg-ivory-100 p-6">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-ink-500">Order number</dt>
                  <dd className="mt-1 text-ink-900 font-medium">{order.orderNumber}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Date</dt>
                  <dd className="mt-1 text-ink-900">{new Date(order.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Payment</dt>
                  <dd className="mt-1 text-ink-900">{paymentMethodLabel(order.paymentMethod)}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Status</dt>
                  <dd className="mt-1 text-ink-900">{formatEnumLabel(order.status)}</dd>
                </div>
              </dl>
            </div>

            <div className="mt-10">
              <h2 className="font-serif text-2xl text-ink-900">Items</h2>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {order.items.map((item, index) => (
                  <li key={`${item.productName}-${item.ringSize}-${index}`} className="py-4 flex items-start justify-between gap-4 text-sm">
                    <div>
                      <p className="text-ink-900">{item.productName}</p>
                      <p className="text-ink-500">Size {item.ringSize} · Qty {item.quantity}</p>
                    </div>
                    <p className="text-ink-900 whitespace-nowrap">{formatPriceCents(item.lineTotalCents)}</p>
                  </li>
                ))}
              </ul>

              <dl className="mt-6 space-y-3 text-sm max-w-sm ml-auto">
                <div className="flex items-center justify-between">
                  <dt className="text-ink-700">Subtotal</dt>
                  <dd className="text-ink-900">{formatPriceCents(order.subtotalCents)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-700">Shipping</dt>
                  <dd className="text-ink-500">{order.shippingCents === null ? "To be confirmed" : formatPriceCents(order.shippingCents)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-700">Tax</dt>
                  <dd className="text-ink-500">{order.taxCents === null ? "To be confirmed" : formatPriceCents(order.taxCents)}</dd>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-3">
                  <dt className="text-ink-900">Total</dt>
                  <dd className="text-ink-900">{formatPriceCents(order.totalCents)}</dd>
                </div>
              </dl>
              <p className="mt-4 text-xs text-ink-500 max-w-sm ml-auto">Shipping and tax will be confirmed before dispatch.</p>
            </div>

            <div className="mt-10">
              <Link to="/rings" className="inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700">
                Continue shopping
              </Link>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}

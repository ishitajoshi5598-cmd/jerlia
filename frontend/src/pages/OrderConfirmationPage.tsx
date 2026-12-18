import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { Layout } from "../components/Layout";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { API_BASE } from "../lib/apiBase";
import { formatPriceCents } from "../lib/format";
import { formatEnumLabel } from "../lib/catalog";
import { LineOptions } from "../components/LineOptions";
import { parseOrderOptions } from "../lib/orderOptions";
import { paymentMethodLabel, paymentStatusLabel } from "../lib/payment";

type OrderItem = {
  productName: string;
  ringSize: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  selectedOptions?: unknown;
  engravingText?: string | null;
  engravingPriceCents?: number;
};

type Order = {
  orderNumber: string;
  status: string;
  paymentStatus: string | null;
  paymentMethod: string;
  subtotalCents: number;
  shippingCents: number | null;
  taxCents: number | null;
  importDutyCents: number | null;
  importDutyRateBps: number | null;
  totalCents: number;
  currency: string;
  createdAt: string;
  paidAt: string | null;
  receiptEmailSent?: boolean;
  items: OrderItem[];
};

const POLL_INTERVAL_MS = 3000;

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const paymentStatus = order?.paymentStatus ?? null;
  const isPaid = paymentStatus === "PAID";
  const isAwaitingPayment = paymentStatus === "AWAITING_PAYMENT";
  const isPaymentFailed = paymentStatus === "PAYMENT_FAILED";
  const isLegacyCod = order !== null && order.paymentStatus === null;

  useDocumentTitle(
    order
      ? `Order ${order.orderNumber} | Jerlia`
      : notFound
        ? "Order not found | Jerlia"
        : "Order confirmation | Jerlia",
    { noindex: true }
  );

  useEffect(() => {
    if (!orderNumber) return;
    let cancelled = false;

    async function load(showSpinner: boolean) {
      if (showSpinner) setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(orderNumber!)}`);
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
        if (!cancelled) {
          setOrder(data.order);
          setError(null);
        }
      } catch (e) {
        if (!cancelled && showSpinner) {
          setError(e instanceof Error ? e.message : "Unable to load order.");
        }
      } finally {
        if (!cancelled && showSpinner) setLoading(false);
      }
    }

    void load(true);
    return () => {
      cancelled = true;
    };
  }, [orderNumber]);

  // While payment is awaiting confirmation, poll for the webhook/verification
  // result so the customer sees the confirmed state without refreshing.
  useEffect(() => {
    if (!orderNumber || !isAwaitingPayment) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/orders/${encodeURIComponent(orderNumber)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { order: Order };
        if (!cancelled) setOrder(data.order);
      } catch {
        // Keep polling; transient network errors should not break the page.
      }
    }, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [orderNumber, isAwaitingPayment]);

  const heading = notFound
    ? "Order not found"
    : error
      ? "Order confirmation"
      : !order
        ? "Order confirmation"
        : isPaid
          ? "Thank you"
          : isAwaitingPayment
            ? "Payment pending"
            : isPaymentFailed
              ? "Payment not completed"
              : "Order received";

  return (
    <Layout>
      <main className="container-page py-12 md:py-20">
        <p className="label-caps">Order confirmation</p>
        <h1 className="mt-4 font-serif text-5xl font-medium leading-[1.02] tracking-[-0.01em] text-ink-900 md:text-6xl">{heading}</h1>

        {loading && <p className="mt-8 text-sm text-ink-500">Loading your order...</p>}
        {!loading && error && (
          <div className="mt-8 max-w-2xl">
            <p className="text-base leading-7 text-ink-700">{error}</p>
            <Link to="/rings" className="btn-primary mt-6">Browse rings</Link>
          </div>
        )}

        {!loading && !error && order && (
          <div className="mt-8 max-w-3xl">
            {isPaid && (
              <p className="text-base leading-7 text-ink-700">
                Thank you — your payment is confirmed and your order is placed.
                {order.receiptEmailSent
                  ? " A receipt has been sent to the email address provided with this order."
                  : ""}
              </p>
            )}
            {isAwaitingPayment && (
              <p className="text-base leading-7 text-ink-700" role="status">
                We haven&apos;t received payment confirmation for this order yet. If you completed payment, this page will update automatically. Your items are reserved for a limited time while payment is pending.
              </p>
            )}
            {isPaymentFailed && (
              <p className="text-base leading-7 text-ink-700" role="status">
                Payment was not completed for this order, so it is not confirmed. If money was deducted, it will be confirmed automatically — otherwise you can return to your cart and try again.
              </p>
            )}
            {isLegacyCod && (
              <p className="text-base leading-7 text-ink-700">
                Your order has been received. We&apos;ll confirm shipping and delivery details with you. Payment is <span className="text-ink-900">cash on delivery (legacy order)</span>.
              </p>
            )}

            <div className="mt-8 border-y border-line py-6">
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-ink-500">Order number</dt>
                  <dd className="mt-1 font-medium text-ink-900">{order.orderNumber}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Date</dt>
                  <dd className="mt-1 text-ink-900">{new Date(order.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Payment method</dt>
                  <dd className="mt-1 text-ink-900">{paymentMethodLabel(order.paymentMethod)}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Payment status</dt>
                  <dd className="mt-1 text-ink-900">{paymentStatusLabel(order.paymentStatus)}</dd>
                </div>
                <div>
                  <dt className="text-ink-500">Order status</dt>
                  <dd className="mt-1 text-ink-900">{formatEnumLabel(order.status)}</dd>
                </div>
                {order.paidAt && (
                  <div>
                    <dt className="text-ink-500">Paid on</dt>
                    <dd className="mt-1 text-ink-900">
                      {new Date(order.paidAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="mt-10">
              <h2 className="text-sm font-medium uppercase tracking-[0.16em] text-ink-900">Items</h2>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {order.items.map((item, index) => (
                  <li key={`${item.productName}-${item.ringSize}-${index}`} className="flex items-start justify-between gap-4 py-4 text-sm">
                    <div>
                      <p className="text-ink-900">{item.productName}</p>
                      <p className="text-ink-500">Size {item.ringSize} · Qty {item.quantity}</p>
                      <LineOptions
                        options={parseOrderOptions(item.selectedOptions)}
                        engravingText={item.engravingText}
                      />
                    </div>
                    <p className="whitespace-nowrap text-ink-900">{formatPriceCents(item.lineTotalCents)}</p>
                  </li>
                ))}
              </ul>

              <dl className="ml-auto mt-6 max-w-sm space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-ink-700">Subtotal</dt>
                  <dd className="text-ink-900">{formatPriceCents(order.subtotalCents)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-700">Shipping</dt>
                  <dd className={order.shippingCents === null ? "text-ink-500" : "text-ink-900"}>
                    {order.shippingCents === null ? "To be confirmed" : formatPriceCents(order.shippingCents)}
                  </dd>
                </div>
                {order.importDutyCents !== null ? (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-ink-700">
                      US import duties included
                      {order.importDutyRateBps !== null && (
                        <span className="block text-xs text-ink-500">{(order.importDutyRateBps / 100).toFixed(2)}% of subtotal</span>
                      )}
                    </dt>
                    <dd className="whitespace-nowrap text-ink-900">{formatPriceCents(order.importDutyCents)}</dd>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-700">Tax</dt>
                    <dd className="text-ink-500">{order.taxCents === null ? "To be confirmed" : formatPriceCents(order.taxCents)}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-line pt-3">
                  <dt className="text-ink-900">Total</dt>
                  <dd className="text-ink-900">{formatPriceCents(order.totalCents)}</dd>
                </div>
              </dl>
              {isLegacyCod && (
                <p className="ml-auto mt-4 max-w-sm text-xs text-ink-500">Shipping and tax will be confirmed before dispatch.</p>
              )}
            </div>

            <div className="mt-10">
              <Link to="/rings" className="btn-primary">Continue shopping</Link>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}

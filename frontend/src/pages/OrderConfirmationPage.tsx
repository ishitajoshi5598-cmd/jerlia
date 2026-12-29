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
import { fulfillmentStatusLabel } from "../lib/fulfillment";
import { describeSize } from "../lib/categories";

type OrderItem = {
  productName: string;
  categorySlug?: string;
  ringSize: string;
  sizeType?: "RING" | "CHAIN_LENGTH" | "NONE";
  sizeLabel?: string | null;
  sizeText?: string | null;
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
  fulfillmentStatus: string | null;
  trackingPath?: string | null;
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
        <h1 className="font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">{heading}</h1>

        {loading && <p className="mt-8 text-sm text-stone">Loading your order…</p>}
        {!loading && error && (
          <div className="mt-8 max-w-2xl">
            <p className="text-base leading-7 text-stone">{error}</p>
            <Link to="/" className="btn-primary mt-6">
              Browse the collection
            </Link>
          </div>
        )}

        {!loading && !error && order && (
          <div className="mt-8 max-w-3xl">
            {isPaid && (
              <p className="text-base leading-7 text-stone">
                Thank you. Your payment is confirmed and your order is placed.
                {order.receiptEmailSent
                  ? " A receipt has been sent to the email address provided with this order."
                  : ""}
              </p>
            )}
            {isAwaitingPayment && (
              <p className="text-base leading-7 text-stone" role="status">
                We haven&apos;t received payment confirmation for this order yet. If you completed payment, this page will update automatically. Your items are reserved for a limited time while payment is pending.
              </p>
            )}
            {isPaymentFailed && (
              <p className="text-base leading-7 text-stone" role="status">
                Payment was not completed for this order, so it is not confirmed. If money was deducted, it will be confirmed automatically. Otherwise you can return to your cart and try again.
              </p>
            )}
            {isLegacyCod && (
              <p className="text-base leading-7 text-stone">
                Your order has been received. We&apos;ll confirm shipping and delivery details with you. Payment is <span className="text-midnight">cash on delivery (legacy order)</span>.
              </p>
            )}

            <div className="mt-8 border-y border-line py-6">
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-stone">Order number</dt>
                  <dd className="mt-1 font-medium text-midnight tabular-nums">{order.orderNumber}</dd>
                </div>
                <div>
                  <dt className="text-stone">Date</dt>
                  <dd className="mt-1 text-midnight tabular-nums">{new Date(order.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</dd>
                </div>
                <div>
                  <dt className="text-stone">Payment method</dt>
                  <dd className="mt-1 text-midnight">{paymentMethodLabel(order.paymentMethod)}</dd>
                </div>
                <div>
                  <dt className="text-stone">Payment status</dt>
                  <dd className="mt-1 text-midnight">{paymentStatusLabel(order.paymentStatus)}</dd>
                </div>
                <div>
                  <dt className="text-stone">Fulfilment status</dt>
                  <dd className="mt-1 text-midnight">
                    {order.fulfillmentStatus
                      ? fulfillmentStatusLabel(order.fulfillmentStatus)
                      : formatEnumLabel(order.status)}
                  </dd>
                </div>
                {order.paidAt && (
                  <div>
                    <dt className="text-stone">Paid on</dt>
                    <dd className="mt-1 text-midnight">
                      {new Date(order.paidAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div className="mt-10">
              <h2 className="text-sm font-medium text-midnight">Items</h2>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {order.items.map((item, index) => (
                  <li key={`${item.productName}-${item.ringSize}-${index}`} className="flex items-start justify-between gap-4 py-4 text-sm">
                    <div>
                      <p className="text-midnight">{item.productName}</p>
                      <p className="text-stone">
                        {item.sizeText ?? describeSize(item.sizeType, item.ringSize)
                          ? `${item.sizeText ?? describeSize(item.sizeType, item.ringSize)}, `
                          : ""}
                        quantity {item.quantity}
                      </p>
                      <LineOptions
                        options={parseOrderOptions(item.selectedOptions)}
                        engravingText={item.engravingText}
                      />
                    </div>
                    <p className="whitespace-nowrap text-midnight tabular-nums">{formatPriceCents(item.lineTotalCents)}</p>
                  </li>
                ))}
              </ul>

              <dl className="ml-auto mt-6 max-w-sm space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-stone">Subtotal</dt>
                  <dd className="text-midnight tabular-nums">{formatPriceCents(order.subtotalCents)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-stone">Shipping</dt>
                  <dd className={order.shippingCents === null ? "text-stone" : "text-midnight"}>
                    {order.shippingCents === null ? "To be confirmed" : formatPriceCents(order.shippingCents)}
                  </dd>
                </div>
                {order.importDutyCents !== null ? (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-stone">
                      US import duties included
                      {order.importDutyRateBps !== null && (
                        <span className="block text-xs text-stone">{(order.importDutyRateBps / 100).toFixed(2)}% of subtotal</span>
                      )}
                    </dt>
                    <dd className="whitespace-nowrap text-midnight tabular-nums">{formatPriceCents(order.importDutyCents)}</dd>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <dt className="text-stone">Tax</dt>
                    <dd className="text-stone tabular-nums">{order.taxCents === null ? "To be confirmed" : formatPriceCents(order.taxCents)}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-line pt-3">
                  <dt className="text-midnight">Total</dt>
                  <dd className="text-midnight tabular-nums">{formatPriceCents(order.totalCents)}</dd>
                </div>
              </dl>
              {isLegacyCod && (
                <p className="ml-auto mt-4 max-w-sm text-xs text-stone">Shipping and tax will be confirmed before dispatch.</p>
              )}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link to={order.trackingPath || "/track"} className="btn-primary">
                Track your order
              </Link>
              <Link to="/" className="btn-secondary">
                Continue shopping
              </Link>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}

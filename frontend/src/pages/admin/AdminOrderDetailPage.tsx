import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import {
  adminDownloadOrderInvoice,
  adminRequest,
  adminRetryOrderEmail,
  type AdminOrderDetail,
  type AdminOrderEmail,
  type AdminOrderStatus,
  type AdminRefundDecision,
  type AdminStoreSettings,
} from "../../lib/adminApi";
import { formatEnumLabel } from "../../lib/catalog";
import { formatPriceCents } from "../../lib/format";
import { LineOptions } from "../../components/LineOptions";
import { parseOrderOptions } from "../../lib/orderOptions";
import { paymentBadgeClass, statusBadgeClass } from "../../lib/adminUi";
import { paymentMethodLabel, paymentStatusLabel } from "../../lib/payment";

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDateOnly(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const EMAIL_TYPE_LABELS: Record<AdminOrderEmail["type"], string> = {
  ORDER_RECEIPT: "Customer receipt",
  ADMIN_PAID_ALERT: "Admin paid-order alert",
  ORDER_SHIPPED: "Customer shipped notification",
};

const EMAIL_STATUS_LABELS: Record<AdminOrderEmail["status"], string> = {
  PENDING: "Pending",
  SENDING: "Sending",
  SENT: "Sent",
  FAILED: "Failed",
};

function emailStatusClass(status: AdminOrderEmail["status"]): string {
  switch (status) {
    case "SENT":
      return "bg-emerald-50 text-emerald-900 border border-emerald-200";
    case "FAILED":
      return "bg-red-50 text-red-900 border border-red-200";
    case "SENDING":
      return "bg-amber-50 text-amber-900 border border-amber-300";
    case "PENDING":
      return "bg-ivory-100 text-ink-700 border border-line";
  }
}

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
  const [cancelOpen, setCancelOpen] = useState(false);
  const [refundDecision, setRefundDecision] = useState<"" | AdminRefundDecision>("");
  const [refundNote, setRefundNote] = useState("");
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [sellerDetailsComplete, setSellerDetailsComplete] = useState<boolean | null>(null);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("");
  const [retryingEmailId, setRetryingEmailId] = useState<number | null>(null);
  const [emailActionError, setEmailActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orderNumber) return;
    setLoading(true);
    setError(null);
    try {
      const [res, settingsRes] = await Promise.all([
        adminRequest<{ order: AdminOrderDetail }>(
          `/api/admin/orders/${encodeURIComponent(orderNumber)}`
        ),
        adminRequest<{ settings: AdminStoreSettings }>("/api/admin/settings").catch(() => null),
      ]);
      setOrder(res.order);
      setSellerDetailsComplete(settingsRes?.settings.sellerDetailsComplete ?? null);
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
    if (nextStatus === "CANCELLED") {
      if (order?.paymentStatus === "PAID" && !refundDecision) {
        setActionError("Select a refund decision before cancelling this paid order.");
        return;
      }
      if (order?.paymentStatus !== "PAID" && !window.confirm("Cancel this order and release its reserved stock?")) {
        return;
      }
    }
    if (nextStatus === "SHIPPED" && (!trackingNumber.trim() || !carrier.trim())) {
      setActionError("Enter both a tracking number and carrier before marking this order shipped.");
      return;
    }
    updatingRef.current = true;
    setUpdating(nextStatus);
    setActionError(null);
    try {
      const body: Record<string, unknown> = { status: nextStatus };
      if (nextStatus === "SHIPPED") {
        body.trackingNumber = trackingNumber.trim();
        body.carrier = carrier.trim();
      }
      if (nextStatus === "CANCELLED" && order?.paymentStatus === "PAID") {
        body.refundDecision = refundDecision;
        if (refundNote.trim()) body.refundNote = refundNote.trim();
      }
      const res = await adminRequest<{ order: AdminOrderDetail }>(
        `/api/admin/orders/${encodeURIComponent(orderNumber)}/status`,
        { method: "PATCH", csrfToken, body }
      );
      setOrder(res.order);
      setCancelOpen(false);
      setRefundDecision("");
      setRefundNote("");
      if (nextStatus === "SHIPPED") {
        setTrackingNumber("");
        setCarrier("");
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update order status.");
      await load();
    } finally {
      updatingRef.current = false;
      setUpdating(null);
    }
  }

  async function retryEmail(email: AdminOrderEmail) {
    if (!order || !csrfToken || retryingEmailId !== null) return;
    setEmailActionError(null);
    setRetryingEmailId(email.id);
    try {
      const updated = await adminRetryOrderEmail(order.orderNumber, email.id, csrfToken);
      setOrder((prev) =>
        prev
          ? { ...prev, emails: prev.emails.map((e) => (e.id === updated.id ? updated : e)) }
          : prev
      );
    } catch (err) {
      setEmailActionError(err instanceof Error ? err.message : "Unable to retry this email.");
      await load();
    } finally {
      setRetryingEmailId(null);
    }
  }

  async function downloadInvoice() {
    if (!order || downloadingInvoice) return;
    setInvoiceError(null);
    setDownloadingInvoice(true);
    try {
      await adminDownloadOrderInvoice(order.orderNumber);
    } catch (err) {
      setInvoiceError(err instanceof Error ? err.message : "Unable to download invoice.");
    } finally {
      setDownloadingInvoice(false);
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

  const isPaid = order.paymentStatus === "PAID";
  const forwardStatuses = order.allowedNextStatuses.filter((s) => s !== "CANCELLED");
  const canCancel = order.allowedNextStatuses.includes("CANCELLED");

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
            <span className={`inline-block px-2 py-1 text-xs ${paymentBadgeClass(order.paymentStatus)}`}>
              {paymentStatusLabel(order.paymentStatus)}
            </span>
            <span>
              Placed {formatDateTime(order.createdAt)}
            </span>
          </div>
        </div>
        {isPaid && (
          <div className="text-right">
            <p className="text-xs text-ink-500">Invoice number</p>
            <p className="text-sm text-ink-900">
              {order.invoiceNumber ?? "Not assigned yet"}
            </p>
            {sellerDetailsComplete === false && (
              <p className="mt-2 max-w-xs text-xs text-amber-900">
                Invoice download is blocked until seller details are complete.{" "}
                <Link to="/admin/settings" className="underline underline-offset-4">
                  Complete seller settings
                </Link>
                .
              </p>
            )}
            {order.invoiceNumber && (
              <p className="mt-1 text-xs text-ink-500">Indian export invoice · USD</p>
            )}
            <button
              type="button"
              onClick={() => void downloadInvoice()}
              disabled={downloadingInvoice || sellerDetailsComplete === false}
              className="mt-3 inline-flex items-center justify-center px-5 py-3 text-sm tracking-wide border border-ink-900 text-ink-900 hover:bg-ivory-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {downloadingInvoice ? "Preparing invoice..." : "Download invoice"}
            </button>
            {invoiceError && (
              <p className="mt-2 max-w-xs text-sm text-red-800" role="alert">{invoiceError}</p>
            )}
          </div>
        )}
      </div>

      <section className="mt-8 border border-line bg-ivory-100 p-6" aria-labelledby="status-update-heading">
        <h2 id="status-update-heading" className="font-serif text-2xl text-ink-900">Update status</h2>
        {order.allowedNextStatuses.length === 0 ? (
          <p className="mt-3 text-sm text-ink-700">
            This order is {formatEnumLabel(order.status).toLowerCase()} and cannot be changed further.
          </p>
        ) : (
          <>
            {!isPaid && order.paymentStatus !== null && (
              <p className="mt-3 text-sm text-amber-900">
                Payment is not confirmed yet. This order can only be cancelled until payment is verified.
              </p>
            )}
            {forwardStatuses.includes("SHIPPED") && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="shipping-tracking-number" className="block text-sm text-ink-900">
                    Tracking number <span className="text-red-800">*</span>
                  </label>
                  <input
                    id="shipping-tracking-number"
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    disabled={updating !== null}
                    maxLength={100}
                    placeholder="e.g. 9400111899223344556677"
                    className="mt-2 w-full border border-line bg-ivory-50 px-3 py-2 text-sm text-ink-900 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label htmlFor="shipping-carrier" className="block text-sm text-ink-900">
                    Carrier <span className="text-red-800">*</span>
                  </label>
                  <input
                    id="shipping-carrier"
                    type="text"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    disabled={updating !== null}
                    maxLength={100}
                    placeholder="e.g. USPS, UPS, FedEx"
                    className="mt-2 w-full border border-line bg-ivory-50 px-3 py-2 text-sm text-ink-900 disabled:opacity-60"
                  />
                </div>
                <p className="sm:col-span-2 text-xs text-ink-500">
                  Both are required before marking the order shipped. The customer shipping email uses them.
                </p>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-3" aria-busy={updating !== null}>
              {forwardStatuses.map((next) => (
                <button
                  key={next}
                  type="button"
                  disabled={updating !== null}
                  onClick={() => void updateStatus(next)}
                  className="inline-flex items-center justify-center px-5 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {updating === next ? "Updating..." : `Mark as ${formatEnumLabel(next)}`}
                </button>
              ))}
              {canCancel && !cancelOpen && (
                <button
                  type="button"
                  disabled={updating !== null}
                  onClick={() => {
                    setCancelOpen(true);
                    setActionError(null);
                  }}
                  className="inline-flex items-center justify-center px-5 py-3 text-sm tracking-wide border border-red-800 text-red-800 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel order (restore stock)
                </button>
              )}
            </div>
          </>
        )}

        {cancelOpen && canCancel && (
          <div className="mt-5 border-t border-line pt-5">
            <h3 className="font-serif text-xl text-ink-900">Cancel order</h3>
            <p className="mt-2 text-sm text-ink-700">
              {isPaid
                ? "This order was paid online. Record a refund decision before cancelling — refunds themselves are handled in the Razorpay dashboard."
                : "Cancelling releases the reserved stock. This cannot be undone."}
            </p>
            {isPaid && (
              <fieldset className="mt-4 space-y-2">
                <legend className="text-sm text-ink-900">Refund decision <span className="text-red-800">*</span></legend>
                <label className="flex items-center gap-2 text-sm text-ink-900">
                  <input
                    type="radio"
                    name="refundDecision"
                    value="REFUND"
                    checked={refundDecision === "REFUND"}
                    onChange={() => setRefundDecision("REFUND")}
                  />
                  Refund issued to customer
                </label>
                <label className="flex items-center gap-2 text-sm text-ink-900">
                  <input
                    type="radio"
                    name="refundDecision"
                    value="NO_REFUND"
                    checked={refundDecision === "NO_REFUND"}
                    onChange={() => setRefundDecision("NO_REFUND")}
                  />
                  No refund
                </label>
              </fieldset>
            )}
            {isPaid && (
              <div className="mt-4">
                <label htmlFor="refund-note" className="block text-sm text-ink-900">
                  Refund note <span className="text-ink-500">(optional)</span>
                </label>
                <textarea
                  id="refund-note"
                  value={refundNote}
                  onChange={(e) => setRefundNote(e.target.value)}
                  maxLength={500}
                  rows={3}
                  className="mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900"
                />
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={updating !== null || (isPaid && !refundDecision)}
                onClick={() => void updateStatus("CANCELLED")}
                className="inline-flex items-center justify-center px-5 py-3 text-sm tracking-wide bg-red-800 text-ivory-50 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {updating === "CANCELLED" ? "Cancelling..." : "Confirm cancellation"}
              </button>
              <button
                type="button"
                disabled={updating !== null}
                onClick={() => {
                  setCancelOpen(false);
                  setRefundDecision("");
                  setRefundNote("");
                  setActionError(null);
                }}
                className="inline-flex items-center justify-center px-5 py-3 text-sm tracking-wide border border-line text-ink-900 hover:bg-ivory-50 disabled:opacity-50"
              >
                Keep order
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <p className="mt-4 text-sm text-red-800" role="alert">{actionError}</p>
        )}
      </section>

      <section className="mt-8 border border-line bg-ivory-50 p-6" aria-labelledby="order-emails-heading">
        <h2 id="order-emails-heading" className="font-serif text-2xl text-ink-900">Emails</h2>
        <p className="mt-2 text-sm leading-7 text-ink-700">
          Each email is sent at most once per order event. Failed deliveries stay visible here with a
          safe error code so they can be retried; email contents and customer details are never
          written to server logs.
        </p>
        {emailActionError && (
          <p className="mt-3 text-sm text-red-800" role="alert">{emailActionError}</p>
        )}
        {order.emails.length === 0 ? (
          <p className="mt-4 text-sm text-ink-500">No emails are queued for this order yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border border-line bg-ivory-50">
            {order.emails.map((email) => {
              const retryable = email.status === "PENDING" || email.status === "FAILED";
              return (
                <li key={email.id} className="p-4 flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm text-ink-900">
                      {EMAIL_TYPE_LABELS[email.type]}{" "}
                      <span className={`ml-2 inline-block px-2 py-0.5 text-xs ${emailStatusClass(email.status)}`}>
                        {EMAIL_STATUS_LABELS[email.status]}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-ink-500">
                      Attempts: {email.attempts}
                      {email.lastAttemptAt ? ` · Last attempt ${formatDateTime(email.lastAttemptAt)}` : ""}
                      {email.sentAt ? ` · Sent ${formatDateTime(email.sentAt)}` : ""}
                    </p>
                    {email.lastError && (
                      <p className="mt-1 text-xs text-red-800 break-words">Last error: {email.lastError}</p>
                    )}
                  </div>
                  {retryable && (
                    <button
                      type="button"
                      disabled={retryingEmailId !== null || !csrfToken}
                      onClick={() => void retryEmail(email)}
                      className="inline-flex items-center justify-center px-4 py-2 text-sm tracking-wide border border-ink-900 text-ink-900 hover:bg-ivory-100 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {retryingEmailId === email.id ? "Retrying..." : "Retry email"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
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
                      <td className="px-4 py-3 text-ink-900">
                        {item.productName}
                        <LineOptions
                          options={parseOrderOptions(item.selectedOptions)}
                          engravingText={item.engravingText}
                        />
                      </td>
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
                <dd className={order.shippingCents === null ? "text-ink-500" : "text-ink-900"}>
                  {order.shippingCents === null ? "To be confirmed" : formatPriceCents(order.shippingCents)}
                </dd>
              </div>
              {order.importDutyCents !== null ? (
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-ink-700">
                    US import duties included
                    {order.importDutyRateBps !== null && (
                      <span className="block text-xs text-ink-500">
                        {(order.importDutyRateBps / 100).toFixed(2)}% of subtotal
                      </span>
                    )}
                  </dt>
                  <dd className="text-ink-900 whitespace-nowrap">{formatPriceCents(order.importDutyCents)}</dd>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <dt className="text-ink-700">Tax</dt>
                  <dd className="text-ink-500">
                    {order.taxCents === null ? "To be confirmed" : formatPriceCents(order.taxCents)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-line pt-3">
                <dt className="text-ink-900">Total</dt>
                <dd className="text-ink-900">{formatPriceCents(order.totalCents)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-ink-500">Amounts stored on the order at checkout.</p>
          </div>
        </section>

        <aside className="lg:col-span-5 space-y-6" aria-label="Customer details">
          <div className="border border-line bg-ivory-50 p-6">
            <h2 className="font-serif text-2xl text-ink-900">Payment</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-ink-500">Method</dt>
                <dd className="mt-1 text-ink-900">{paymentMethodLabel(order.paymentMethod)}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Payment status</dt>
                <dd className="mt-1 text-ink-900">{paymentStatusLabel(order.paymentStatus)}</dd>
              </div>
              {order.paidAt && (
                <div>
                  <dt className="text-ink-500">Paid at</dt>
                  <dd className="mt-1 text-ink-900">{formatDateTime(order.paidAt)}</dd>
                </div>
              )}
              {order.razorpayOrderId && (
                <div>
                  <dt className="text-ink-500">Razorpay order ID</dt>
                  <dd className="mt-1 text-ink-900 break-all">{order.razorpayOrderId}</dd>
                </div>
              )}
              {order.razorpayPaymentId && (
                <div>
                  <dt className="text-ink-500">Razorpay payment ID</dt>
                  <dd className="mt-1 text-ink-900 break-all">{order.razorpayPaymentId}</dd>
                </div>
              )}
              {order.stockReleaseAt && !order.paidAt && order.stockReleasedAt === null && (
                <div>
                  <dt className="text-ink-500">Stock reservation expires</dt>
                  <dd className="mt-1 text-ink-900">{formatDateTime(order.stockReleaseAt)}</dd>
                </div>
              )}
              {order.stockReleasedAt && (
                <div>
                  <dt className="text-ink-500">Stock released</dt>
                  <dd className="mt-1 text-ink-900">{formatDateTime(order.stockReleasedAt)}</dd>
                </div>
              )}
              {order.expiryCancelledAt && (
                <div>
                  <dt className="text-ink-500">Automatic expiry cancellation</dt>
                  <dd className="mt-1 text-ink-900">
                    {formatDateTime(order.expiryCancelledAt)} · 30-minute payment hold expired
                  </dd>
                </div>
              )}
              {order.refundDecision && (
                <div>
                  <dt className="text-ink-500">Refund decision</dt>
                  <dd className="mt-1 text-ink-900">
                    {order.refundDecision === "REFUND" ? "Refund issued" : "No refund"}
                    {order.refundDecidedAt ? ` · ${formatDateOnly(order.refundDecidedAt)}` : ""}
                  </dd>
                  {order.refundNote && (
                    <dd className="mt-1 text-ink-700 whitespace-pre-wrap break-words">{order.refundNote}</dd>
                  )}
                </div>
              )}
            </dl>
          </div>

          {(order.trackingNumber || order.carrier || order.shippedAt) && (
            <div className="border border-line bg-ivory-50 p-6">
              <h2 className="font-serif text-2xl text-ink-900">Shipping</h2>
              <dl className="mt-4 space-y-3 text-sm">
                {order.carrier && (
                  <div>
                    <dt className="text-ink-500">Carrier</dt>
                    <dd className="mt-1 text-ink-900">{order.carrier}</dd>
                  </div>
                )}
                {order.trackingNumber && (
                  <div>
                    <dt className="text-ink-500">Tracking number</dt>
                    <dd className="mt-1 text-ink-900 break-all">{order.trackingNumber}</dd>
                  </div>
                )}
                {order.shippedAt && (
                  <div>
                    <dt className="text-ink-500">Shipped at</dt>
                    <dd className="mt-1 text-ink-900">{formatDateTime(order.shippedAt)}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}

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

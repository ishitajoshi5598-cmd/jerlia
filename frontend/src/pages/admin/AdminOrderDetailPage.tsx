import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import {
  adminDownloadOrderInvoice,
  adminRequest,
  adminRetryOrderEmail,
  type AdminFulfillmentStatus,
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
import {
  LATE_BADGE_CLASS,
  PARTIALLY_REFUNDED_BADGE_CLASS,
  REFUND_DUE_BADGE_CLASS,
  fulfillmentBadgeClass,
  paymentBadgeClass,
  statusBadgeClass,
} from "../../lib/adminUi";
import { paymentMethodLabel, paymentStatusLabel } from "../../lib/payment";
import {
  EXCEPTION_FULFILLMENT_STATUSES,
  adminEmailTypeLabel,
  adminEventActorLabel,
  adminEventTypeLabel,
  buildFulfillmentStepper,
  eventMetadataLines,
  formatEventTimeDual,
  formatTrackingDate,
  formatUsdCents,
  fulfillmentStatusLabel,
  isValidHttpsUrl,
  transitionActionLabel,
} from "../../lib/fulfillment";
import { AdminOrderFulfillmentForm } from "./AdminOrderFulfillmentForm";
import { AdminOrderRefundForm } from "./AdminOrderRefundForm";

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

const EMAIL_STATUS_LABELS: Record<AdminOrderEmail["status"], string> = {
  PENDING: "Pending",
  SENDING: "Sending",
  SENT: "Sent",
  FAILED: "Failed",
};

function emailStatusClass(status: AdminOrderEmail["status"]): string {
  switch (status) {
    case "SENT":
      return "border border-emerald-200 bg-emerald-50 text-emerald-900";
    case "FAILED":
      return "border border-red-200 bg-red-50 text-red-900";
    case "SENDING":
      return "border border-amber-300 bg-amber-50 text-amber-900";
    case "PENDING":
      return "border border-line bg-ivory-100 text-ink-700";
  }
}

/* ------------------------------------------------------------------ */
/* Fulfilment stepper                                                  */
/* ------------------------------------------------------------------ */

function FulfilmentStepper({ order }: { order: AdminOrderDetail }) {
  const current = order.fulfillmentStatus;
  const reached = order.events.flatMap((event) => (event.toStatus ? [event.toStatus] : []));
  const steps = buildFulfillmentStepper(current, reached);
  const isException = Boolean(
    current && EXCEPTION_FULFILLMENT_STATUSES.includes(current)
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="label-caps">Fulfilment progress</p>
        {isException && current && (
          <span
            className={`inline-block px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${fulfillmentBadgeClass(current)}`}
          >
            {fulfillmentStatusLabel(current)}
          </span>
        )}
      </div>
      <div className="no-scrollbar relative -mx-1 mt-5 overflow-x-auto px-1 pb-1">
        <ol className="flex min-w-[760px] items-start" aria-label="Fulfilment stages">
          {steps.map((step, index) => {
          const circleClass =
            step.state === "current"
              ? "border-brass bg-lime text-olive ring-2 ring-brass/40"
              : step.state === "done"
                ? "border-olive bg-olive text-linen"
                : "border-hairline bg-linen text-stone";
          const labelClass =
            step.state === "current"
              ? "font-semibold text-olive"
              : step.state === "done"
                ? "text-olive"
                : "text-stone";
          return (
            <li key={step.status} className="flex flex-1 items-start">
              <div className="flex w-[92px] shrink-0 flex-col items-center text-center">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums ${circleClass}`}
                  aria-hidden="true"
                >
                  {step.state === "done" ? "\u2713" : index + 1}
                </span>
                <span className={`mt-2 text-[10px] uppercase leading-4 tracking-[0.14em] ${labelClass}`}>
                  {step.label}
                  <span className="sr-only">
                    {step.state === "current"
                      ? " (current stage)"
                      : step.state === "done"
                        ? " (completed)"
                        : " (upcoming)"}
                  </span>
                </span>
              </div>
              <span
                aria-hidden="true"
                className={`mt-4 h-px min-w-[10px] flex-1 ${
                  index === steps.length - 1
                    ? "invisible"
                    : step.state === "done"
                      ? "bg-olive"
                      : "bg-hairline"
                }`}
              />
            </li>
          );
        })}
        </ol>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Legacy status panel (unpaid / workflow-less orders only)            */
/* ------------------------------------------------------------------ */

function LegacyStatusPanel({
  order,
  csrfToken,
  onUpdated,
  onReload,
}: {
  order: AdminOrderDetail;
  csrfToken: string | null;
  onUpdated: (order: AdminOrderDetail) => void;
  onReload: () => void;
}) {
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("");
  const [refundDecision, setRefundDecision] = useState<"" | AdminRefundDecision>("");
  const [refundNote, setRefundNote] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [updating, setUpdating] = useState<AdminOrderStatus | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const updatingRef = useRef(false);

  const isPaid = order.paymentStatus === "PAID";
  const forwardStatuses = order.allowedNextStatuses.filter((s) => s !== "CANCELLED");
  const canCancel = order.allowedNextStatuses.includes("CANCELLED");

  async function updateStatus(nextStatus: AdminOrderStatus) {
    if (!csrfToken || updatingRef.current) return;
    if (nextStatus === "CANCELLED") {
      if (isPaid && !refundDecision) {
        setActionError("Select a refund decision before cancelling this paid order.");
        return;
      }
      if (!isPaid && !window.confirm("Cancel this order and release its reserved stock?")) {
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
      if (nextStatus === "CANCELLED" && isPaid) {
        body.refundDecision = refundDecision;
        if (refundNote.trim()) body.refundNote = refundNote.trim();
      }
      const res = await adminRequest<{ order: AdminOrderDetail }>(
        `/api/admin/orders/${encodeURIComponent(order.orderNumber)}/status`,
        { method: "PATCH", csrfToken, body }
      );
      setCancelOpen(false);
      setRefundDecision("");
      setRefundNote("");
      setTrackingNumber("");
      setCarrier("");
      onUpdated(res.order);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update order status.");
      onReload();
    } finally {
      updatingRef.current = false;
      setUpdating(null);
    }
  }

  if (order.allowedNextStatuses.length === 0) {
    return (
      <p className="mt-4 text-sm text-stone">
        This order is {formatEnumLabel(order.status).toLowerCase()} and cannot be changed further.
      </p>
    );
  }

  return (
    <div className="mt-4">
      <p className="text-sm leading-6 text-stone">
        This order is not in the fulfilment workflow (unpaid or legacy). Use the legacy status
        actions below; stock and legacy payment rules still apply.
      </p>
      {!isPaid && order.paymentStatus !== null && (
        <p className="mt-3 border-l-2 border-brass bg-parchment px-3 py-2 text-sm text-olive">
          Payment is not confirmed yet. This order can only be cancelled until payment is verified.
        </p>
      )}
      {forwardStatuses.includes("SHIPPED") && (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="legacy-tracking-number" className="block text-sm text-olive">
              Tracking number <span className="text-red-800">*</span>
            </label>
            <input
              id="legacy-tracking-number"
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              disabled={updating !== null}
              maxLength={100}
              className="input-base mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="legacy-carrier" className="block text-sm text-olive">
              Carrier <span className="text-red-800">*</span>
            </label>
            <input
              id="legacy-carrier"
              type="text"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              disabled={updating !== null}
              maxLength={100}
              className="input-base mt-1.5"
            />
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3" aria-busy={updating !== null}>
        {forwardStatuses.map((next) => (
          <button
            key={next}
            type="button"
            disabled={updating !== null}
            onClick={() => void updateStatus(next)}
            className="inline-flex min-h-[44px] items-center justify-center border border-olive bg-olive px-5 text-xs font-semibold uppercase tracking-[0.14em] text-linen hover:bg-olive-deep disabled:opacity-50"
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
            className="inline-flex min-h-[44px] items-center justify-center border border-red-800 px-5 text-sm text-red-800 hover:bg-red-50 disabled:opacity-50"
          >
            Cancel order (restore stock)
          </button>
        )}
      </div>

      {cancelOpen && canCancel && (
        <div className="mt-5 border-t border-hairline pt-5">
          <h3 className="font-serif text-xl text-ink-900">Cancel order</h3>
          <p className="mt-2 text-sm text-ink-700">
            {isPaid
              ? "This order was paid online. Record a refund decision before cancelling — refunds themselves are handled in the Razorpay dashboard."
              : "Cancelling releases the reserved stock. This cannot be undone."}
          </p>
          {isPaid && (
            <>
              <fieldset className="mt-4 space-y-2">
                <legend className="text-sm text-olive">
                  Refund decision <span className="text-red-800">*</span>
                </legend>
                <label className="flex items-center gap-2 text-sm text-olive">
                  <input
                    type="radio"
                    name="legacyRefundDecision"
                    value="REFUND"
                    checked={refundDecision === "REFUND"}
                    onChange={() => setRefundDecision("REFUND")}
                  />
                  Refund issued to customer
                </label>
                <label className="flex items-center gap-2 text-sm text-olive">
                  <input
                    type="radio"
                    name="legacyRefundDecision"
                    value="NO_REFUND"
                    checked={refundDecision === "NO_REFUND"}
                    onChange={() => setRefundDecision("NO_REFUND")}
                  />
                  No refund
                </label>
              </fieldset>
              <div className="mt-4">
                <label htmlFor="legacy-refund-note" className="block text-sm text-olive">
                  Refund note <span className="text-stone">(optional)</span>
                </label>
                <textarea
                  id="legacy-refund-note"
                  value={refundNote}
                  onChange={(e) => setRefundNote(e.target.value)}
                  maxLength={500}
                  rows={3}
                  className="input-base mt-1.5"
                />
              </div>
            </>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={updating !== null || (isPaid && !refundDecision)}
              onClick={() => void updateStatus("CANCELLED")}
              className="inline-flex min-h-[44px] items-center justify-center border border-red-800 bg-red-800 px-5 text-sm text-white hover:bg-red-700 disabled:opacity-50"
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
              className="inline-flex min-h-[44px] items-center justify-center border border-hairline px-5 text-sm text-olive hover:bg-parchment disabled:opacity-50"
            >
              Keep order
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <p className="mt-4 text-sm text-red-800" role="alert">
          {actionError}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Order detail page                                                   */
/* ------------------------------------------------------------------ */

export function AdminOrderDetailPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const { csrfToken } = useAdminAuth();
  useDocumentTitle(orderNumber ? `Order ${orderNumber} | Jerlia Admin` : "Order | Jerlia Admin", {
    noindex: true,
  });

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeToStatus, setActiveToStatus] = useState<AdminFulfillmentStatus | null>(null);
  const [refundFormOpen, setRefundFormOpen] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [sellerDetailsComplete, setSellerDetailsComplete] = useState<boolean | null>(null);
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

  const handleOrderUpdated = useCallback((updated: AdminOrderDetail) => {
    setOrder(updated);
    setActiveToStatus(null);
    setRefundFormOpen(false);
    setNotice("Order saved. The latest status and history are shown below.");
  }, []);

  const handleReload = useCallback(() => {
    setNotice(null);
    void load();
  }, [load]);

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
      void load();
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

  if (loading && !order) {
    return <p className="text-sm text-ink-700">Loading order...</p>;
  }

  if (error || !order) {
    return (
      <div>
        <div className="max-w-2xl border border-line bg-ivory-100 p-6">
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
  const currentStatus = order.fulfillmentStatus;
  const remainingCents = Math.max(0, order.totalCents - order.refundedCents);
  const canRecordStandaloneRefund =
    isPaid &&
    (currentStatus === "CANCELLED" || currentStatus === "RETURNED") &&
    remainingCents > 0;

  return (
    <div className="max-w-6xl">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          <Link
            to="/admin/orders"
            className="text-sm text-brass underline decoration-brass/60 underline-offset-4 hover:text-olive"
          >
            &larr; Back to orders
          </Link>
          <h1 className="mt-3 break-all font-serif text-4xl text-ink-900">{order.orderNumber}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-stone">
            <span
              className={`inline-block px-2.5 py-1 text-xs font-semibold ${fulfillmentBadgeClass(currentStatus)}`}
            >
              {fulfillmentStatusLabel(currentStatus)}
            </span>
            <span
              className={`inline-block px-2 py-1 text-xs ${paymentBadgeClass(order.paymentStatus)}`}
            >
              {paymentStatusLabel(order.paymentStatus)}
            </span>
            {order.isLate && (
              <span
                className={`inline-block px-2 py-1 text-[11px] font-semibold uppercase tracking-wide ${LATE_BADGE_CLASS}`}
              >
                Late
              </span>
            )}
            {order.refundDue && (
              <span
                className={`inline-block px-2.5 py-1 text-[11px] font-semibold ${REFUND_DUE_BADGE_CLASS}`}
              >
                Refund due
              </span>
            )}
            {order.partiallyRefunded && (
              <span
                className={`inline-block px-2.5 py-1 text-[11px] font-semibold ${PARTIALLY_REFUNDED_BADGE_CLASS}`}
              >
                Partially refunded
              </span>
            )}
            {currentStatus === null && (
              <span className={`inline-block px-2 py-1 text-xs ${statusBadgeClass(order.status)}`}>
                {formatEnumLabel(order.status)}
              </span>
            )}
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div>
              <dt className="text-xs text-stone">Placed</dt>
              <dd className="mt-0.5 text-olive">{formatDateTime(order.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Dispatch by</dt>
              <dd className="mt-0.5 text-olive">
                {order.dispatchBy ? formatDateTime(order.dispatchBy) : "—"}
                <span className="ml-1.5 text-xs text-stone">({order.dispatchDays} business days)</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Order total</dt>
              <dd className="mt-0.5 text-olive">{formatPriceCents(order.totalCents)}</dd>
            </div>
          </dl>
        </div>

        {isPaid && (
          <div className="text-right">
            <p className="text-xs text-stone">Invoice number</p>
            <p className="text-sm text-olive">{order.invoiceNumber ?? "Not assigned yet"}</p>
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
              <p className="mt-1 text-xs text-stone">Indian export invoice · USD</p>
            )}
            <button
              type="button"
              onClick={() => void downloadInvoice()}
              disabled={downloadingInvoice || sellerDetailsComplete === false}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center border border-olive px-5 text-xs font-semibold uppercase tracking-[0.14em] text-olive transition-colors hover:bg-parchment disabled:cursor-not-allowed disabled:opacity-50"
            >
              {downloadingInvoice ? "Preparing invoice..." : "Download invoice"}
            </button>
            {invoiceError && (
              <p className="mt-2 max-w-xs text-sm text-red-800" role="alert">
                {invoiceError}
              </p>
            )}
          </div>
        )}
      </div>

      {notice && (
        <p
          role="status"
          className="mt-5 border border-lime bg-brass/10 px-4 py-3 text-sm text-olive"
        >
          {notice}
        </p>
      )}

      {/* Stepper */}
      <section
        className="mt-8 border border-hairline bg-linen p-5 md:p-6"
        aria-label="Fulfilment progress"
      >
        {currentStatus !== null ? (
          <FulfilmentStepper order={order} />
        ) : (
          <p className="text-sm text-stone">
            This order has not entered the fulfilment workflow yet (payment is not confirmed).
          </p>
        )}
      </section>

      {/* Next step */}
      <section
        className="mt-6 border border-hairline bg-linen p-5 md:p-6"
        aria-labelledby="next-step-heading"
      >
        <p className="label-caps">Fulfilment actions</p>
        <h2 id="next-step-heading" className="mt-1 font-serif text-2xl text-ink-900">
          Next step
        </h2>

        {currentStatus === null ? (
          <LegacyStatusPanel
            key={`${order.orderNumber}-${order.version}`}
            order={order}
            csrfToken={csrfToken}
            onUpdated={handleOrderUpdated}
            onReload={handleReload}
          />
        ) : order.allowedFulfillmentTransitions.length === 0 ? (
          <p className="mt-3 text-sm leading-6 text-stone">
            There are no further fulfilment steps for this order.{" "}
            {currentStatus === "REFUNDED"
              ? "The order is fully refunded and closed."
              : currentStatus === "CANCELLED"
                ? "Unpaid cancelled orders are closed."
                : ""}
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm leading-6 text-stone">
              Choose the next step. Only allowed transitions are shown, and any details the step
              needs are collected before saving. Server-side rules and the order version are
              checked on every action.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {order.allowedFulfillmentTransitions.map((to) => {
                const isCancel = to === "CANCELLED";
                const isActive = activeToStatus === to;
                const base = isCancel
                  ? "border-red-800 text-red-800 hover:bg-red-50"
                  : "border-olive bg-olive text-linen hover:bg-olive-deep";
                const activeOverride = isCancel
                  ? "border-red-800 bg-red-800 text-white"
                  : "border-olive bg-parchment text-olive";
                return (
                  <button
                    key={to}
                    type="button"
                    aria-expanded={isActive}
                    aria-controls="fulfilment-transition-form"
                    onClick={() => {
                      setNotice(null);
                      setRefundFormOpen(false);
                      setActiveToStatus((cur) => (cur === to ? null : to));
                    }}
                    className={`inline-flex min-h-[44px] items-center justify-center border px-4 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${isActive ? activeOverride : base}`}
                  >
                    {transitionActionLabel(currentStatus, to)}
                  </button>
                );
              })}
            </div>

            {activeToStatus && order.allowedFulfillmentTransitions.includes(activeToStatus) && (
              <AdminOrderFulfillmentForm
                key={`${order.orderNumber}-${order.version}-${activeToStatus}`}
                order={order}
                toStatus={activeToStatus}
                onUpdated={handleOrderUpdated}
                onClose={() => setActiveToStatus(null)}
                onReload={handleReload}
              />
            )}
          </>
        )}
      </section>

      {/* History timeline */}
      <section
        className="mt-6 border border-hairline bg-linen p-5 md:p-6"
        aria-labelledby="order-history-heading"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="label-caps">Audit trail</p>
            <h2 id="order-history-heading" className="mt-1 font-serif text-2xl text-ink-900">
              History
            </h2>
          </div>
          <span className="text-xs text-stone">
            {order.events.length} {order.events.length === 1 ? "event" : "events"} · newest first
          </span>
        </div>
        {order.events.length === 0 ? (
          <p className="mt-4 text-sm text-stone">No history has been recorded for this order yet.</p>
        ) : (
          <ol className="mt-5">
            {order.events.map((event) => {
              const times = formatEventTimeDual(event.createdAt);
              const metaLines = eventMetadataLines(event.metadata);
              const transition =
                event.fromStatus || event.toStatus
                  ? `${event.fromStatus ? fulfillmentStatusLabel(event.fromStatus) : "—"} → ${
                      event.toStatus ? fulfillmentStatusLabel(event.toStatus) : "—"
                    }`
                  : null;
              return (
                <li
                  key={event.id}
                  className="relative border-l border-hairline pb-6 pl-5 last:pb-0"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rotate-45 border border-brass bg-linen"
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="text-sm text-olive">
                      <span className="font-semibold">{adminEventTypeLabel(event.type)}</span>
                      {transition && <span className="text-stone"> · {transition}</span>}
                    </p>
                    <p className="text-xs text-stone">
                      <time dateTime={event.createdAt}>{times.ist}</time>
                      <span className="block sm:inline"> · {times.eastern}</span>
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-stone">
                    by {adminEventActorLabel(event.actorType, event.actorEmail)}
                  </p>
                  {metaLines.length > 0 && (
                    <ul className="mt-2 space-y-0.5 text-xs text-stone">
                      {metaLines.map((line, index) => (
                        <li key={index} className="break-words">
                          {line}
                        </li>
                      ))}
                    </ul>
                  )}
                  {event.internalNote && (
                    <div className="mt-2 border-l-2 border-brass/60 bg-parchment px-3 py-2 text-xs leading-5 text-olive">
                      <span className="label-caps mr-2 text-[10px]">Internal note</span>
                      <span className="whitespace-pre-wrap break-words">{event.internalNote}</span>
                    </div>
                  )}
                  {event.customerNote && (
                    <div className="mt-2 border-l-2 border-lime bg-parchment px-3 py-2 text-xs leading-5 text-olive">
                      <span className="label-caps mr-2 text-[10px]">Customer note</span>
                      <span className="whitespace-pre-wrap break-words">{event.customerNote}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Main grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-7">
          {/* Tracking */}
          <section
            className="border border-hairline bg-linen p-5 md:p-6"
            aria-labelledby="tracking-card-heading"
          >
            <p className="label-caps">Dispatch</p>
            <h2 id="tracking-card-heading" className="mt-1 font-serif text-2xl text-ink-900">
              Tracking
            </h2>
            {order.carrier || order.trackingNumber || order.trackingUrl || order.shippedAt ? (
              <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-stone">Carrier</dt>
                  <dd className="mt-1 text-olive">{order.carrier ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone">Tracking number</dt>
                  <dd className="mt-1 break-all font-mono text-olive">
                    {order.trackingNumber ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone">Shipped</dt>
                  <dd className="mt-1 text-olive">
                    {order.shippedAt ? formatDateTime(order.shippedAt) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone">Expected delivery</dt>
                  <dd className="mt-1 text-olive">
                    {order.expectedDeliveryDate
                      ? formatTrackingDate(order.expectedDeliveryDate)
                      : "Not set"}
                  </dd>
                </div>
                {order.trackingUrl && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-stone">Tracking link</dt>
                    <dd className="mt-1">
                      {isValidHttpsUrl(order.trackingUrl) ? (
                        <a
                          href={order.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all text-brass underline decoration-brass/60 underline-offset-4 hover:text-olive"
                        >
                          {order.trackingUrl}
                        </a>
                      ) : (
                        <span className="break-all text-stone">{order.trackingUrl}</span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-3 text-sm text-stone">
                Tracking details appear here once the order is marked as shipped.
              </p>
            )}
          </section>

          {/* Refunds */}
          <section
            className="border border-hairline bg-linen p-5 md:p-6"
            aria-labelledby="refunds-card-heading"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="label-caps">Payments</p>
                <h2 id="refunds-card-heading" className="mt-1 font-serif text-2xl text-ink-900">
                  Refunds
                </h2>
              </div>
              {canRecordStandaloneRefund && !refundFormOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setNotice(null);
                    setActiveToStatus(null);
                    setRefundFormOpen(true);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center border border-olive px-4 text-xs font-semibold uppercase tracking-[0.14em] text-olive transition-colors hover:bg-parchment"
                >
                  Record a refund
                </button>
              )}
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 border border-hairline bg-parchment px-4 py-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-stone">Order total</dt>
                <dd className="mt-0.5 text-olive">{formatPriceCents(order.totalCents)}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone">Total refunded</dt>
                <dd className="mt-0.5 text-olive">{formatPriceCents(order.refundedCents)}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone">Remaining</dt>
                <dd className="mt-0.5 text-olive">{formatUsdCents(remainingCents)}</dd>
              </div>
            </dl>

            {order.refundDue && (
              <p className="mt-3 border-l-2 border-brass bg-parchment px-3 py-2 text-xs leading-5 text-olive">
                Refund due: this paid order was cancelled and still has {formatUsdCents(remainingCents)}{" "}
                to refund. It stays marked “Refund due” until the full amount is recorded.
              </p>
            )}
            {order.partiallyRefunded && (
              <p className="mt-3 border-l-2 border-brass bg-parchment px-3 py-2 text-xs leading-5 text-olive">
                Partially refunded: {formatPriceCents(order.refundedCents)} of{" "}
                {formatPriceCents(order.totalCents)} has been refunded so far.
              </p>
            )}

            {refundFormOpen && canRecordStandaloneRefund && (
              <AdminOrderRefundForm
                key={`${order.orderNumber}-${order.version}-refund`}
                order={order}
                onUpdated={handleOrderUpdated}
                onClose={() => setRefundFormOpen(false)}
                onReload={handleReload}
              />
            )}

            {order.refunds.length === 0 ? (
              <p className="mt-4 text-sm text-stone">No refunds have been recorded for this order.</p>
            ) : (
              <ul className="mt-4 divide-y divide-hairline border border-hairline">
                {order.refunds.map((refund) => (
                  <li key={refund.id} className="p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-olive">
                        {formatUsdCents(refund.amountCents)}
                      </p>
                      <p className="text-xs text-stone">{formatDateTime(refund.createdAt)}</p>
                    </div>
                    <p className="mt-1 text-sm whitespace-pre-wrap break-words text-olive">
                      {refund.note}
                    </p>
                    <p className="mt-1 text-xs text-stone">
                      Provider reference:{" "}
                      <span className="break-all font-mono text-olive">
                        {refund.providerReference}
                      </span>
                      {refund.createdByEmail ? ` · by ${refund.createdByEmail}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Items */}
          <section aria-labelledby="order-items-heading">
            <p className="label-caps">Order</p>
            <h2 id="order-items-heading" className="mt-1 font-serif text-2xl text-ink-900">
              Items
            </h2>
            <div className="mt-4 overflow-x-auto border border-hairline">
              <table className="w-full min-w-[520px] border-collapse text-sm">
                <caption className="sr-only">Order items</caption>
                <thead>
                  <tr className="border-b border-hairline bg-parchment text-left">
                    <th scope="col" className="px-4 py-3 font-medium text-olive">
                      Product
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium text-olive">
                      Size
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium text-olive">
                      Qty
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium text-olive">
                      Unit price
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium text-olive">
                      Line total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {order.items.map((item, index) => (
                    <tr key={`${item.productName}-${item.ringSize}-${index}`}>
                      <td className="px-4 py-3 text-olive">
                        {item.productName}
                        <LineOptions
                          options={parseOrderOptions(item.selectedOptions)}
                          engravingText={item.engravingText}
                        />
                      </td>
                      <td className="px-4 py-3 text-stone">{item.ringSize}</td>
                      <td className="px-4 py-3 text-stone">{item.quantity}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-stone">
                        {formatPriceCents(item.unitPriceCents)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-olive">
                        {formatPriceCents(item.lineTotalCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Totals */}
          <section className="border border-hairline bg-linen p-5 md:p-6" aria-labelledby="totals-heading">
            <h2 id="totals-heading" className="font-serif text-2xl text-ink-900">
              Totals
            </h2>
            <dl className="ml-auto mt-4 max-w-sm space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-stone">Subtotal</dt>
                <dd className="text-olive">{formatPriceCents(order.subtotalCents)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-stone">Shipping</dt>
                <dd className={order.shippingCents === null ? "text-stone" : "text-olive"}>
                  {order.shippingCents === null
                    ? "To be confirmed"
                    : formatPriceCents(order.shippingCents)}
                </dd>
              </div>
              {order.importDutyCents !== null ? (
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-stone">
                    US import duties included
                    {order.importDutyRateBps !== null && (
                      <span className="block text-xs text-stone">
                        {(order.importDutyRateBps / 100).toFixed(2)}% of subtotal
                      </span>
                    )}
                  </dt>
                  <dd className="whitespace-nowrap text-olive">
                    {formatPriceCents(order.importDutyCents)}
                  </dd>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <dt className="text-stone">Tax</dt>
                  <dd className="text-stone">
                    {order.taxCents === null ? "To be confirmed" : formatPriceCents(order.taxCents)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-hairline pt-3">
                <dt className="text-olive">Total</dt>
                <dd className="text-olive">{formatPriceCents(order.totalCents)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-stone">Amounts stored on the order at checkout.</p>
          </section>
        </div>

        <aside className="min-w-0 space-y-6 lg:col-span-5" aria-label="Customer and email details">
          {/* Emails */}
          <section
            className="border border-hairline bg-linen p-5 md:p-6"
            aria-labelledby="order-emails-heading"
          >
            <p className="label-caps">Outbox</p>
            <h2 id="order-emails-heading" className="mt-1 font-serif text-2xl text-ink-900">
              Emails
            </h2>
            <p className="mt-2 text-sm leading-6 text-stone">
              Each email is queued at most once per order event. Failed deliveries stay visible
              with a safe error code so they can be retried.
            </p>
            {emailActionError && (
              <p className="mt-3 text-sm text-red-800" role="alert">
                {emailActionError}
              </p>
            )}
            {order.emails.length === 0 ? (
              <p className="mt-4 text-sm text-stone">No emails are queued for this order yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-hairline border border-hairline">
                {order.emails.map((email) => {
                  const retryable = email.status === "PENDING" || email.status === "FAILED";
                  return (
                    <li key={email.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <p className="text-sm text-olive">
                          {adminEmailTypeLabel(email.type)}{" "}
                          <span
                            className={`ml-1 inline-block px-2 py-0.5 text-xs ${emailStatusClass(email.status)}`}
                          >
                            {EMAIL_STATUS_LABELS[email.status]}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-stone">
                          Attempts: {email.attempts}
                          {email.lastAttemptAt
                            ? ` · Last attempt ${formatDateTime(email.lastAttemptAt)}`
                            : ""}
                          {email.sentAt ? ` · Sent ${formatDateTime(email.sentAt)}` : ""}
                        </p>
                        {email.lastError && (
                          <p className="mt-1 break-words text-xs text-red-800">
                            Last error: {email.lastError}
                          </p>
                        )}
                      </div>
                      {retryable && (
                        <button
                          type="button"
                          disabled={retryingEmailId !== null || !csrfToken}
                          onClick={() => void retryEmail(email)}
                          className="inline-flex min-h-[40px] items-center justify-center border border-olive px-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-olive transition-colors hover:bg-parchment disabled:cursor-not-allowed disabled:opacity-50"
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

          {/* Payment */}
          <section className="border border-hairline bg-linen p-5 md:p-6" aria-labelledby="payment-heading">
            <h2 id="payment-heading" className="font-serif text-2xl text-ink-900">
              Payment
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-stone">Method</dt>
                <dd className="mt-1 text-olive">{paymentMethodLabel(order.paymentMethod)}</dd>
              </div>
              <div>
                <dt className="text-stone">Payment status</dt>
                <dd className="mt-1 text-olive">{paymentStatusLabel(order.paymentStatus)}</dd>
              </div>
              {order.paidAt && (
                <div>
                  <dt className="text-stone">Paid at</dt>
                  <dd className="mt-1 text-olive">{formatDateTime(order.paidAt)}</dd>
                </div>
              )}
              {order.razorpayOrderId && (
                <div>
                  <dt className="text-stone">Razorpay order ID</dt>
                  <dd className="mt-1 break-all text-olive">{order.razorpayOrderId}</dd>
                </div>
              )}
              {order.razorpayPaymentId && (
                <div>
                  <dt className="text-stone">Razorpay payment ID</dt>
                  <dd className="mt-1 break-all text-olive">{order.razorpayPaymentId}</dd>
                </div>
              )}
              {order.stockReleaseAt && !order.paidAt && order.stockReleasedAt === null && (
                <div>
                  <dt className="text-stone">Stock reservation expires</dt>
                  <dd className="mt-1 text-olive">{formatDateTime(order.stockReleaseAt)}</dd>
                </div>
              )}
              {order.stockReleasedAt && (
                <div>
                  <dt className="text-stone">Stock released</dt>
                  <dd className="mt-1 text-olive">{formatDateTime(order.stockReleasedAt)}</dd>
                </div>
              )}
              {order.expiryCancelledAt && (
                <div>
                  <dt className="text-stone">Automatic expiry cancellation</dt>
                  <dd className="mt-1 text-olive">
                    {formatDateTime(order.expiryCancelledAt)} · 30-minute payment hold expired
                  </dd>
                </div>
              )}
              {order.cancellationReason && (
                <div>
                  <dt className="text-stone">Cancellation reason</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-olive">
                    {order.cancellationReason}
                  </dd>
                </div>
              )}
              {order.refundDecision && (
                <div>
                  <dt className="text-stone">Refund decision</dt>
                  <dd className="mt-1 text-olive">
                    {order.refundDecision === "REFUND" ? "Refund issued" : "No refund"}
                    {order.refundDecidedAt ? ` · ${formatDateOnly(order.refundDecidedAt)}` : ""}
                  </dd>
                  {order.refundNote && (
                    <dd className="mt-1 whitespace-pre-wrap break-words text-stone">
                      {order.refundNote}
                    </dd>
                  )}
                </div>
              )}
            </dl>
          </section>

          {/* Customer */}
          <section className="border border-hairline bg-linen p-5 md:p-6" aria-labelledby="customer-heading">
            <h2 id="customer-heading" className="font-serif text-2xl text-ink-900">
              Customer
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-stone">Name</dt>
                <dd className="mt-1 text-olive">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-stone">Email</dt>
                <dd className="mt-1 break-all text-olive">{order.email}</dd>
              </div>
              <div>
                <dt className="text-stone">Phone</dt>
                <dd className="mt-1 text-olive">{order.phone}</dd>
              </div>
            </dl>
          </section>

          {/* Shipping address */}
          <section className="border border-hairline bg-linen p-5 md:p-6" aria-labelledby="address-heading">
            <h2 id="address-heading" className="font-serif text-2xl text-ink-900">
              Shipping address
            </h2>
            <address className="mt-4 text-sm not-italic leading-7 text-olive">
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
          </section>
        </aside>
      </div>
    </div>
  );
}

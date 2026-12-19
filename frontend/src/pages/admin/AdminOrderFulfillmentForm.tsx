import { useState } from "react";
import { useAdminAuth } from "../../lib/adminAuth";
import {
  AdminApiError,
  adminTransitionOrderFulfillment,
  type AdminFulfillmentStatus,
  type AdminFulfillmentTransitionInput,
  type AdminOrderDetail,
} from "../../lib/adminApi";
import {
  CARRIERS,
  CANCELLATION_REASON_CATEGORIES,
  CANCELLATION_REASON_LABELS,
  defaultNotifyCustomer,
  formatCentsForAmountInput,
  formatTrackingDate,
  formatUsdCents,
  fulfillmentStatusLabel,
  isCarrier,
  isValidHttpsUrl,
  isValidProviderReference,
  isValidTrackingNumber,
  matchesOrderNumberConfirmation,
  parseUsdToCents,
  statusHasCustomerEmail,
  todayDateInputValue,
  transitionActionLabel,
  type CancellationReasonCategory,
  type Carrier,
} from "../../lib/fulfillment";
import { formatPriceCents } from "../../lib/format";

type Props = {
  order: AdminOrderDetail;
  toStatus: AdminFulfillmentStatus;
  onUpdated: (order: AdminOrderDetail) => void;
  onClose: () => void;
  onReload: () => void;
};

const INPUT_CLASS =
  "mt-1.5 min-h-[44px] w-full border border-hairline bg-linen px-3 py-2 text-sm text-olive placeholder:text-stone focus-visible:border-brass";
const LABEL_CLASS = "block text-sm font-medium text-olive";

function RequiredMark() {
  return (
    <span className="text-red-700" aria-hidden="true">
      {" "}
      *
    </span>
  );
}

/**
 * Per-transition form for the admin fulfilment workflow. Only renders the
 * fields required/accepted for the selected next status; the server validates
 * everything again with Zod.
 */
export function AdminOrderFulfillmentForm({ order, toStatus, onUpdated, onClose, onReload }: Props) {
  const { csrfToken } = useAdminAuth();
  const currentStatus = order.fulfillmentStatus;
  const remainingCents = Math.max(0, order.totalCents - order.refundedCents);
  const needsConfirmation = toStatus === "CANCELLED" || toStatus === "REFUNDED";

  const [internalNote, setInternalNote] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [notifyCustomer, setNotifyCustomer] = useState(() => defaultNotifyCustomer(toStatus));
  const [reasonCategory, setReasonCategory] = useState("");
  const [reason, setReason] = useState("");
  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [shippedDate, setShippedDate] = useState(() => todayDateInputValue());
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [amountInput, setAmountInput] = useState(() =>
    formatCentsForAmountInput(remainingCents)
  );
  const [providerReference, setProviderReference] = useState("");
  const [refundNote, setRefundNote] = useState("");
  const [confirmOrderNumber, setConfirmOrderNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{ message: string; conflict: boolean } | null>(null);

  const confirmationMatches = matchesOrderNumberConfirmation(
    confirmOrderNumber,
    order.orderNumber
  );
  const submitLabel = transitionActionLabel(currentStatus, toStatus);

  function validate(): string | null {
    if (toStatus === "SHIPPED") {
      if (!isCarrier(carrier)) return "Select a carrier.";
      if (!isValidTrackingNumber(trackingNumber)) {
        return "Enter a tracking number (5 to 40 letters, numbers or hyphens).";
      }
      if (carrier === "Other" && !isValidHttpsUrl(trackingUrl)) {
        return "Enter a valid https:// tracking URL for the Other carrier.";
      }
      if (shippedDate && expectedDeliveryDate && expectedDeliveryDate < shippedDate) {
        return "Expected delivery date cannot be before the shipped date.";
      }
    }
    if (toStatus === "CANCELLED") {
      const trimmedReason = reason.trim();
      if (trimmedReason.length < 5) {
        return "Enter a cancellation reason of at least 5 characters.";
      }
      if (trimmedReason.length > 500) {
        return "Cancellation reason must be 500 characters or fewer.";
      }
      if (!confirmationMatches) {
        return `Type ${order.orderNumber} to confirm the cancellation.`;
      }
    }
    if (toStatus === "ON_HOLD" || toStatus === "RETURN_REQUESTED") {
      const trimmedReason = reason.trim();
      if (!trimmedReason) {
        return toStatus === "ON_HOLD"
          ? "Enter a reason for putting the order on hold."
          : "Enter a reason for the return request.";
      }
      if (trimmedReason.length > 500) {
        return "Reason must be 500 characters or fewer.";
      }
    }
    if (toStatus === "REFUNDED") {
      if (remainingCents <= 0) return "This order has already been fully refunded.";
      const amountCents = parseUsdToCents(amountInput);
      if (amountCents === null) {
        return "Enter a refund amount in USD greater than zero (up to 2 decimals).";
      }
      if (amountCents > remainingCents) {
        return `Refund amount cannot exceed the remaining ${formatUsdCents(remainingCents)}.`;
      }
      if (!isValidProviderReference(providerReference)) {
        return "Enter the provider dashboard reference (4 to 64 letters, numbers, underscores or hyphens).";
      }
      const trimmedRefundNote = refundNote.trim();
      if (!trimmedRefundNote) return "Enter a refund note.";
      if (trimmedRefundNote.length > 500) {
        return "Refund note must be 500 characters or fewer.";
      }
      if (!confirmationMatches) {
        return `Type ${order.orderNumber} to confirm the refund.`;
      }
    }
    if (customerNote.length > 300) return "Customer note must be 300 characters or fewer.";
    if (internalNote.length > 2000) return "Internal note must be 2000 characters or fewer.";
    return null;
  }

  function buildPayload(): AdminFulfillmentTransitionInput {
    const payload: AdminFulfillmentTransitionInput = {
      toStatus,
      version: order.version,
      notifyCustomer,
    };
    if (internalNote.trim()) payload.internalNote = internalNote.trim();
    if (customerNote.trim()) payload.customerNote = customerNote.trim();

    if (toStatus === "SHIPPED") {
      payload.carrier = carrier as Carrier;
      payload.trackingNumber = trackingNumber.trim();
      if (carrier === "Other") payload.trackingUrl = trackingUrl.trim();
      if (shippedDate) payload.shippedDate = shippedDate;
      if (expectedDeliveryDate) payload.expectedDeliveryDate = expectedDeliveryDate;
    }
    if (toStatus === "CANCELLED") {
      payload.reason = reason.trim();
      if (reasonCategory) payload.reasonCategory = reasonCategory as CancellationReasonCategory;
      payload.confirmOrderNumber = confirmOrderNumber.trim();
    }
    if (toStatus === "ON_HOLD" || toStatus === "RETURN_REQUESTED") {
      payload.reason = reason.trim();
    }
    if (toStatus === "REFUNDED") {
      payload.confirmOrderNumber = confirmOrderNumber.trim();
      payload.refund = {
        amountCents: parseUsdToCents(amountInput) ?? 0,
        providerReference: providerReference.trim(),
        note: refundNote.trim(),
      };
    }
    return payload;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setErrorInfo(null);
    const validationError = validate();
    if (validationError) {
      setErrorInfo({ message: validationError, conflict: false });
      return;
    }
    if (!csrfToken) {
      setErrorInfo({ message: "Your session is not ready yet. Reload and try again.", conflict: false });
      return;
    }
    setSubmitting(true);
    try {
      const result = await adminTransitionOrderFulfillment(
        order.orderNumber,
        buildPayload(),
        csrfToken
      );
      onUpdated(result.order);
    } catch (err) {
      const conflict = err instanceof AdminApiError && err.status === 409;
      setErrorInfo({
        message: err instanceof Error ? err.message : "Unable to update this order.",
        conflict,
      });
    } finally {
      setSubmitting(false);
    }
  }

  const isRefundableTarget = toStatus === "REFUNDED";
  const submitClass =
    toStatus === "CANCELLED"
      ? "border-red-800 bg-red-800 text-white hover:bg-red-700"
      : "border-olive bg-olive text-linen hover:bg-olive-deep";

  return (
    <form
      id="fulfilment-transition-form"
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="mt-5 border border-hairline bg-linen p-5"
      aria-labelledby="ff-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label-caps">Next step</p>
          <h3 id="ff-heading" className="mt-1 font-serif text-2xl text-ink-900">
            {submitLabel}
          </h3>
          <p className="mt-1 text-xs text-stone">
            New status: <span className="text-ink-900">{fulfillmentStatusLabel(toStatus)}</span>
            {currentStatus ? ` · Current: ${fulfillmentStatusLabel(currentStatus)}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="text-xs text-brass underline underline-offset-4 hover:text-olive disabled:opacity-50"
        >
          Close form
        </button>
      </div>

      {toStatus === "SHIPPED" && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ff-carrier" className={LABEL_CLASS}>
              Carrier
              <RequiredMark />
            </label>
            <select
              id="ff-carrier"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              required
              disabled={submitting}
              className={INPUT_CLASS}
            >
              <option value="">Select carrier</option>
              {CARRIERS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ff-tracking-number" className={LABEL_CLASS}>
              Tracking number
              <RequiredMark />
            </label>
            <input
              id="ff-tracking-number"
              type="text"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              maxLength={40}
              autoComplete="off"
              placeholder="e.g. 1Z999AA10123456784"
              required
              disabled={submitting}
              className={INPUT_CLASS}
            />
            <p className="mt-1 text-xs text-stone">5 to 40 letters, numbers or hyphens.</p>
          </div>
          {carrier === "Other" && (
            <div className="sm:col-span-2">
              <label htmlFor="ff-tracking-url" className={LABEL_CLASS}>
                Tracking URL
                <RequiredMark />
              </label>
              <input
                id="ff-tracking-url"
                type="url"
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
                maxLength={500}
                autoComplete="off"
                placeholder="https://carrier.example/track/ABC-12345"
                required
                disabled={submitting}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-xs text-stone">
                Required for the Other carrier. Must be a valid https:// URL.
              </p>
            </div>
          )}
          <div>
            <label htmlFor="ff-shipped-date" className={LABEL_CLASS}>
              Shipped date <span className="font-normal text-stone">(optional)</span>
            </label>
            <input
              id="ff-shipped-date"
              type="date"
              value={shippedDate}
              onChange={(e) => setShippedDate(e.target.value)}
              disabled={submitting}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="ff-expected-delivery" className={LABEL_CLASS}>
              Expected delivery <span className="font-normal text-stone">(optional)</span>
            </label>
            <input
              id="ff-expected-delivery"
              type="date"
              value={expectedDeliveryDate}
              min={shippedDate || undefined}
              onChange={(e) => setExpectedDeliveryDate(e.target.value)}
              disabled={submitting}
              className={INPUT_CLASS}
            />
          </div>
          <p className="text-xs text-stone sm:col-span-2">
            {carrier === "Other"
              ? "Customers get a “Track shipment” button using this URL."
              : "A carrier tracking link is generated automatically for listed carriers."}
          </p>
        </div>
      )}

      {toStatus === "CANCELLED" && (
        <div className="mt-5 grid gap-4">
          <div>
            <label htmlFor="ff-reason-category" className={LABEL_CLASS}>
              Reason category <span className="font-normal text-stone">(optional)</span>
            </label>
            <select
              id="ff-reason-category"
              value={reasonCategory}
              onChange={(e) => setReasonCategory(e.target.value)}
              disabled={submitting}
              className={INPUT_CLASS}
            >
              <option value="">No category</option>
              {CANCELLATION_REASON_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CANCELLATION_REASON_LABELS[category]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ff-reason" className={LABEL_CLASS}>
              Cancellation reason
              <RequiredMark />
            </label>
            <textarea
              id="ff-reason"
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this order being cancelled?"
              required
              disabled={submitting}
              className={INPUT_CLASS}
            />
            <p className="mt-1 text-xs text-stone">
              5 to 500 characters. This is kept for the order history; add a customer note below
              if the customer should see an explanation.
            </p>
          </div>
          <p className="border-l-2 border-brass bg-parchment px-3 py-2 text-xs leading-5 text-stone">
            {order.paymentStatus === "PAID"
              ? "This paid order will show “Refund due” until refunds are recorded in the Refunds card. Cancelling releases reserved stock once."
              : "Cancelling releases any reserved stock once. No customer email is sent for unpaid orders."}
          </p>
        </div>
      )}

      {(toStatus === "ON_HOLD" || toStatus === "RETURN_REQUESTED") && (
        <div className="mt-5">
          <label htmlFor="ff-reason" className={LABEL_CLASS}>
            {toStatus === "ON_HOLD" ? "Reason for hold" : "Reason for return request"}
            <RequiredMark />
          </label>
          <textarea
            id="ff-reason"
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              toStatus === "ON_HOLD"
                ? "e.g. Waiting for customer to confirm ring size"
                : "e.g. Customer asked to return the ring"
            }
            required
            disabled={submitting}
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-xs text-stone">
            Required, up to 500 characters. Recorded in the order history.
          </p>
        </div>
      )}

      {isRefundableTarget && (
        <div className="mt-5 grid gap-4">
          <dl className="grid grid-cols-1 gap-2 border border-hairline bg-parchment px-4 py-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-stone">Order total</dt>
              <dd className="mt-0.5 text-ink-900">{formatPriceCents(order.totalCents)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Refunded so far</dt>
              <dd className="mt-0.5 text-ink-900">{formatPriceCents(order.refundedCents)}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone">Remaining</dt>
              <dd className="mt-0.5 font-medium text-ink-900">{formatUsdCents(remainingCents)}</dd>
            </div>
          </dl>
          <p className="text-xs leading-5 text-stone">
            Refunds are completed manually in the Razorpay dashboard and recorded here for your
            records. Nothing is sent to the payment provider from this page.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ff-refund-amount" className={LABEL_CLASS}>
                Refund amount (USD)
                <RequiredMark />
              </label>
              <div className="mt-1.5 flex">
                <span className="inline-flex items-center border border-r-0 border-hairline bg-parchment px-3 text-sm text-stone">
                  $
                </span>
                <input
                  id="ff-refund-amount"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  autoComplete="off"
                  disabled={submitting}
                  className="min-h-[44px] w-full border border-hairline bg-linen px-3 py-2 text-sm text-olive placeholder:text-stone focus-visible:border-brass"
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone">
                <span>Enter less than the remaining amount for a partial refund.</span>
                <button
                  type="button"
                  onClick={() => setAmountInput(formatCentsForAmountInput(remainingCents))}
                  disabled={submitting || remainingCents <= 0}
                  className="text-brass underline underline-offset-4 hover:text-olive disabled:opacity-50"
                >
                  Use full {formatUsdCents(remainingCents)}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="ff-provider-reference" className={LABEL_CLASS}>
                Provider dashboard reference
                <RequiredMark />
              </label>
              <input
                id="ff-provider-reference"
                type="text"
                value={providerReference}
                onChange={(e) => setProviderReference(e.target.value)}
                maxLength={64}
                autoComplete="off"
                placeholder="e.g. rfnd_ABC123"
                required
                disabled={submitting}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-xs text-stone">
                The refund reference from your payment dashboard (4 to 64 letters, numbers, _ or -).
              </p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ff-refund-note" className={LABEL_CLASS}>
                Refund note
                <RequiredMark />
              </label>
              <textarea
                id="ff-refund-note"
                rows={2}
                maxLength={500}
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                placeholder="e.g. Full refund for cancelled order"
                required
                disabled={submitting}
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <p className="border-l-2 border-brass bg-parchment px-3 py-2 text-xs leading-5 text-stone">
            {order.fulfillmentStatus === "RETURNED" ? "Returned" : "Cancelled"} orders stay in
            their current status with a “Partially refunded” badge until the full amount has been
            refunded, then move to “Refunded”.
          </p>
        </div>
      )}

      <div className="mt-5 grid gap-4 border-t border-hairline pt-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ff-internal-note" className={LABEL_CLASS}>
              Internal note <span className="font-normal text-stone">(optional)</span>
            </label>
            <textarea
              id="ff-internal-note"
              rows={2}
              maxLength={2000}
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Only admins can see this."
              disabled={submitting}
              className={INPUT_CLASS}
            />
            <p className="mt-1 text-xs text-stone">Never shown to the customer.</p>
          </div>
          <div>
            <label htmlFor="ff-customer-note" className={LABEL_CLASS}>
              Customer note <span className="font-normal text-stone">(optional)</span>
            </label>
            <textarea
              id="ff-customer-note"
              rows={2}
              maxLength={300}
              value={customerNote}
              onChange={(e) => setCustomerNote(e.target.value)}
              placeholder="Shown on the tracking page and in the customer email."
              disabled={submitting}
              className={INPUT_CLASS}
            />
            <p className="mt-1 text-xs text-stone">{customerNote.length}/300 characters.</p>
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-sm text-olive">
          <input
            type="checkbox"
            checked={notifyCustomer}
            onChange={(e) => setNotifyCustomer(e.target.checked)}
            disabled={submitting}
            className="mt-0.5 h-4 w-4 accent-[#7a6937]"
          />
          <span>
            Notify customer by email
            <span className="block text-xs text-stone">
              {statusHasCustomerEmail(toStatus)
                ? "Sends the customer email for this step with the customer note above."
                : "No customer email is sent for this step."}
            </span>
          </span>
        </label>
      </div>

      {needsConfirmation && (
        <div className="mt-5 border border-red-200 bg-red-50 p-4">
          <label htmlFor="ff-confirm-order-number" className="block text-sm font-medium text-red-900">
            Type <span className="font-mono break-all">{order.orderNumber}</span> to confirm
            <RequiredMark />
          </label>
          <input
            id="ff-confirm-order-number"
            type="text"
            value={confirmOrderNumber}
            onChange={(e) => setConfirmOrderNumber(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            placeholder={order.orderNumber}
            disabled={submitting}
            className="mt-1.5 min-h-[44px] w-full border border-red-200 bg-linen px-3 py-2 font-mono text-sm text-olive placeholder:text-stone focus-visible:border-red-700 sm:max-w-sm"
          />
          <p className="mt-1 text-xs text-red-900/80">
            {confirmationMatches
              ? "Order number matches."
              : `The ${toStatus === "REFUNDED" ? "refund" : "cancellation"} button unlocks once the order number matches exactly.`}
          </p>
        </div>
      )}

      {errorInfo && (
        <div
          className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          <p>{errorInfo.message}</p>
          {errorInfo.conflict && (
            <button
              type="button"
              onClick={onReload}
              className="mt-2 text-sm font-medium underline underline-offset-4"
            >
              Reload order
            </button>
          )}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting || (needsConfirmation && !confirmationMatches)}
          className={`inline-flex min-h-[44px] items-center justify-center border px-5 text-xs font-semibold uppercase tracking-[0.16em] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${submitClass}`}
        >
          {submitting ? "Saving..." : submitLabel}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="inline-flex min-h-[44px] items-center justify-center border border-hairline bg-linen px-5 text-sm text-olive transition-colors hover:bg-parchment disabled:opacity-50"
        >
          Cancel
        </button>
        {toStatus === "SHIPPED" && expectedDeliveryDate && (
          <span className="text-xs text-stone">
            Expected delivery {formatTrackingDate(expectedDeliveryDate)}
          </span>
        )}
      </div>
    </form>
  );
}

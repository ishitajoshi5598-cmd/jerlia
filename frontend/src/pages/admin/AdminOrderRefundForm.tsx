import { useState } from "react";
import { useAdminAuth } from "../../lib/adminAuth";
import {
  AdminApiError,
  adminRecordOrderRefund,
  type AdminOrderDetail,
} from "../../lib/adminApi";
import {
  formatCentsForAmountInput,
  formatUsdCents,
  isValidProviderReference,
  matchesOrderNumberConfirmation,
  parseUsdToCents,
} from "../../lib/fulfillment";
import { formatPriceCents } from "../../lib/format";

type Props = {
  order: AdminOrderDetail;
  onUpdated: (order: AdminOrderDetail) => void;
  onClose: () => void;
  onReload: () => void;
};

const INPUT_CLASS =
  "mt-1.5 min-h-[44px] w-full border border-hairline bg-linen px-3 py-2 text-sm text-olive placeholder:text-stone focus-visible:border-brass";
const LABEL_CLASS = "block text-sm font-medium text-olive";

/**
 * Records a refund against a cancelled or returned paid order. Partial amounts
 * keep the order in its current status with a "Partially refunded" badge; the
 * full remaining amount moves it to Refunded. Nothing is sent to a payment
 * provider from here.
 */
export function AdminOrderRefundForm({ order, onUpdated, onClose, onReload }: Props) {
  const { csrfToken } = useAdminAuth();
  const remainingCents = Math.max(0, order.totalCents - order.refundedCents);

  const [amountInput, setAmountInput] = useState(() =>
    formatCentsForAmountInput(remainingCents)
  );
  const [providerReference, setProviderReference] = useState("");
  const [note, setNote] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [confirmOrderNumber, setConfirmOrderNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorInfo, setErrorInfo] = useState<{ message: string; conflict: boolean } | null>(null);

  const confirmationMatches = matchesOrderNumberConfirmation(
    confirmOrderNumber,
    order.orderNumber
  );

  function validate(): string | null {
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
    const trimmedNote = note.trim();
    if (!trimmedNote) return "Enter a refund note.";
    if (trimmedNote.length > 500) return "Refund note must be 500 characters or fewer.";
    if (customerNote.length > 300) return "Customer note must be 300 characters or fewer.";
    if (internalNote.length > 2000) return "Internal note must be 2000 characters or fewer.";
    if (!confirmationMatches) {
      return `Type ${order.orderNumber} to confirm the refund.`;
    }
    return null;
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
    const amountCents = parseUsdToCents(amountInput);
    if (amountCents === null) return;
    setSubmitting(true);
    try {
      const result = await adminRecordOrderRefund(
        order.orderNumber,
        {
          version: order.version,
          confirmOrderNumber: confirmOrderNumber.trim(),
          amountCents,
          providerReference: providerReference.trim(),
          note: note.trim(),
          notifyCustomer,
          ...(customerNote.trim() ? { customerNote: customerNote.trim() } : {}),
          ...(internalNote.trim() ? { internalNote: internalNote.trim() } : {}),
        },
        csrfToken
      );
      onUpdated(result.order);
    } catch (err) {
      setErrorInfo({
        message: err instanceof Error ? err.message : "Unable to record this refund.",
        conflict: err instanceof AdminApiError && err.status === 409,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      id="refund-record-form"
      onSubmit={(e) => void handleSubmit(e)}
      noValidate
      className="mt-5 border border-hairline bg-parchment p-4"
      aria-labelledby="refund-form-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label-caps">Refunds</p>
          <h3 id="refund-form-heading" className="mt-1 font-serif text-xl text-ink-900">
            Record a refund
          </h3>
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

      <dl className="mt-4 grid grid-cols-1 gap-2 border border-hairline bg-linen px-4 py-3 text-sm sm:grid-cols-3">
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
      <p className="mt-3 text-xs leading-5 text-stone">
        Refund the customer in the Razorpay dashboard first, then record the provider reference
        here. Entering less than the remaining amount records a partial refund and keeps the
        current status; the full remaining amount moves a cancelled or returned order to
        Refunded.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rf-amount" className={LABEL_CLASS}>
            Refund amount (USD) <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <div className="mt-1.5 flex">
            <span className="inline-flex items-center border border-r-0 border-hairline bg-linen px-3 text-sm text-stone">
              $
            </span>
            <input
              id="rf-amount"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              autoComplete="off"
              disabled={submitting}
              className="min-h-[44px] w-full border border-hairline bg-linen px-3 py-2 text-sm text-olive placeholder:text-stone focus-visible:border-brass"
            />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone">
            <span>Up to {formatUsdCents(remainingCents)}.</span>
            <button
              type="button"
              onClick={() => setAmountInput(formatCentsForAmountInput(remainingCents))}
              disabled={submitting || remainingCents <= 0}
              className="text-brass underline underline-offset-4 hover:text-olive disabled:opacity-50"
            >
              Use remaining
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="rf-provider-reference" className={LABEL_CLASS}>
            Provider dashboard reference <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <input
            id="rf-provider-reference"
            type="text"
            value={providerReference}
            onChange={(e) => setProviderReference(e.target.value)}
            maxLength={64}
            autoComplete="off"
            placeholder="e.g. rfnd_ABC123"
            disabled={submitting}
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-xs text-stone">
            4 to 64 letters, numbers, underscores or hyphens.
          </p>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="rf-note" className={LABEL_CLASS}>
            Refund note <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <textarea
            id="rf-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Partial refund for returned ring"
            disabled={submitting}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="rf-customer-note" className={LABEL_CLASS}>
            Customer note <span className="font-normal text-stone">(optional)</span>
          </label>
          <textarea
            id="rf-customer-note"
            rows={2}
            maxLength={300}
            value={customerNote}
            onChange={(e) => setCustomerNote(e.target.value)}
            placeholder="Shown on the tracking page and in the refund email."
            disabled={submitting}
            className={INPUT_CLASS}
          />
          <p className="mt-1 text-xs text-stone">{customerNote.length}/300 characters.</p>
        </div>
        <div>
          <label htmlFor="rf-internal-note" className={LABEL_CLASS}>
            Internal note <span className="font-normal text-stone">(optional)</span>
          </label>
          <textarea
            id="rf-internal-note"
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
      </div>

      <label className="mt-4 flex items-start gap-2.5 text-sm text-olive">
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
            Sends the refund recorded email with the amount, customer note and tracking link.
          </span>
        </span>
      </label>

      <div className="mt-4 border border-red-200 bg-red-50 p-4">
        <label htmlFor="rf-confirm-order-number" className="block text-sm font-medium text-red-900">
          Type <span className="font-mono break-all">{order.orderNumber}</span> to confirm{" "}
          <span className="text-red-700" aria-hidden="true">*</span>
        </label>
        <input
          id="rf-confirm-order-number"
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
            : "The record refund button unlocks once the order number matches exactly."}
        </p>
      </div>

      {errorInfo && (
        <div className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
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

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={submitting || !confirmationMatches || remainingCents <= 0}
          className="btn-primary"
        >
          {submitting ? "Recording..." : "Record refund"}
        </button>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="inline-flex min-h-[48px] items-center justify-center border border-hairline bg-linen px-5 text-sm text-olive transition-colors hover:bg-parchment disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

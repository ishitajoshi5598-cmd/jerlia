import { useEffect, useRef, useState } from "react";
import { useAdminAuth } from "../../lib/adminAuth";
import {
  adminTransitionOrderFulfillment,
  type AdminFulfillmentTransitionInput,
  type AdminOrderListItem,
} from "../../lib/adminApi";
import { quickOrderActions, type QuickOrderAction } from "../../lib/orderQuickActions";

const LABELS: Record<QuickOrderAction, string> = {
  ACCEPTED: "Accept",
  ON_HOLD: "Hold",
  CANCELLED: "Cancel",
};

const TONES: Record<QuickOrderAction, string> = {
  ACCEPTED: "border-blue bg-blue text-paper hover:bg-midnight",
  ON_HOLD: "border-line bg-white text-midnight hover:border-blue",
  CANCELLED: "border-line bg-white text-danger hover:border-danger",
};

/** Accept, Hold and Cancel for one order, showing only what its status allows. */
export function OrderQuickActions({
  order,
  busy,
  onChoose,
}: {
  order: AdminOrderListItem;
  busy: boolean;
  onChoose: (order: AdminOrderListItem, action: QuickOrderAction) => void;
}) {
  const actions = quickOrderActions(order);
  if (actions.length === 0) return null;
  return (
    <div
      className="flex gap-2"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      {actions.map((action) => (
        <button
          key={action}
          type="button"
          disabled={busy}
          aria-label={`${LABELS[action]} order ${order.orderNumber}`}
          onClick={() => onChoose(order, action)}
          className={`min-h-[44px] whitespace-nowrap border px-3.5 text-sm font-medium transition-colors disabled:opacity-50 ${TONES[action]}`}
        >
          {LABELS[action]}
        </button>
      ))}
    </div>
  );
}

/** Confirms the change, and asks why for a hold or a cancellation. */
export function OrderActionDialog({
  order,
  action,
  onClose,
  onDone,
}: {
  order: AdminOrderListItem;
  action: QuickOrderAction;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { csrfToken } = useAdminAuth();
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsReason = action !== "ACCEPTED";

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    const why = reason.trim();
    if (action === "ON_HOLD" && !why) return setError("Write why the order is on hold.");
    if (action === "CANCELLED" && why.length < 5) {
      return setError("Write why you are cancelling, in at least 5 characters.");
    }
    if (!csrfToken) return setError("Your session is not ready. Reload the page and try again.");
    const input: AdminFulfillmentTransitionInput = { toStatus: action, version: order.version };
    if (needsReason) input.reason = why;
    if (action === "CANCELLED") input.confirmOrderNumber = order.orderNumber;
    setSaving(true);
    setError(null);
    try {
      await adminTransitionOrderFulfillment(order.orderNumber, input, csrfToken);
      const done = { ACCEPTED: "accepted", ON_HOLD: "put on hold", CANCELLED: "cancelled" }[action];
      onDone(`Order ${order.orderNumber} ${done}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update this order.");
      setSaving(false);
    }
  }

  const title = {
    ACCEPTED: "Accept this order?",
    ON_HOLD: "Put this order on hold?",
    CANCELLED: "Cancel this order?",
  }[action];
  const effect = {
    ACCEPTED: "The customer gets an email saying the order is accepted.",
    ON_HOLD: "The customer is not emailed. Open the order to resume it later.",
    CANCELLED:
      "This cannot be undone. The rings go back into stock and the customer gets an email. Any refund has to be made separately.",
  }[action];

  return (
    <dialog
      ref={ref}
      aria-labelledby="order-action-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
      className="m-auto w-[calc(100%-2.5rem)] max-w-md bg-white p-0 text-midnight backdrop:bg-midnight/60"
    >
      <form onSubmit={(event) => void submit(event)} noValidate className="p-6 sm:p-8">
        <h2 id="order-action-title" className="font-display text-2xl leading-tight">
          {title}
        </h2>
        <p className="mt-3 break-words text-[15px] leading-6">
          {order.orderNumber} for {order.customerName}
        </p>
        <p className="mt-2 text-sm leading-6 text-stone">{effect}</p>
        {needsReason ? (
          <div className="mt-5">
            <label htmlFor="order-action-reason" className="block text-sm font-medium">
              Reason
            </label>
            <textarea
              id="order-action-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="mt-1.5 w-full border border-line bg-paper px-3 py-2 text-sm"
            />
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving}
            className={action === "CANCELLED" ? "admin-btn-danger" : "admin-btn-primary"}
          >
            {saving
              ? "Saving…"
              : { ACCEPTED: "Accept order", ON_HOLD: "Put on hold", CANCELLED: "Cancel order" }[
                  action
                ]}
          </button>
          <button type="button" disabled={saving} onClick={onClose} className="admin-btn-secondary">
            Go back
          </button>
        </div>
      </form>
    </dialog>
  );
}

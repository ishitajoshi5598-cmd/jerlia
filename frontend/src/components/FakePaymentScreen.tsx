import { useState } from "react";
import { formatPriceCents } from "../lib/format";

type FakePaymentScreenProps = {
  orderNumber: string;
  amountCents: number;
  currency: string;
  onPay: () => Promise<void>;
  onFail: () => Promise<void>;
  onClose: () => void;
};

/**
 * Development-only stand-in for the provider payment screen. It is only shown
 * when the backend responds with a fake payment session.
 */
export function FakePaymentScreen({
  orderNumber,
  amountCents,
  currency,
  onPay,
  onFail,
  onClose,
}: FakePaymentScreenProps) {
  const [busy, setBusy] = useState<"pay" | "fail" | null>(null);

  async function run(action: "pay" | "fail", handler: () => Promise<void>) {
    if (busy) return;
    setBusy(action);
    try {
      await handler();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-midnight/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fake-payment-heading"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto border-2 border-amber-400 bg-paper p-6">
        <p className="inline-block bg-amber-300 px-2 py-1 text-xs font-semibold uppercase tracking-wideish text-midnight">
          TEST PAYMENT - no real money
        </p>
        <h2 id="fake-payment-heading" className="mt-4 text-2xl font-semibold tracking-[-0.02em] text-midnight">
          Test payment
        </h2>
        <p className="mt-2 text-sm leading-6 text-midnight">
          This development-only screen simulates a payment. No real money is charged and no payment provider is
          contacted.
        </p>

        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-stone">Order number</dt>
            <dd className="text-midnight">{orderNumber}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-stone">Amount</dt>
            <dd className="text-midnight">
              {formatPriceCents(amountCents)} {currency}
            </dd>
          </div>
        </dl>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={() => void run("pay", onPay)}
            disabled={busy !== null}
            aria-busy={busy === "pay"}
            data-testid="fake-pay-success"
            className="btn-primary w-full"
          >
            Pay successfully
          </button>
          <button
            type="button"
            onClick={() => void run("fail", onFail)}
            disabled={busy !== null}
            aria-busy={busy === "fail"}
            data-testid="fake-pay-fail"
            className="inline-flex min-h-[48px] w-full items-center justify-center border border-red-700 bg-paper px-6 py-3 text-xs font-medium uppercase tracking-[0.16em] text-red-800 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Fail payment
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy !== null}
            data-testid="fake-pay-close"
            className="btn-secondary w-full"
          >
            Close without paying
          </button>
        </div>

        {busy !== null && (
          <p className="mt-4 text-sm text-midnight" role="status">
            {busy === "pay" ? "Processing test payment..." : "Recording failed test payment..."}
          </p>
        )}
        <p className="mt-4 text-xs leading-5 text-stone">
          A failed or closed payment leaves your items reserved for 30 minutes, just like Razorpay test mode.
        </p>
      </div>
    </div>
  );
}

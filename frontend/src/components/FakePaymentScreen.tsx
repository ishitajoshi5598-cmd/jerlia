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
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fake-payment-heading"
    >
      <div className="w-full max-w-md border-2 border-amber-400 bg-ivory-50 p-6 shadow-xl">
        <p className="inline-block bg-amber-300 px-2 py-1 text-xs font-semibold tracking-wideish text-ink-900">
          TEST PAYMENT - no real money
        </p>
        <h2 id="fake-payment-heading" className="mt-4 font-serif text-2xl text-ink-900">
          Test payment
        </h2>
        <p className="mt-2 text-sm text-ink-700">
          This development-only screen simulates a payment. No real money is charged and no payment provider is
          contacted.
        </p>

        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-500">Order number</dt>
            <dd className="text-ink-900">{orderNumber}</dd>
          </div>
          <div className="flex items-center justify-between gap-4">
            <dt className="text-ink-500">Amount</dt>
            <dd className="text-ink-900">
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
            className="w-full inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Pay successfully
          </button>
          <button
            type="button"
            onClick={() => void run("fail", onFail)}
            disabled={busy !== null}
            aria-busy={busy === "fail"}
            data-testid="fake-pay-fail"
            className="w-full inline-flex items-center justify-center border border-red-700 px-6 py-3 text-sm tracking-wide text-red-800 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Fail payment
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy !== null}
            data-testid="fake-pay-close"
            className="w-full inline-flex items-center justify-center border border-line px-6 py-3 text-sm tracking-wide text-ink-700 hover:bg-ivory-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Close without paying
          </button>
        </div>

        {busy !== null && (
          <p className="mt-4 text-sm text-ink-700" role="status">
            {busy === "pay" ? "Processing test payment..." : "Recording failed test payment..."}
          </p>
        )}
        <p className="mt-4 text-xs text-ink-500">
          A failed or closed payment leaves your items reserved for 30 minutes, just like Razorpay test mode.
        </p>
      </div>
    </div>
  );
}

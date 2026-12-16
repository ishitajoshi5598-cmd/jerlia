import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { formatPriceCents } from "../lib/format";
import type { CartLine } from "../lib/cartApi";
import { lineIssue, cartSubtotalCents } from "../lib/cartApi";

type Props = {
  open: boolean;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLElement | null>;
  lines: CartLine[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChangeQty: (variantId: number, quantity: number, maxStock?: number) => void;
  onRemove: (variantId: number) => void;
};

export function CartDrawer({
  open,
  onClose,
  returnFocusRef,
  lines,
  loading,
  error,
  onRetry,
  onChangeQty,
  onRemove,
}: Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => closeRef.current?.focus());
    } else if (wasOpen.current) {
      returnFocusRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open, returnFocusRef]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const root = document.getElementById("cart-drawer");
        if (!root) return;
        const focusables = Array.from(
          root.querySelectorAll<HTMLElement>(
            "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
          )
        ).filter((el) => !el.hasAttribute("disabled") && el.tabIndex !== -1);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = cartSubtotalCents(lines);
  const hasLines = lines.length > 0;
  const hasIssues = lines.some((l) => lineIssue(l) !== null);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Cart">
      <button
        type="button"
        className="absolute inset-0 bg-ink-900/30"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        id="cart-drawer"
        className="absolute inset-y-0 right-0 w-full max-w-md bg-ivory-50 border-l border-line flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-line">
          <h2 className="font-serif text-2xl text-ink-900">Your cart</h2>
          <button
            ref={closeRef}
            type="button"
            className="p-2 -mr-2 text-ink-900 hover:text-emerald-800"
            onClick={onClose}
            aria-label="Close cart"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {loading && <p className="text-sm text-ink-700">Loading cart...</p>}
          {!loading && error && (
            <div className="border border-line bg-ivory-100 p-4">
              <p className="text-sm text-ink-900">{error}</p>
              <button type="button" onClick={onRetry} className="mt-3 text-sm text-emerald-800 underline underline-offset-4">
                Try again
              </button>
            </div>
          )}
          {!loading && !error && !hasLines && (
            <div className="py-8">
              <p className="text-base text-ink-900">Your cart is empty.</p>
              <p className="mt-2 text-sm text-ink-700">Discover a piece you’ll love.</p>
              <Link
                to="/rings"
                onClick={onClose}
                className="mt-6 inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700"
              >
                Browse rings
              </Link>
            </div>
          )}
          {!loading && !error && hasLines && (
            <ul className="divide-y divide-line">
              {lines.map((line) => {
                const issue = lineIssue(line);
                const q = line.quote;
                const name = q?.product.name ?? "Unavailable item";
                const max = q?.stock ?? 0;
                return (
                  <li key={line.variantId} className="py-5 flex gap-4">
                    <div className="w-20 h-24 bg-ivory-100 border border-line flex-shrink-0 overflow-hidden">
                      {q?.image ? (
                        <img src={q.image.url} alt={q.image.altText} className="w-full h-full object-cover" loading="lazy" />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          {q ? (
                            <Link
                              to={`/rings/${q.product.slug}`}
                              onClick={onClose}
                              className="text-sm text-ink-900 hover:text-emerald-800"
                            >
                              {name}
                            </Link>
                          ) : (
                            <p className="text-sm text-ink-900">{name}</p>
                          )}
                          <p className="mt-1 text-xs text-ink-500">
                            {q ? `Size ${q.ringSize}` : `Variant #${line.variantId}`}
                          </p>
                        </div>
                        <p className="text-sm text-ink-900 whitespace-nowrap">
                          {q ? formatPriceCents(q.unitPriceCents * line.quantity) : "—"}
                        </p>
                      </div>

                      {issue && (
                        <p className="mt-2 text-xs text-red-800" role="status">
                          {issue}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <label htmlFor={`drawer-qty-${line.variantId}`} className="sr-only">
                            Quantity for {name}
                          </label>
                          <select
                            id={`drawer-qty-${line.variantId}`}
                            value={line.quantity}
                            onChange={(e) => onChangeQty(line.variantId, Number(e.target.value), max > 0 ? max : undefined)}
                            className="border border-line bg-ivory-50 px-2 py-2 text-sm text-ink-900"
                            disabled={!q || !q.available}
                          >
                            {Array.from({ length: Math.max(1, Math.min(Math.max(max, line.quantity), 10)) }, (_, i) => i + 1).map((n) => (
                              <option key={n} value={n}>{n}</option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemove(line.variantId)}
                          className="text-xs text-ink-700 underline underline-offset-4 hover:text-ink-900"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {!loading && !error && hasLines && (
          <div className="border-t border-line px-5 py-5 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-700">Subtotal</span>
              <span className="text-ink-900">{formatPriceCents(subtotal)}</span>
            </div>
            <p className="text-xs text-ink-500">Shipping and tax are confirmed at checkout.</p>
            {hasIssues && (
              <p className="text-xs text-red-800">Some items need attention before checkout.</p>
            )}
            <Link
              to="/checkout"
              onClick={(e) => {
                if (hasIssues) { e.preventDefault(); return; }
                onClose();
              }}
              className={`w-full inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide ${
                hasIssues ? "bg-ivory-200 text-ink-500 cursor-not-allowed" : "bg-emerald-800 text-ivory-50 hover:bg-emerald-700"
              }`}
              aria-disabled={hasIssues}
            >
              Checkout
            </Link>
            <Link
              to="/cart"
              onClick={onClose}
              className="w-full inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide border border-ink-900 text-ink-900 hover:bg-ivory-100"
            >
              View cart
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

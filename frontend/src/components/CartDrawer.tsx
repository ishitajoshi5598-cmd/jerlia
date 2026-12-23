import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { formatPriceCents } from "../lib/format";
import type { CartLine } from "../lib/cartApi";
import { lineIssue, cartSubtotalCents } from "../lib/cartApi";
import { CartQuantitySelect } from "./CartQuantitySelect";
import { LineOptions } from "./LineOptions";
import { ResponsiveImage } from "./ResponsiveImage";

type Props = {
  open: boolean;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLElement | null>;
  lines: CartLine[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChangeQty: (key: string, quantity: number, maxStock?: number) => void;
  onRemove: (key: string) => void;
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
        className="absolute inset-0 bg-sapphire-deep/60"
        aria-hidden="true"
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        id="cart-drawer"
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-hairline bg-linen"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-5">
          <h2 className="font-display text-2xl font-medium text-ink-900">Your bag</h2>
          <button
            ref={closeRef}
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center text-ink-900 hover:text-ink-500"
            onClick={onClose}
            aria-label="Close cart"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {loading && <p className="text-sm text-ink-500">Loading cart...</p>}
          {!loading && error && (
            <div className="border-y border-line py-4">
              <p className="text-sm text-ink-900">{error}</p>
              <button type="button" onClick={onRetry} className="text-link mt-3 text-sm">
                Try again
              </button>
            </div>
          )}
          {!loading && !error && !hasLines && (
            <div className="py-8">
              <p className="font-display text-2xl font-medium leading-snug text-ink-900">
                Your bag is waiting for something beautiful
              </p>
              <p className="mt-2 text-sm text-ink-500">Discover a ring made to be kept.</p>
              <Link to="/rings" onClick={onClose} className="btn-primary mt-6">
                Shop rings
              </Link>
            </div>
          )}
          {!loading && !error && hasLines && (
            <ul className="divide-y divide-line">
              {lines.map((line, index) => {
                const issue = lineIssue(line);
                const q = line.quote;
                const name = q?.product?.name ?? "Unavailable item";
                const max = q?.stock ?? 0;
                return (
                  <li key={line.key} className="flex gap-4 py-5">
                    <div className="aspect-square w-20 flex-shrink-0 overflow-hidden bg-mist">
                      {q?.image ? (
                        <ResponsiveImage
                          src={q.image.url}
                          alt={q.image.altText}
                          width={80}
                          height={80}
                          sizes="80px"
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          {q?.product ? (
                            <Link
                              to={`/rings/${q.product.slug}`}
                              onClick={onClose}
                              className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink-900 hover:text-ink-500"
                            >
                              {name}
                            </Link>
                          ) : (
                            <p className="text-sm font-medium text-ink-900">{name}</p>
                          )}
                          <p className="mt-1 text-xs text-ink-500">
                            {q ? `Size ${q.ringSize}` : `Variant #${line.variantId}`}
                          </p>
                          <LineOptions
                            options={q?.selectedOptions ?? []}
                            engravingText={q?.engravingText ?? line.item.engravingText}
                          />
                        </div>
                        <p className="whitespace-nowrap text-sm text-ink-900">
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
                          <label htmlFor={`drawer-qty-${index}`} className="sr-only">
                            Quantity for {name}
                          </label>
                          <CartQuantitySelect
                            id={`drawer-qty-${index}`}
                            value={line.quantity}
                            stock={max}
                            disabled={!q || !q.available}
                            onChange={(quantity) => onChangeQty(line.key, quantity, max > 0 ? max : undefined)}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemove(line.key)}
                          className="min-h-[44px] text-xs uppercase tracking-[0.16em] text-ink-500 underline underline-offset-4 hover:text-ink-900"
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
          <div className="space-y-4 border-t border-line px-5 py-5">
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
              className={`w-full ${hasIssues ? "pointer-events-none bg-mist text-ink-500" : "btn-primary"}`}
              aria-disabled={hasIssues}
            >
              Checkout
            </Link>
            <Link to="/cart" onClick={onClose} className="btn-secondary w-full">
              View cart
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

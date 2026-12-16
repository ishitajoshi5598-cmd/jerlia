import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Layout } from "../components/Layout";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { CART_UPDATED_EVENT, readCart, removeCartItem, setCartItemQuantity } from "../lib/cart";
import { fetchCartQuote, mergeCartWithQuote, cartSubtotalCents, lineIssue, type CartLine } from "../lib/cartApi";
import { formatPriceCents } from "../lib/format";

export function CartPage() {
  useDocumentTitle("Cart | Jerlia");
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const cart = readCart();
    if (cart.length === 0) {
      setLines([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const quotes = await fetchCartQuote(cart.map((c) => c.variantId));
      setLines(mergeCartWithQuote(cart, quotes));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load cart.");
      setLines(cart.map((c) => ({ variantId: c.variantId, quantity: c.quantity, quote: null })));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onUpdate = () => { void load(); };
    window.addEventListener(CART_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [load]);

  function changeQty(variantId: number, quantity: number, maxStock?: number) {
    setCartItemQuantity(variantId, quantity, maxStock);
  }
  function remove(variantId: number) {
    removeCartItem(variantId);
  }

  const subtotal = cartSubtotalCents(lines);
  const hasLines = lines.length > 0;
  const hasIssues = lines.some((l) => lineIssue(l) !== null);

  return (
    <Layout>
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">Your selection</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">Cart</h1>

        {loading && <p className="mt-8 text-sm text-ink-700">Loading your cart...</p>}

        {!loading && error && (
          <div className="mt-8 border border-line bg-ivory-100 p-6 max-w-2xl">
            <p className="text-sm text-ink-900">{error}</p>
            <button type="button" onClick={() => void load()} className="mt-3 text-sm text-emerald-800 underline underline-offset-4">
              Try again
            </button>
          </div>
        )}

        {!loading && !error && !hasLines && (
          <div className="mt-8 max-w-2xl">
            <p className="text-base leading-8 text-ink-700">Your cart is empty.</p>
            <div className="mt-8">
              <Link to="/rings" className="inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700">
                Browse rings
              </Link>
            </div>
          </div>
        )}

        {!loading && !error && hasLines && (
          <div className="mt-10 grid gap-10 lg:grid-cols-12">
            <section className="lg:col-span-8" aria-label="Cart items">
              <ul className="divide-y divide-line border-y border-line">
                {lines.map((line) => {
                  const issue = lineIssue(line);
                  const q = line.quote;
                  const name = q?.product.name ?? "Unavailable item";
                  const max = q?.stock ?? 0;
                  return (
                    <li key={line.variantId} className="py-6 flex gap-5">
                      <div className="w-28 h-32 bg-ivory-100 border border-line flex-shrink-0 overflow-hidden">
                        {q?.image ? (
                          <img src={q.image.url} alt={q.image.altText} className="w-full h-full object-cover" loading="lazy" />
                        ) : null}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            {q ? (
                              <Link to={`/rings/${q.product.slug}`} className="font-serif text-2xl text-ink-900 hover:text-emerald-800">
                                {name}
                              </Link>
                            ) : (
                              <p className="font-serif text-2xl text-ink-900">{name}</p>
                            )}
                            <p className="mt-1 text-sm text-ink-700">
                              {q ? `Size ${q.ringSize}` : `Variant #${line.variantId}`}
                            </p>
                            {q && <p className="mt-1 text-sm text-ink-500">{formatPriceCents(q.unitPriceCents)} each</p>}
                          </div>
                          <p className="text-base text-ink-900 whitespace-nowrap">
                            {q ? formatPriceCents(q.unitPriceCents * line.quantity) : "—"}
                          </p>
                        </div>

                        {issue && <p className="mt-3 text-sm text-red-800" role="status">{issue}</p>}

                        <div className="mt-4 flex items-center gap-5">
                          <div>
                            <label htmlFor={`qty-${line.variantId}`} className="sr-only">Quantity for {name}</label>
                            <select
                              id={`qty-${line.variantId}`}
                              value={line.quantity}
                              onChange={(e) => changeQty(line.variantId, Number(e.target.value), max > 0 ? max : undefined)}
                              className="border border-line bg-ivory-50 px-3 py-2 text-sm text-ink-900"
                              disabled={!q || !q.available}
                            >
                              {Array.from({ length: Math.max(1, Math.min(Math.max(max, line.quantity), 10)) }, (_, i) => i + 1).map((n) => (
                                <option key={n} value={n}>{n}</option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() => remove(line.variantId)}
                            className="text-sm text-ink-700 underline underline-offset-4 hover:text-ink-900"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <aside className="lg:col-span-4" aria-label="Order summary">
              <div className="border border-line bg-ivory-100 p-6">
                <h2 className="font-serif text-2xl text-ink-900">Summary</h2>
                <dl className="mt-6 space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-700">Subtotal</dt>
                    <dd className="text-ink-900">{formatPriceCents(subtotal)}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-700">Shipping</dt>
                    <dd className="text-ink-500">To be confirmed</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-700">Tax</dt>
                    <dd className="text-ink-500">To be confirmed</dd>
                  </div>
                </dl>
                <div className="mt-6 border-t border-line pt-4 flex items-center justify-between">
                  <span className="text-sm text-ink-900">Total</span>
                  <span className="text-base text-ink-900">{formatPriceCents(subtotal)}</span>
                </div>
                <p className="mt-3 text-xs text-ink-500">Shipping and tax are confirmed before dispatch. Payment is cash on delivery.</p>

                {hasIssues && (
                  <p className="mt-4 text-sm text-red-800" role="status">
                    Some items need attention before checkout. Please update quantities or remove unavailable items.
                  </p>
                )}

                {hasIssues ? (
                  <span className="mt-6 w-full inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-ivory-200 text-ink-500 cursor-not-allowed" aria-disabled="true">
                    Checkout
                  </span>
                ) : (
                  <Link
                    to="/checkout"
                    className="mt-6 w-full inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700"
                  >
                    Checkout
                  </Link>
                )}

                <Link to="/rings" className="mt-4 block text-center text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700">
                  Continue shopping
                </Link>
              </div>
            </aside>
          </div>
        )}
      </main>
    </Layout>
  );
}

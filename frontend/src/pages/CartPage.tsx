import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Layout } from "../components/Layout";
import { LineFigure } from "../components/graphics/LineFigure";
import { CartQuantitySelect } from "../components/CartQuantitySelect";
import { ResponsiveImage } from "../components/ResponsiveImage";
import { LineOptions } from "../components/LineOptions";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import {
  CART_UPDATED_EVENT,
  lineKey,
  readCart,
  removeCartItem,
  setCartItemQuantity,
} from "../lib/cart";
import {
  fetchCartQuote,
  mergeCartWithQuote,
  cartSubtotalCents,
  lineIssue,
  type CartLine,
} from "../lib/cartApi";
import { formatPriceCents } from "../lib/format";
import { describeSize, productPath } from "../lib/categories";

export function CartPage() {
  useDocumentTitle("Cart | Jerlia", { noindex: true });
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
      const quotes = await fetchCartQuote(cart);
      setLines(mergeCartWithQuote(cart, quotes));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load cart.");
      setLines(
        cart.map((item) => ({
          key: lineKey(item),
          item,
          variantId: item.variantId,
          quantity: item.quantity,
          quote: null,
        })),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onUpdate = () => {
      void load();
    };
    window.addEventListener(CART_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [load]);

  function changeQty(key: string, quantity: number, maxStock?: number) {
    setCartItemQuantity(key, quantity, maxStock);
  }
  function remove(key: string) {
    removeCartItem(key);
  }

  const subtotal = cartSubtotalCents(lines);
  const hasLines = lines.length > 0;
  const hasIssues = lines.some((l) => lineIssue(l) !== null);

  return (
    <Layout>
      <main className="container-page py-12 md:py-20">
        <h1 className="font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">
          Your bag
        </h1>

        {loading && <p className="mt-8 text-sm text-stone">Loading your cart…</p>}

        {!loading && error && (
          <div className="mt-8 max-w-2xl border-y border-line py-6">
            <p className="text-sm text-midnight">{error}</p>
            <button type="button" onClick={() => void load()} className="text-link mt-3 text-sm">
              Try again
            </button>
          </div>
        )}

        {!loading && !error && !hasLines && (
          <section
            className="mt-8 grid items-center gap-x-12 border-y border-line py-10 md:grid-cols-2"
            aria-labelledby="empty-bag-heading"
          >
            <LineFigure
              name="basket"
              label="Line drawing of an empty wire basket."
              className="mx-auto max-w-[380px]"
            />
            <div>
              <h2
                id="empty-bag-heading"
                className="max-w-xl font-display text-3xl leading-tight text-midnight md:text-4xl"
              >
                Your bag is empty
              </h2>
              <p className="mt-3 max-w-xl text-base leading-7 text-stone">
                Browse rings, wedding rings, necklaces and earrings. Each piece ships insured to
                the USA.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link to="/rings" className="btn-primary">
                  Shop rings
                </Link>
                <Link to="/wedding-rings" className="btn-secondary">
                  Shop wedding rings
                </Link>
                <Link to="/necklaces" className="btn-secondary">
                  Shop necklaces
                </Link>
                <Link to="/earrings" className="btn-secondary">
                  Shop earrings
                </Link>
              </div>
            </div>
          </section>
        )}

        {!loading && !error && hasLines && (
          <div className="mt-10 grid gap-12 lg:grid-cols-12 lg:gap-16">
            <section className="lg:col-span-8" aria-label="Cart items">
              <ul className="divide-y divide-line border-y border-line">
                {lines.map((line, index) => {
                  const issue = lineIssue(line);
                  const q = line.quote;
                  const name = q?.product?.name ?? "Unavailable item";
                  const max = q?.stock ?? 0;
                  const sizeLine = q
                    ? (describeSize(q.sizeType, q.ringSize) ?? `Variant #${line.variantId}`)
                    : `Variant #${line.variantId}`;
                  return (
                    <li key={line.key} className="flex gap-5 py-6">
                      <div className="aspect-square w-24 flex-shrink-0 overflow-hidden bg-mist sm:w-32">
                        {q?.image ? (
                          <ResponsiveImage
                            src={q.image.url}
                            alt={q.image.altText}
                            width={128}
                            height={128}
                            sizes="(min-width: 640px) 128px, 96px"
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            {q?.product && !issue ? (
                              <Link
                                to={productPath(q.categorySlug, q.product.slug)}
                                className="inline-flex min-h-[44px] items-center text-sm font-medium text-midnight hover:text-stone"
                              >
                                {name}
                              </Link>
                            ) : (
                              <p className="text-sm font-medium text-midnight">{name}</p>
                            )}
                            <p className="mt-1 text-sm text-stone">{sizeLine}</p>
                            {q?.sizeType === "RING" && line.item.sizeToConfirm ? (
                              <p className="mt-1 text-sm text-stone">
                                We will contact you to confirm the ring size.
                              </p>
                            ) : null}
                            <LineOptions
                              options={q?.selectedOptions ?? []}
                              engravingText={q?.engravingText ?? line.item.engravingText}
                            />
                            {q && (
                              <p className="mt-1 text-xs text-stone">
                                {formatPriceCents(q.unitPriceCents)} each
                              </p>
                            )}
                          </div>
                          <p className="whitespace-nowrap text-sm tabular-nums text-midnight">
                            {q ? formatPriceCents(q.unitPriceCents * line.quantity) : "—"}
                          </p>
                        </div>

                        {issue && (
                          <p className="mt-3 text-sm text-danger" role="status">
                            {issue}
                          </p>
                        )}

                        <div className="mt-4 flex items-center gap-5">
                          <div>
                            <label htmlFor={`qty-${index}`} className="sr-only">
                              Quantity for {name}
                            </label>
                            <CartQuantitySelect
                              id={`qty-${index}`}
                              value={line.quantity}
                              stock={max}
                              disabled={!q || !q.available}
                              onChange={(quantity) =>
                                changeQty(line.key, quantity, max > 0 ? max : undefined)
                              }
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => remove(line.key)}
                            className="min-h-[44px] text-sm text-stone underline underline-offset-4 hover:text-midnight"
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
              <div className="border-t border-line pt-6 lg:sticky lg:top-24">
                <h2 className="text-sm font-medium text-midnight">Summary</h2>
                <dl className="mt-6 space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-stone">Subtotal</dt>
                    <dd className="text-midnight tabular-nums">{formatPriceCents(subtotal)}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-stone">Shipping</dt>
                    <dd className="text-stone">To be confirmed</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-stone">Tax</dt>
                    <dd className="text-stone">To be confirmed</dd>
                  </div>
                </dl>
                <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
                  <span className="text-sm text-midnight">Total</span>
                  <span className="text-base text-midnight tabular-nums">{formatPriceCents(subtotal)}</span>
                </div>
                <p className="mt-3 text-xs leading-5 text-stone">
                  Shipping and US import duties are calculated at checkout. Payment is online via
                  Razorpay.
                </p>

                {hasIssues && (
                  <p className="mt-4 text-sm text-danger" role="status">
                    Some items need attention before checkout. Please update quantities or remove
                    unavailable items.
                  </p>
                )}

                {hasIssues ? (
                  <span
                    className="mt-6 inline-flex min-h-[48px] w-full cursor-not-allowed items-center justify-center bg-mist px-7 py-3 text-sm font-medium text-stone"
                    aria-disabled="true"
                  >
                    Checkout
                  </span>
                ) : (
                  <Link to="/checkout" className="btn-primary mt-6 w-full">
                    Checkout
                  </Link>
                )}

                <Link
                  to="/rings"
                  className="text-link mt-4 flex min-h-[44px] w-full items-center justify-center text-sm"
                >
                  Continue exploring
                </Link>
              </div>
            </aside>
          </div>
        )}
      </main>
    </Layout>
  );
}

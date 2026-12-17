import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Layout } from "../components/Layout";
import { Button } from "../components/Button";
import { ProductCard } from "../components/ProductCard";
import { ErrorState } from "../components/ErrorState";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { API_BASE } from "../lib/apiBase";
import { formatPriceCents } from "../lib/format";
import { formatEnumLabel, formatMetal, formatStone } from "../lib/catalog";
import { addToCart, readCart } from "../lib/cart";
import type { Product } from "../lib/types";

type DetailResponse = { product: Product & { relatedRings: Product[] } };

function RingSizeGuideModal({
  open,
  onClose,
  returnFocusRef,
}: {
  open: boolean;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      // basic focus trap
      if (e.key === "Tab") {
        const root = document.getElementById("size-guide-modal");
        if (!root) return;
        const focusables = Array.from(
          root.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")
        ).filter((el) => !el.hasAttribute("disabled"));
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

  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) {
      returnFocusRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open, returnFocusRef]);

  if (!open) return null;

  const rows = [
    { size: "5", mm: "49.3 mm" },
    { size: "6", mm: "51.9 mm" },
    { size: "7", mm: "54.4 mm" },
    { size: "8", mm: "57.0 mm" },
    { size: "9", mm: "59.5 mm" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" role="dialog" aria-modal="true" aria-labelledby="size-guide-title">
      <button type="button" className="absolute inset-0 bg-ink-900/30" aria-label="Close ring size guide" onClick={onClose} />
      <div id="size-guide-modal" className="relative w-full max-w-lg border border-line bg-ivory-50 p-6 md:p-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs tracking-wideish uppercase text-ink-500">Guide</p>
            <h2 id="size-guide-title" className="mt-2 font-serif text-3xl text-ink-900">Ring size guide</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 -mt-1 text-ink-900 hover:text-emerald-800"
            aria-label="Close ring size guide"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="mt-4 text-sm leading-7 text-ink-700">
          Measure a ring you already own that fits the intended finger, or measure your finger at the end of the day when it is warm.
          If you are between sizes, we generally recommend choosing the larger size for comfort.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <caption className="sr-only">US ring sizes and inside circumference</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="py-3 pr-4 font-medium text-ink-900">US size</th>
                <th scope="col" className="py-3 font-medium text-ink-900">Inside circumference</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.size} className="border-b border-line">
                  <td className="py-3 pr-4 text-ink-900">{r.size}</td>
                  <td className="py-3 text-ink-700">{r.mm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-5 text-xs text-ink-500">Measurements are approximate. This is a general guide.</p>
      </div>
    </div>
  );
}

export function RingDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const sizeGuideBtnRef = useRef<HTMLButtonElement | null>(null);
  const mainImageButtonRef = useRef<HTMLButtonElement | null>(null);
  const zoomWasOpen = useRef(false);
  const touchStartX = useRef<number | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(slug)}`);
      if (res.status === 404) {
        setNotFound(true);
        setData(null);
        return;
      }
      if (!res.ok) throw new Error("Unable to load this ring.");
      const json = (await res.json()) as DetailResponse;
      setData(json);
      setSelectedImage(0);
      setSelectedVariantId(null);
      setQuantity(1);
      setConfirmation(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load this ring.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const product = data?.product ?? null;

  useDocumentTitle(
    loading ? "Ring | Jerlia" : product ? `${product.name} | Jerlia` : notFound ? "Ring not found | Jerlia" : "Ring | Jerlia",
    {
      description: product?.description,
      noindex: notFound,
      canonicalPath: product ? `/rings/${product.slug}` : undefined,
    }
  );

  const variants = useMemo(() => {
    if (!product) return [];
    return [...product.variants].sort((a, b) => Number(a.ringSize) - Number(b.ringSize));
  }, [product]);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === selectedVariantId) ?? null,
    [variants, selectedVariantId]
  );

  const displayPriceCents = useMemo(() => {
    if (!product) return 0;
    const adj = selectedVariant?.priceAdjustment ?? 0;
    return product.basePrice + adj;
  }, [product, selectedVariant]);

  const maxQty = selectedVariant ? selectedVariant.stock : 0;

  useEffect(() => {
    // clamp quantity when variant changes
    if (selectedVariant) {
      setQuantity((q) => Math.min(Math.max(1, q), selectedVariant.stock));
    } else {
      setQuantity(1);
    }
  }, [selectedVariant]);

  function handleAddToCart() {
    if (!product || !selectedVariant) return;
    if (selectedVariant.stock <= 0) return;
    const before = readCart().find((i) => i.variantId === selectedVariant.id)?.quantity ?? 0;
    addToCart(selectedVariant.id, quantity, selectedVariant.stock);
    const after = readCart().find((i) => i.variantId === selectedVariant.id)?.quantity ?? before;
    if (after === before) {
      setConfirmation("You already have the maximum available quantity for this size in your cart.");
    } else {
      setConfirmation(`Added to your cart: ${product.name} (size ${selectedVariant.ringSize}).`);
    }
  }

  function openZoom(index: number) {
    setSelectedImage(index);
    setZoomOpen(true);
    setZoomed(false);
  }
  function closeZoom() {
    setZoomOpen(false);
    setZoomed(false);
  }
  function nextImage() {
    if (!product) return;
    setSelectedImage((i) => (i + 1) % product.images.length);
    setZoomed(false);
  }
  function prevImage() {
    if (!product) return;
    setSelectedImage((i) => (i - 1 + product.images.length) % product.images.length);
    setZoomed(false);
  }

  // touch swipe for gallery
  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || !product || product.images.length < 2) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 40) {
      if (delta < 0) nextImage();
      else prevImage();
    }
    touchStartX.current = null;
  }

  // keyboard for zoom dialog
  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeZoom();
      if (e.key === "ArrowRight") nextImage();
      if (e.key === "ArrowLeft") prevImage();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomOpen, product]);

  // Return focus to the image button when the zoom view closes.
  useEffect(() => {
    if (!zoomOpen && zoomWasOpen.current) {
      mainImageButtonRef.current?.focus();
    }
    zoomWasOpen.current = zoomOpen;
  }, [zoomOpen]);

  if (loading) {
    return (
      <Layout>
        <main className="container-page py-10 md:py-16" aria-busy="true">
          <p className="text-sm text-ink-500">Loading ring...</p>
          <div className="mt-8 grid gap-10 lg:grid-cols-12 animate-pulse">
            <div className="lg:col-span-7">
              <div className="aspect-[4/5] bg-ivory-200 border border-line" />
              <div className="mt-4 grid grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => <div key={i} className="aspect-square bg-ivory-200 border border-line" />)}
              </div>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <div className="h-4 w-24 bg-ivory-200" />
              <div className="h-10 w-3/4 bg-ivory-200" />
              <div className="h-5 w-20 bg-ivory-200" />
              <div className="h-24 w-full bg-ivory-200" />
            </div>
          </div>
        </main>
      </Layout>
    );
  }

  if (notFound) {
    return (
      <Layout>
        <main className="container-page py-14 md:py-20">
          <p className="text-xs tracking-wideish uppercase text-ink-500">Rings</p>
          <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">Ring not found</h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-ink-700">
            We couldn’t find the ring you were looking for. It may have been moved or is no longer available.
          </p>
          <div className="mt-10">
            <Link to="/rings" className="inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700">
              Browse all rings
            </Link>
          </div>
        </main>
      </Layout>
    );
  }

  if (error || !product) {
    return (
      <Layout>
        <main className="container-page py-14 md:py-20">
          <ErrorState title="Unable to load ring" message={error || "Something went wrong."} onRetry={load} />
          <div className="mt-8">
            <Link to="/rings" className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700">Back to rings</Link>
          </div>
        </main>
      </Layout>
    );
  }

  const images = product.images.length > 0 ? product.images : [{ url: "/images/rings/aurora-solitaire-diamond-ring-1.svg", altText: product.name, sortOrder: 1 }];
  const currentImage = images[Math.min(selectedImage, images.length - 1)];
  const related = (data?.product.relatedRings ?? []).slice(0, 4);

  return (
    <Layout>
      <main className="container-page py-8 md:py-12">
        <nav aria-label="Breadcrumb" className="text-sm text-ink-500">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link to="/" className="hover:text-emerald-800">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link to="/rings" className="hover:text-emerald-800">Rings</Link></li>
            <li aria-hidden="true">/</li>
            <li className="text-ink-900" aria-current="page">{product.name}</li>
          </ol>
        </nav>

        <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Gallery */}
          <div className="lg:col-span-7">
            <div
              className="border border-line bg-ivory-100 aspect-[4/5] overflow-hidden relative"
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              <button
                ref={mainImageButtonRef}
                type="button"
                className="w-full h-full cursor-zoom-in"
                onClick={() => openZoom(Math.min(selectedImage, images.length - 1))}
                aria-label={`Zoom image: ${currentImage.altText}`}
              >
                <img
                  src={currentImage.url}
                  alt={currentImage.altText}
                  className="h-full w-full object-cover"
                  decoding="async"
                />
              </button>
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevImage}
                    className="absolute left-3 top-1/2 -translate-y-1/2 bg-ivory-50/90 border border-line p-3 text-ink-900 hover:bg-ivory-50"
                    aria-label="Previous image"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                  </button>
                  <button
                    type="button"
                    onClick={nextImage}
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-ivory-50/90 border border-line p-3 text-ink-900 hover:bg-ivory-50"
                    aria-label="Next image"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="mt-4 grid grid-cols-4 sm:grid-cols-5 gap-3" aria-label="Product images">
                {images.map((img, idx) => (
                  <button
                    key={`${img.url}-${idx}`}
                    type="button"
                    onClick={() => { setSelectedImage(idx); setZoomed(false); }}
                    className={`aspect-square border overflow-hidden bg-ivory-100 ${idx === selectedImage ? "border-emerald-800" : "border-line hover:border-ink-500"}`}
                    aria-label={`Show image ${idx + 1}: ${img.altText}`}
                    aria-pressed={idx === selectedImage}
                  >
                    <img src={img.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-ink-500">Tap image to zoom. Use arrow keys in zoom view to browse.</p>
          </div>

          {/* Details */}
          <div className="lg:col-span-5">
            <p className="text-xs tracking-wideish uppercase text-ink-500">
              {formatMetal(product.metal)}
              {product.stone !== "NONE" && (
                <>
                  {" "}<span aria-hidden="true">/</span> {formatStone(product.stone)}
                </>
              )}
            </p>
            <h1 className="mt-3 font-serif text-4xl md:text-5xl text-ink-900 leading-tight">{product.name}</h1>
            <p className="mt-4 text-lg text-ink-900" aria-live="polite">
              {formatPriceCents(displayPriceCents)}
              {selectedVariant?.priceAdjustment ? (
                <span className="ml-2 text-sm text-ink-500">(includes size adjustment)</span>
              ) : null}
            </p>

            <p className="mt-6 text-base leading-8 text-ink-700">{product.description}</p>

            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-6 text-sm">
              <div>
                <dt className="text-ink-500">Metal</dt>
                <dd className="mt-1 text-ink-900">{formatMetal(product.metal)}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Purity</dt>
                <dd className="mt-1 text-ink-900">{product.purity}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Stone</dt>
                <dd className="mt-1 text-ink-900">{formatStone(product.stone)}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Weight</dt>
                <dd className="mt-1 text-ink-900">{product.weightGrams} g</dd>
              </div>
              <div>
                <dt className="text-ink-500">Style</dt>
                <dd className="mt-1 text-ink-900">{formatEnumLabel(product.style)}</dd>
              </div>
            </dl>

            {/* Size selector */}
            <div className="mt-8">
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-ink-900" id="size-label">Size</p>
                <button
                  ref={sizeGuideBtnRef}
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
                >
                  Ring size guide
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-3" role="radiogroup" aria-labelledby="size-label">
                {variants.map((v) => {
                  const out = v.stock <= 0;
                  const selected = selectedVariantId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={out}
                      onClick={() => { setSelectedVariantId(v.id); setConfirmation(null); }}
                      className={`min-w-[52px] px-4 py-3 text-sm border transition-colors ${
                        selected
                          ? "border-emerald-800 bg-emerald-800 text-ivory-50"
                          : out
                            ? "border-line bg-ivory-100 text-ink-500 line-through decoration-ink-500 opacity-60 cursor-not-allowed"
                            : "border-line text-ink-900 hover:border-ink-900 bg-ivory-50"
                      }`}
                      aria-label={`Size ${v.ringSize}${out ? ", out of stock" : ""}`}
                      title={out ? `Size ${v.ringSize} (Out of stock)` : `Size ${v.ringSize}`}
                    >
                      {v.ringSize}
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-ink-500 min-h-[1.25rem]" aria-live="polite">
                {selectedVariant
                  ? selectedVariant.stock > 0
                    ? `Size ${selectedVariant.ringSize} selected.`
                    : `Size ${selectedVariant.ringSize} is out of stock.`
                  : "Please select a size."}
              </p>
            </div>

            {/* Quantity + Add to cart */}
            <div className="mt-8 flex flex-col sm:flex-row gap-4 sm:items-end">
              <div>
                <label htmlFor="quantity" className="block text-sm text-ink-900">Quantity</label>
                <select
                  id="quantity"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  disabled={!selectedVariant || maxQty <= 0}
                  className="mt-2 border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900 min-w-[96px] disabled:opacity-50"
                >
                  {Array.from({ length: Math.max(1, Math.min(maxQty || 1, 10)) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <Button
                type="button"
                onClick={handleAddToCart}
                disabled={!selectedVariant || (selectedVariant?.stock ?? 0) <= 0}
                className="sm:flex-1"
              >
                Add to cart
              </Button>
            </div>

            {confirmation && (
              <div className="mt-5 border border-line bg-emerald-50 px-4 py-4 text-sm text-ink-900" role="status" aria-live="polite">
                {confirmation}{" "}
                <Link to="/cart" className="text-emerald-800 underline underline-offset-4 hover:text-emerald-700">View cart</Link>
              </div>
            )}

            {!selectedVariant && (
              <p className="mt-4 text-sm text-ink-500">Select a size to add this ring to your cart.</p>
            )}
          </div>
        </div>

        {/* Related rings */}
        {related.length > 0 && (
          <section className="mt-20 border-t border-line pt-14" aria-labelledby="related-heading">
            <div className="flex items-end justify-between gap-6">
              <div>
                <p className="text-xs tracking-wideish uppercase text-ink-500">You may also like</p>
                <h2 id="related-heading" className="mt-3 font-serif text-3xl md:text-4xl text-ink-900">Related rings</h2>
              </div>
              <Link to="/rings" className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700 hidden sm:inline">
                View all rings
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12">
              {related.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        )}
      </main>

      <RingSizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        returnFocusRef={sizeGuideBtnRef}
      />

      {/* Zoom / lightbox */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink-900/90 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={`Image zoom: ${currentImage.altText}`}
        >
          <div className="flex items-center justify-between px-4 md:px-6 py-4 text-ivory-50">
            <p className="text-sm">
              {product.name} <span className="text-ivory-50/70">— Image {Math.min(selectedImage, images.length - 1) + 1} of {images.length}</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="px-3 py-2 text-sm border border-ivory-50/40 hover:border-ivory-50"
                aria-pressed={zoomed}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
              >
                {zoomed ? "Zoom out" : "Zoom in"}
              </button>
              <button
                type="button"
                onClick={closeZoom}
                className="p-2 hover:text-ivory-200"
                aria-label="Close zoom"
                autoFocus
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
          </div>
          <div
            className="flex-1 overflow-auto flex items-center justify-center px-4 pb-6"
            onTouchStart={onTouchStart}
            onTouchEnd={(e) => {
              // only swipe when not zoomed
              if (!zoomed) onTouchEnd(e);
            }}
          >
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className={`${zoomed ? "cursor-zoom-out" : "cursor-zoom-in"} max-w-full`}
              aria-label={zoomed ? "Zoom out" : "Zoom in"}
            >
              <img
                src={currentImage.url}
                alt={currentImage.altText}
                className={zoomed ? "max-w-none w-[min(1400px,160vw)] h-auto" : "max-h-[78vh] w-auto max-w-full"}
                draggable={false}
              />
            </button>
          </div>
          {images.length > 1 && (
            <div className="flex items-center justify-center gap-4 pb-6">
              <button type="button" onClick={prevImage} className="px-4 py-3 text-sm border border-ivory-50/40 text-ivory-50 hover:border-ivory-50" aria-label="Previous image">Previous</button>
              <button type="button" onClick={nextImage} className="px-4 py-3 text-sm border border-ivory-50/40 text-ivory-50 hover:border-ivory-50" aria-label="Next image">Next</button>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}









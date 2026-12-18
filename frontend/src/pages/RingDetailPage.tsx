import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Layout } from "../components/Layout";
import { Button } from "../components/Button";
import { LinkButton } from "../components/LinkButton";
import { ProductCard } from "../components/ProductCard";
import { ErrorState } from "../components/ErrorState";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { API_BASE } from "../lib/apiBase";
import { formatPriceCents } from "../lib/format";
import { formatEnumLabel, formatMetal, formatShape, formatStone } from "../lib/catalog";
import { addToCart, readCart } from "../lib/cart";
import { fetchStoreSettings, type StoreSettings } from "../lib/checkoutApi";
import { useReveal } from "../lib/useReveal";
import type { Product } from "../lib/types";

type DetailResponse = { product: Product & { relatedRings: Product[] } };

const METAL_DOTS = [
  { value: "YELLOW_GOLD", background: "linear-gradient(135deg, #f4e3ad, #b8955a)" },
  { value: "WHITE_GOLD", background: "linear-gradient(135deg, #fafaf8, #b9bcc2)" },
  { value: "ROSE_GOLD", background: "linear-gradient(135deg, #f5c9bc, #c98b7a)" },
  { value: "PLATINUM", background: "linear-gradient(135deg, #eef0f2, #a8adb5)" },
  { value: "SILVER", background: "linear-gradient(135deg, #f4f5f6, #b7bcc2)" },
];

const TABS = [
  { id: "story", label: "The story" },
  { id: "details", label: "Details" },
  { id: "care", label: "Care" },
  { id: "shipping", label: "Shipping & duties" },
] as const;

type TabId = (typeof TABS)[number]["id"];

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
      <button type="button" className="absolute inset-0 bg-ink-900/40" aria-label="Close ring size guide" onClick={onClose} />
      <div id="size-guide-modal" className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto border border-line bg-paper p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="label-caps">Guide</p>
            <h2 id="size-guide-title" className="mt-2 font-serif text-3xl font-medium text-ink-900">Ring size guide</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center text-ink-900 hover:text-ink-500"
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
          <table className="w-full border-collapse text-sm">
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
                  <td className="py-3 text-ink-500">{r.mm}</td>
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
  const [activeTab, setActiveTab] = useState<TabId>("story");
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const mainAddRef = useRef<HTMLDivElement | null>(null);
  const sizeGuideBtnRef = useRef<HTMLButtonElement | null>(null);
  const mainImageButtonRef = useRef<HTMLButtonElement | null>(null);
  const zoomWasOpen = useRef(false);
  const touchStartX = useRef<number | null>(null);
  const relatedReveal = useReveal<HTMLDivElement>();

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
      setActiveTab("story");
      setShowStickyBar(false);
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

  useEffect(() => {
    let cancelled = false;
    fetchStoreSettings()
      .then((s) => {
        if (!cancelled) {
          setSettings(s);
          setSettingsError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setSettingsError(true);
      })
      .finally(() => {
        if (!cancelled) setSettingsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
  const productId = product?.id ?? null;

  useEffect(() => {
    // clamp quantity when variant changes
    if (selectedVariant) {
      setQuantity((q) => Math.min(Math.max(1, q), selectedVariant.stock));
    } else {
      setQuantity(1);
    }
  }, [selectedVariant]);

  // Show the slim mobile add-to-bag bar once the main button scrolls above the viewport.
  useEffect(() => {
    if (productId === null) {
      setShowStickyBar(false);
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = mainAddRef.current;
      if (!el) {
        setShowStickyBar(false);
        return;
      }
      setShowStickyBar(el.getBoundingClientRect().bottom < 0);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [productId]);

  function handleAddToCart() {
    if (!product || !selectedVariant) return;
    if (selectedVariant.stock <= 0) return;
    const before = readCart().find((i) => i.variantId === selectedVariant.id)?.quantity ?? 0;
    addToCart(selectedVariant.id, quantity, selectedVariant.stock);
    const after = readCart().find((i) => i.variantId === selectedVariant.id)?.quantity ?? before;
    if (after === before) {
      setConfirmation("You already have the maximum available quantity for this size in your bag.");
    } else {
      setConfirmation(`Added to your bag: ${product.name} (size ${selectedVariant.ringSize}).`);
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, current: TabId) {
    const index = TABS.findIndex((tab) => tab.id === current);
    let nextIndex = index;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = TABS.length - 1;
    else return;
    e.preventDefault();
    const next = TABS[nextIndex];
    setActiveTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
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
          <div className="mt-8 grid animate-pulse gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="aspect-square bg-ivory-100" />
              <div className="mt-3 grid grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => <div key={i} className="aspect-square bg-ivory-100" />)}
              </div>
            </div>
            <div className="space-y-4 lg:col-span-5">
              <div className="h-3 w-24 bg-ivory-100" />
              <div className="h-10 w-3/4 bg-ivory-100" />
              <div className="h-5 w-20 bg-ivory-100" />
              <div className="h-24 w-full bg-ivory-100" />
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
          <p className="label-caps">Rings</p>
          <h1 className="mt-4 font-serif text-5xl font-medium leading-[1.02] text-ink-900 md:text-6xl">
            We couldn&rsquo;t find that ring
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-ink-700">
            It may have been moved or is no longer in the collection. Explore the rest of the
            collection to find something you love.
          </p>
          <div className="mt-10">
            <LinkButton to="/rings">Explore rings</LinkButton>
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
            <Link to="/rings" className="text-link text-sm">Back to rings</Link>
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
      <main className="container-page pt-8 pb-24 md:pt-12 md:pb-24 lg:pb-12">
        <nav aria-label="Breadcrumb" className="text-xs text-ink-500">
          <ol className="flex flex-wrap items-center gap-2">
            <li><Link to="/" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-1 hover:text-ink-900">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link to="/rings" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-1 hover:text-ink-900">Rings</Link></li>
            <li aria-hidden="true">/</li>
            <li className="text-ink-900" aria-current="page">{product.name}</li>
          </ol>
        </nav>

        <div className="mt-6 grid gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Gallery */}
          <div className="lg:col-span-7">
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-4">
              {images.length > 1 && (
                <div
                  className="grid grid-cols-4 gap-2 sm:flex sm:w-20 sm:shrink-0 sm:flex-col sm:gap-3"
                  aria-label="Product images"
                >
                  {images.map((img, idx) => (
                    <button
                      key={`${img.url}-${idx}`}
                      type="button"
                      onClick={() => { setSelectedImage(idx); setZoomed(false); }}
                      className={`aspect-square min-h-[44px] overflow-hidden border bg-ivory-50 ${
                        idx === selectedImage ? "border-ink-900" : "border-transparent hover:border-line"
                      }`}
                      aria-label={`Show image ${idx + 1}: ${img.altText}`}
                      aria-pressed={idx === selectedImage}
                    >
                      <img src={img.url} alt="" width={1200} height={1200} className="h-full w-full object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div
                  className="detail-zoom relative aspect-square overflow-hidden bg-ivory-50"
                  onTouchStart={onTouchStart}
                  onTouchEnd={onTouchEnd}
                >
                  <button
                    ref={mainImageButtonRef}
                    type="button"
                    className="h-full w-full cursor-zoom-in"
                    onClick={() => openZoom(Math.min(selectedImage, images.length - 1))}
                    aria-label={`Zoom image: ${currentImage.altText}`}
                  >
                    <img
                      src={currentImage.url}
                      alt={currentImage.altText}
                      width={1200}
                      height={1200}
                      className="h-full w-full object-cover"
                      decoding="async"
                    />
                  </button>
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={prevImage}
                        className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-line bg-paper/90 text-ink-900 hover:bg-paper"
                        aria-label="Previous image"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                      </button>
                      <button
                        type="button"
                        onClick={nextImage}
                        className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-line bg-paper/90 text-ink-900 hover:bg-paper"
                        aria-label="Next image"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                      </button>
                    </>
                  )}
                </div>
                <p className="mt-3 text-xs text-ink-500">Tap image to zoom. Use arrow keys in zoom view to browse.</p>
              </div>
            </div>
          </div>

          {/* Details */}
          <div className="lg:col-span-5">
            <p className="inline-flex items-center bg-ink-900 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-gold">
              The collection
            </p>
            <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.02] tracking-[-0.01em] text-ink-900 md:text-5xl">
              {product.name}
            </h1>
            <p className="mt-4 text-lg text-ink-900" aria-live="polite">
              {formatPriceCents(displayPriceCents)}
              {selectedVariant?.priceAdjustment ? (
                <span className="ml-2 text-sm text-ink-500">(includes size adjustment)</span>
              ) : null}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5" role="img" aria-label={`Metal: ${formatMetal(product.metal)}`}>
                {METAL_DOTS.map((dot) => (
                  <span
                    key={dot.value}
                    className={`h-3.5 w-3.5 rounded-full border ${
                      dot.value === product.metal
                        ? "border-ink-900 ring-2 ring-gold ring-offset-2 ring-offset-paper"
                        : "border-line opacity-30"
                    }`}
                    style={{ background: dot.background }}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <span className="text-xs uppercase tracking-[0.14em] text-ink-600">
                {product.purity} {formatMetal(product.metal)}
              </span>
            </div>

            {/* Size selector */}
            <div className="mt-8">
              <div className="flex items-center justify-between gap-4">
                <p className="label-caps" id="size-label">Size</p>
                <button
                  ref={sizeGuideBtnRef}
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex min-h-[44px] items-center text-[11px] font-medium uppercase tracking-wideish text-ink-900 underline underline-offset-4 hover:text-ink-500"
                >
                  Size guide
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="size-label">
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
                      className={`h-11 min-w-[48px] border px-3 text-xs font-medium uppercase tracking-wideish transition-colors ${
                        selected
                          ? "border-ink-900 bg-ink-900 text-white"
                          : out
                            ? "cursor-not-allowed border-line bg-paper text-ink-500 line-through opacity-60"
                            : "border-ink-900 bg-paper text-ink-900 hover:bg-ivory-50"
                      }`}
                      aria-label={`Size ${v.ringSize}${out ? ", out of stock" : ""}`}
                      title={out ? `Size ${v.ringSize} (Out of stock)` : `Size ${v.ringSize}`}
                    >
                      {v.ringSize}
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 min-h-[1.25rem] text-xs text-ink-500" aria-live="polite">
                {selectedVariant
                  ? selectedVariant.stock > 0
                    ? `Size ${selectedVariant.ringSize} selected.`
                    : `Size ${selectedVariant.ringSize} is out of stock.`
                  : "Please select a size."}
              </p>
            </div>

            {/* Quantity + Add to bag */}
            <div className="mt-6">
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="quantity" className="label-caps">Quantity</label>
                <select
                  id="quantity"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  disabled={!selectedVariant || maxQty <= 0}
                  className="input-base w-24 disabled:opacity-50"
                >
                  {Array.from({ length: Math.max(1, Math.min(maxQty || 1, 10)) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <div ref={mainAddRef} className="mt-6">
                <Button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!selectedVariant || (selectedVariant?.stock ?? 0) <= 0}
                  className="w-full"
                >
                  Add to bag
                </Button>
              </div>
            </div>

            {confirmation && (
              <div className="mt-5 border border-line border-l-2 border-l-gold bg-ivory-50 px-4 py-4 text-sm text-ink-900" role="status" aria-live="polite">
                {confirmation}{" "}
                <Link to="/cart" className="text-link">View bag</Link>
              </div>
            )}

            {!selectedVariant && (
              <p className="mt-4 text-sm text-ink-500">Select a size to add this ring to your bag.</p>
            )}

            {/* Tabs: story / details / care / shipping */}
            <div className="mt-8">
              <div role="tablist" aria-label="Ring information" className="flex flex-wrap gap-x-6 border-b border-line">
                {TABS.map((tab) => (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={activeTab === tab.id ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, tab.id)}
                    className="tab-btn"
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div
                id="panel-story"
                role="tabpanel"
                aria-labelledby="tab-story"
                tabIndex={0}
                hidden={activeTab !== "story"}
                className="pt-5"
              >
                <p className="whitespace-pre-line text-[15px] leading-7 text-ink-700">{product.description}</p>
              </div>

              <div
                id="panel-details"
                role="tabpanel"
                aria-labelledby="tab-details"
                tabIndex={0}
                hidden={activeTab !== "details"}
                className="pt-5"
              >
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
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
                  {product.shape ? (
                    <div>
                      <dt className="text-ink-500">Shape</dt>
                      <dd className="mt-1 text-ink-900">{formatShape(product.shape)}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-ink-500">Weight</dt>
                    <dd className="mt-1 text-ink-900">{product.weightGrams} g</dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Style</dt>
                    <dd className="mt-1 text-ink-900">{formatEnumLabel(product.style)}</dd>
                  </div>
                </dl>
              </div>

              <div
                id="panel-care"
                role="tabpanel"
                aria-labelledby="tab-care"
                tabIndex={0}
                hidden={activeTab !== "care"}
                className="pt-5"
              >
                <div className="space-y-4 text-sm leading-7 text-ink-700">
                  <p>
                    Keep your ring away from harsh chemicals, lotions and perfume, and remove it
                    before swimming, showering or exercising.
                  </p>
                  <p>
                    Store it separately in a soft pouch or box to prevent scratches. Clean gently
                    with a soft, dry cloth; for a deeper clean, use warm water with a drop of mild
                    soap and a soft brush, then dry thoroughly.
                  </p>
                </div>
              </div>

              <div
                id="panel-shipping"
                role="tabpanel"
                aria-labelledby="tab-shipping"
                tabIndex={0}
                hidden={activeTab !== "shipping"}
                className="pt-5"
              >
                {settingsLoading ? (
                  <p className="text-sm leading-7 text-ink-700">Loading shipping details...</p>
                ) : settingsError || !settings ? (
                  <div className="space-y-4 text-sm leading-7 text-ink-700">
                    <p>Shipping and import duties are calculated at checkout.</p>
                    <p>
                      See our <Link to="/shipping" className="text-link">Shipping</Link> and{" "}
                      <Link to="/returns" className="text-link">Returns</Link> pages for full details.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 text-sm leading-7 text-ink-700">
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                      <div>
                        <dt className="text-ink-500">Flat shipping fee</dt>
                        <dd className="mt-1 text-ink-900">{formatPriceCents(settings.shippingFeeCents)}</dd>
                      </div>
                      <div>
                        <dt className="text-ink-500">US import duties</dt>
                        <dd className="mt-1 text-ink-900">{settings.importDutyPercent}% of subtotal</dd>
                      </div>
                    </dl>
                    <p>
                      Shipping is a flat fee and import duties are calculated at checkout. Orders
                      are shipped insured to addresses in the United States.
                    </p>
                    <p>
                      See our <Link to="/shipping" className="text-link">Shipping</Link> and{" "}
                      <Link to="/returns" className="text-link">Returns</Link> pages for full details.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* You may also love */}
        {related.length > 0 && (
          <section className="mt-20 border-t border-line pt-12" aria-labelledby="related-heading">
            <div ref={relatedReveal.ref} className={relatedReveal.className} style={relatedReveal.style}>
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
                <h2 id="related-heading" className="font-serif text-3xl font-medium text-ink-900 md:text-4xl">
                  You may also <em className="font-normal italic">love</em>
                </h2>
                <Link to="/rings" className="inline-flex min-h-[44px] items-center gap-2 text-[11px] font-medium uppercase tracking-wideish text-ink-900 hover:underline hover:decoration-gold hover:underline-offset-4">
                  View all <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4">
                {related.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Slim sticky add-to-bag bar on phones, shown once the main button scrolls out of view */}
      {showStickyBar && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 px-4 pt-3 shadow-[0_-4px_16px_rgba(17,17,17,0.06)] backdrop-blur lg:hidden"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
          role="region"
          aria-label="Add to bag"
        >
          <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
            <p className="font-serif text-2xl font-medium text-ink-900">{formatPriceCents(displayPriceCents)}</p>
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!selectedVariant || (selectedVariant?.stock ?? 0) <= 0}
              className="btn-primary min-h-[44px] flex-1 px-5 py-2.5 text-[11px] sm:flex-none sm:min-w-[190px]"
            >
              Add to bag
            </button>
          </div>
        </div>
      )}

      <RingSizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        returnFocusRef={sizeGuideBtnRef}
      />

      {/* Zoom / lightbox */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-ink-900/95"
          role="dialog"
          aria-modal="true"
          aria-label={`Image zoom: ${currentImage.altText}`}
        >
          <div className="flex items-center justify-between px-4 py-4 text-white md:px-6">
            <p className="text-sm">
              {product.name} <span className="text-white/70">— Image {Math.min(selectedImage, images.length - 1) + 1} of {images.length}</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="min-h-[44px] border border-white/40 px-3 py-2 text-xs font-medium uppercase tracking-wideish hover:border-white"
                aria-pressed={zoomed}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
              >
                {zoomed ? "Zoom out" : "Zoom in"}
              </button>
              <button
                type="button"
                onClick={closeZoom}
                className="inline-flex h-11 w-11 items-center justify-center hover:text-white/70"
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
            className="flex flex-1 items-center justify-center overflow-auto px-4 pb-6"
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
                width={1200}
                height={1200}
                className={zoomed ? "h-auto w-[min(1400px,160vw)] max-w-none" : "max-h-[78vh] w-auto max-w-full"}
                draggable={false}
              />
            </button>
          </div>
          {images.length > 1 && (
            <div className="flex items-center justify-center gap-4 pb-6">
              <button type="button" onClick={prevImage} className="min-h-[44px] border border-white/40 px-4 py-3 text-xs font-medium uppercase tracking-wideish text-white hover:border-white" aria-label="Previous image">Previous</button>
              <button type="button" onClick={nextImage} className="min-h-[44px] border border-white/40 px-4 py-3 text-xs font-medium uppercase tracking-wideish text-white hover:border-white" aria-label="Next image">Next</button>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}

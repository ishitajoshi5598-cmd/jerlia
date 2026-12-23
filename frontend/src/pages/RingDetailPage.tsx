import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { BackLink } from "../components/BackLink";
import { ArchFrame, Ornament } from "../components/Atelier";
import { Button } from "../components/Button";
import { LinkButton } from "../components/LinkButton";
import { GalleryProductCard } from "../components/GalleryProductCard";
import { ResponsiveImage } from "../components/ResponsiveImage";
import { ErrorState } from "../components/ErrorState";
import { ShapeIcon } from "../components/ShapeIcon";
import { StyleIcon } from "../components/StyleIcon";
import { PairItWithSection, PromiseSection, TimelineSection } from "../components/RingPageSections";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { absoluteUrl, productJsonLd } from "../lib/seo";
import { fromPriceCents } from "../lib/productPrice";
import { JsonLd } from "../components/JsonLd";
import { API_BASE } from "../lib/apiBase";
import { formatPriceCents } from "../lib/format";
import { shipsByLabel } from "../lib/shipsBy";
import {
  METAL_OPTIONS,
  formatEnumLabel,
  formatMetal,
  formatShape,
  formatStone,
  metalSwatchBackground,
} from "../lib/catalog";
import { addToCart, lineKey, readCart, type SelectedOption } from "../lib/cart";
import { validateEngravingInput, ENGRAVING_MAX_LENGTH } from "../lib/engraving";
import {
  fetchStoreSettings,
  type PublicTrustItem,
  type StoreSettings,
  type TrustIcon,
} from "../lib/checkoutApi";
import type { Product, ProductOptionGroup } from "../lib/types";

type DetailResponse = { product: Product & { relatedRings: Product[] } };

const DEFAULT_TRUST_ITEMS: PublicTrustItem[] = [
  { icon: "shield", label: "Insured shipping to the USA" },
  { icon: "receipt", label: "Duties included at checkout" },
  { icon: "hand", label: "Handcrafted in India" },
  { icon: "lock", label: "Secure payment" },
];

const DEFAULT_RETURNS_LINE = "Easy returns – see our Returns policy";

function adjustmentSuffix(cents: number): string {
  if (!cents) return "";
  if (cents > 0) return ` (+${formatPriceCents(cents)})`;
  return ` (−${formatPriceCents(Math.abs(cents))})`;
}

// Default to the base-price choice (zero adjustment) when there is one so the
// first price a shopper sees matches the product's listed base price; otherwise
// fall back to the first enabled option. A carat passed in the URL wins when
// the ring offers that carat.
function defaultOptionValue(options: ProductOptionGroup["options"]): string {
  const zero = options.find((o) => o.priceAdjustment === 0);
  return (zero ?? options[0]).value;
}

function defaultOptionSelections(
  product: Product,
  requestedCarat?: string | null,
  requestedMetal?: string | null
): Record<string, string> {
  const selections: Record<string, string> = {};
  for (const group of product.optionGroups ?? []) {
    if (group.options.length === 0) continue;
    if (group.kind === "METAL_COLOUR" && requestedMetal) {
      const match = group.options.find(
        (option) =>
          option.value === requestedMetal ||
          option.label.toLowerCase() === requestedMetal.toLowerCase()
      );
      if (match) {
        selections[group.kind] = match.value;
        continue;
      }
    }
    if (group.kind === "CARAT" && requestedCarat) {
      const match = group.options.find(
        (option) => option.value === requestedCarat || option.label === requestedCarat
      );
      if (match) {
        selections[group.kind] = match.value;
        continue;
      }
    }
    selections[group.kind] = defaultOptionValue(group.options);
  }
  return selections;
}

function swatchForOption(option: { value: string; label: string }): string {
  const known =
    METAL_OPTIONS.find((metal) => metal.value === option.value) ??
    METAL_OPTIONS.find((metal) => metal.label.toLowerCase() === option.label.toLowerCase());
  return metalSwatchBackground(known?.value ?? option.value);
}

function findGroup(product: Product, kind: ProductOptionGroup["kind"]): ProductOptionGroup | null {
  const group = (product.optionGroups ?? []).find((g) => g.kind === kind && g.options.length > 0);
  return group ?? null;
}

function TrustIconSvg({ icon, className = "" }: { icon: TrustIcon; className?: string }) {
  const common = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className,
  };
  if (icon === "shield") {
    return (
      <svg {...common}>
        <path d="M12 3 5 6v5c0 4.4 2.9 8.2 7 9.5 4.1-1.3 7-5.1 7-9.5V6l-7-3Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }
  if (icon === "receipt") {
    return (
      <svg {...common}>
        <path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21V3Z" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </svg>
    );
  }
  if (icon === "hand") {
    return (
      <svg {...common}>
        <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12m0-2.5a1.5 1.5 0 0 1 3 0V12m0-1.5a1.5 1.5 0 0 1 3 0V15a5 5 0 0 1-5 5h-1.5a5 5 0 0 1-4-2L5 14.5a1.5 1.5 0 0 1 2.3-1.9L8 13Z" />
      </svg>
    );
  }
  if (icon === "lock") {
    return (
      <svg {...common}>
        <rect x="5" y="11" width="14" height="10" rx="1.5" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
    );
  }
  if (icon === "truck") {
    return (
      <svg {...common}>
        <path d="M3 6h11v10H3zM14 9h4l3 3v4h-7V9Z" />
        <circle cx="7" cy="18" r="2" />
        <circle cx="17" cy="18" r="2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="m6 4-4 5 10 11L22 9l-4-5H6Z" />
      <path d="M2 9h20M9 4l-1 5 4 11 4-11-1-5" />
    </svg>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy copy path.
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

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
      <button type="button" className="absolute inset-0 bg-olive-deep/65" aria-label="Close ring size guide" onClick={onClose} />
      <div id="size-guide-modal" className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto border border-line bg-paper p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="size-guide-title" className="font-display text-3xl font-medium text-ink-900">Ring size guide</h2>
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

function DropHintDialog({
  open,
  onClose,
  productName,
  url,
  returnFocusRef,
}: {
  open: boolean;
  onClose: () => void;
  productName: string;
  url: string;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(null);
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key === "Tab") {
        const root = document.getElementById("drop-hint-dialog");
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

  async function handleCopy() {
    const ok = await copyText(url);
    setStatus(ok ? "Link copied." : "Couldn't copy the link. Please copy it manually.");
  }

  async function handleShare() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: productName,
          text: `I thought you might love this ring: ${productName}`,
          url,
        });
        setStatus("Shared.");
      } catch (err) {
        if ((err as { name?: string } | null)?.name !== "AbortError") {
          const ok = await copyText(url);
          setStatus(ok ? "Link copied." : "Unable to share. Please copy the link manually.");
        }
      }
      return;
    }
    const ok = await copyText(url);
    setStatus(
      ok
        ? "Sharing isn't supported on this device — link copied instead."
        : "Sharing isn't supported on this device."
    );
  }

  const subject = `A ring from Jerlia: ${productName}`;
  const body = `I thought you might love this ring: ${url}`;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" role="dialog" aria-modal="true" aria-labelledby="drop-hint-title">
      <button type="button" className="absolute inset-0 bg-olive-deep/65" aria-label="Close drop a hint" onClick={onClose} />
      <div id="drop-hint-dialog" className="relative max-h-[90vh] w-full max-w-md overflow-y-auto border border-line bg-paper p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="label-caps">Share</p>
            <h2 id="drop-hint-title" className="mt-2 font-display text-3xl font-medium text-ink-900">Drop a hint</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center text-ink-900 hover:text-ink-500"
            aria-label="Close drop a hint"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="mt-3 text-sm leading-7 text-ink-700">
          Send this ring to someone who might be listening.
        </p>
        <p className="mt-4 break-all border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900">
          {url}
        </p>
        <div className="mt-5 grid gap-3">
          <button type="button" onClick={() => void handleCopy()} className="btn-primary w-full">
            Copy link
          </button>
          <button type="button" onClick={() => void handleShare()} className="btn-secondary w-full">
            Share
          </button>
          <a href={mailtoHref} className="btn-secondary w-full">
            Email
          </a>
        </div>
        <p className="mt-3 min-h-[1.25rem] text-xs text-ink-600" role="status" aria-live="polite">
          {status}
        </p>
      </div>
    </div>
  );
}

export function RingDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedCarat = searchParams.get("carat");
  const requestedMetalRaw = searchParams.get("metal");
  const requestedMetal = METAL_OPTIONS.some((metal) => metal.value === requestedMetalRaw)
    ? requestedMetalRaw
    : null;
  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [engravingText, setEngravingText] = useState("");
  const [engravingOpen, setEngravingOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState(false);
  const mainAddRef = useRef<HTMLDivElement | null>(null);
  const sizeGuideBtnRef = useRef<HTMLButtonElement | null>(null);
  const hintBtnRef = useRef<HTMLButtonElement | null>(null);
  const mainImageButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileImageButtonRef = useRef<HTMLButtonElement | null>(null);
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
      setSelectedOptions(defaultOptionSelections(json.product, requestedCarat, requestedMetal));
      setEngravingText("");
      setEngravingOpen(false);
      setSizeGuideOpen(false);
      setHintOpen(false);
      setZoomOpen(false);
      setZoomed(false);
      setConfirmation(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load this ring.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slug, requestedCarat, requestedMetal]);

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
      image: product?.images[0]?.url ?? product?.onHandImageUrl ?? undefined,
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

  const metalGroup = product ? findGroup(product, "METAL_COLOUR") : null;
  const purityGroup = product ? findGroup(product, "PURITY") : null;
  const caratGroup = product ? findGroup(product, "CARAT") : null;

  const selectedMetalOption = metalGroup
    ? metalGroup.options.find((o) => o.value === selectedOptions.METAL_COLOUR) ?? metalGroup.options[0]
    : null;
  const selectedPurityOption = purityGroup
    ? purityGroup.options.find((o) => o.value === selectedOptions.PURITY) ?? purityGroup.options[0]
    : null;
  const selectedCaratOption = caratGroup
    ? caratGroup.options.find((o) => o.value === selectedOptions.CARAT) ?? caratGroup.options[0]
    : null;

  const optionAdjustmentCents = useMemo(() => {
    if (!product) return 0;
    let total = 0;
    for (const group of product.optionGroups ?? []) {
      const chosenValue = selectedOptions[group.kind] ?? defaultOptionValue(group.options);
      const option = group.options.find((o) => o.value === chosenValue);
      if (option) total += option.priceAdjustment;
    }
    return total;
  }, [product, selectedOptions]);

  const engravingValidation = validateEngravingInput(engravingText);
  const engravingTrimmed = engravingValidation.trimmed;
  const engravingInvalid = engravingValidation.invalid;
  const normalizedEngraving = engravingValidation.normalized;
  const engravingPriceCents = normalizedEngraving
    ? (settings?.engravingPriceCents ?? 0)
    : 0;

  const displayPriceCents = product
    ? product.basePrice + (selectedVariant?.priceAdjustment ?? 0) + optionAdjustmentCents + engravingPriceCents
    : 0;

  const baseImages = useMemo(() => {
    if (!product) return [];
    if (product.images.length > 0) return product.images;
    return [{ url: "/images/rings/aurora-solitaire-diamond-ring-1.svg", altText: product.name, sortOrder: 1, metal: null }];
  }, [product]);

  const selectedMetalValue = selectedMetalOption?.value ?? null;
  const metalImageValue =
    selectedMetalValue ?? (requestedMetal && product?.metal === requestedMetal ? requestedMetal : null);

  const images = useMemo(() => {
    if (!metalImageValue) return baseImages;
    const tagged = baseImages.filter((img) => img.metal === metalImageValue);
    return tagged.length > 0 ? tagged : baseImages;
  }, [baseImages, metalImageValue]);

  const chosenOptions: SelectedOption[] = useMemo(() => {
    if (!product) return [];
    const chosen: SelectedOption[] = [];
    for (const group of product.optionGroups ?? []) {
      if (group.options.length === 0) continue;
      const value = selectedOptions[group.kind] ?? defaultOptionValue(group.options);
      chosen.push({ kind: group.kind, value });
    }
    return chosen;
  }, [product, selectedOptions]);

  function selectOption(kind: ProductOptionGroup["kind"], value: string) {
    setSelectedOptions((prev) => ({ ...prev, [kind]: value }));
    if (kind === "METAL_COLOUR") {
      setSelectedImage(0);
    }
    setZoomed(false);
    setConfirmation(null);
  }

  const canPurchase = Boolean(selectedVariant && selectedVariant.stock > 0 && !engravingInvalid);

  function addConfiguredRing(): { ok: boolean; message?: string } {
    if (!product || !selectedVariant) return { ok: false };
    if (selectedVariant.stock <= 0) return { ok: false };
    if (engravingInvalid) {
      return { ok: false, message: "Please fix the engraving text before adding this ring to your bag." };
    }
    const input = {
      variantId: selectedVariant.id,
      quantity: 1,
      selectedOptions: chosenOptions,
      engravingText: normalizedEngraving,
    };
    const key = lineKey(input);
    const before = readCart().find((i) => lineKey(i) === key)?.quantity ?? 0;
    addToCart(input, selectedVariant.stock);
    const after = readCart().find((i) => lineKey(i) === key)?.quantity ?? before;
    if (after === before) {
      return {
        ok: false,
        message: "You already have the maximum available quantity for this configuration in your bag.",
      };
    }
    return { ok: true, message: `Added to your bag: ${product.name} (size ${selectedVariant.ringSize}).` };
  }

  function handleAddToCart() {
    const result = addConfiguredRing();
    if (result.message) setConfirmation(result.message);
  }

  function handleBuyNow() {
    if (!product || !selectedVariant || !canPurchase) return;
    addConfiguredRing();
    navigate("/checkout");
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
    if (images.length === 0) return;
    setSelectedImage((i) => (Math.min(i, images.length - 1) + 1) % images.length);
    setZoomed(false);
  }
  function prevImage() {
    if (images.length === 0) return;
    setSelectedImage((i) => (Math.min(i, images.length - 1) - 1 + images.length) % images.length);
    setZoomed(false);
  }

  // touch swipe for gallery
  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || images.length < 2) return;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomOpen, product, images]);

  // Return focus to the visible image button when the lightbox closes.
  useEffect(() => {
    if (!zoomOpen && zoomWasOpen.current) {
      const desktopTarget =
        mainImageButtonRef.current && mainImageButtonRef.current.offsetParent !== null
          ? mainImageButtonRef.current
          : null;
      (desktopTarget ?? mobileImageButtonRef.current)?.focus();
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
          <h1 className="mt-4 font-display text-4xl font-medium leading-[1.02] text-ink-900 sm:text-5xl md:text-6xl">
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

  const imageIndex = Math.min(selectedImage, Math.max(0, images.length - 1));
  const currentImage = images[imageIndex];
  const related = (data?.product.relatedRings ?? []).slice(0, 4);
  const trustItems = settings ? settings.trustItems : DEFAULT_TRUST_ITEMS;
  const returnsLine = settings?.returnsLineText || DEFAULT_RETURNS_LINE;

  const selectedMetalLabel = selectedMetalOption?.label ?? formatMetal(product.metal);
  const selectedPurityLabel = selectedPurityOption?.label ?? product.purity;
  const metalSummary = [selectedPurityLabel, selectedMetalLabel].filter(Boolean).join(" ");
  const settingSummary =
    [product.shape ? formatShape(product.shape) : null, formatEnumLabel(product.style)]
      .filter(Boolean)
      .join(" ") || "—";
  const diamondSummary =
    [
      selectedCaratOption?.label ?? null,
      product.shape ? formatShape(product.shape) : null,
      formatStone(product.stone),
    ]
      .filter(Boolean)
      .join(" ") || "—";
  const metalThumbBackground = selectedMetalOption
    ? swatchForOption(selectedMetalOption)
    : metalSwatchBackground(product.metal);
  const ringUrl = typeof window !== "undefined" ? `${window.location.origin}/rings/${product.slug}` : `/rings/${product.slug}`;
  const productLd = productJsonLd({
    name: product.name,
    description: product.description,
    images:
      product.images.length > 0
        ? product.images.map((img) => absoluteUrl(img.url, window.location.origin))
        : product.onHandImageUrl
          ? [absoluteUrl(product.onHandImageUrl, window.location.origin)]
          : [],
    url: ringUrl,
    priceCents: fromPriceCents(product),
    inStock: product.variants.some((variant) => variant.stock > 0),
  });
  const shipsByText = shipsByLabel(product.dispatchDays);
  const storyImageUrl =
    product.onHandImageUrl ?? baseImages[1]?.url ?? baseImages[0]?.url ?? currentImage.url;
  const specItems: { label: string; value: string; icon: React.ReactNode }[] = [
    {
      label: "Metal",
      value: selectedMetalLabel,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
          <circle cx="12" cy="14" r="6.5" />
          <path d="M12 2.8 14.6 6 12 9 9.4 6 12 2.8Z" />
        </svg>
      ),
    },
    {
      label: "Purity",
      value: selectedPurityLabel,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3 5 6v5c0 4.4 2.9 8.2 7 9.5 4.1-1.3 7-5.1 7-9.5V6l-7-3Z" />
          <path d="m9 11.5 2 2 4-4" />
        </svg>
      ),
    },
    {
      label: "Stone",
      value: formatStone(product.stone),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 4h10l4 5-9 11L3 9l4-5Z" />
          <path d="M3 9h18M9 9l3 11 3-11M9 9l3-5 3 5" />
        </svg>
      ),
    },
  ];
  if (product.shape) {
    specItems.push({
      label: "Shape",
      value: formatShape(product.shape),
      icon: <ShapeIcon shape={product.shape} className="h-5 w-5" />,
    });
  }
  if (selectedCaratOption) {
    specItems.push({
      label: "Carat",
      value: selectedCaratOption.label,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3 4.5 8.5 12 21l7.5-12.5L12 3Z" />
          <path d="M4.5 8.5h15M12 3v18" />
        </svg>
      ),
    });
  }
  if (product.weightGrams) {
    specItems.push({
      label: "Approx. weight",
      value: `${product.weightGrams} g`,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 4v3M6 8h12l3 11H3L6 8Z" />
          <path d="M9.5 12.5a2.5 2.5 0 0 1 5 0" />
        </svg>
      ),
    });
  }

  return (
    <Layout hideBackLink>
      <JsonLd id="product-jsonld" data={productLd} />
      <main className="pb-28 md:pb-24 lg:pb-12">
        <div className="container-page pt-5 md:pt-8">
          <div className="grid gap-4 sm:gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
            {/* Gallery: phone swipe carousel, desktop 60% image mosaic */}
            <div className="min-w-0">
              <div className="mb-2 lg:hidden">
                <BackLink />
              </div>
              <div className="lg:hidden" aria-label="Ring images">
                <div
                  className="relative aspect-[4/5] overflow-hidden border border-hairline bg-parchment"
                  onTouchStart={onTouchStart}
                  onTouchEnd={onTouchEnd}
                >
                  <button
                    ref={mobileImageButtonRef}
                    type="button"
                    className="h-full w-full cursor-zoom-in"
                    onClick={() => openZoom(imageIndex)}
                    aria-label={`Zoom image: ${currentImage.altText}`}
                  >
                    <ResponsiveImage
                      src={currentImage.url}
                      alt={currentImage.altText}
                      width={1000}
                      height={1250}
                      sizes="100vw"
                      className="h-full w-full object-cover"
                    />
                  </button>
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={prevImage}
                        className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-brass/40 bg-linen/90 text-olive hover:bg-linen"
                        aria-label="Previous image"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                          <path d="m15 18-6-6 6-6" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={nextImage}
                        className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-brass/40 bg-linen/90 text-olive hover:bg-linen"
                        aria-label="Next image"
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                          <path d="m9 6 6 6-6 6" />
                        </svg>
                      </button>
                      <span className="pointer-events-none absolute bottom-3 right-3 bg-olive/85 px-2.5 py-1 text-xs font-semibold tabular-nums tracking-[0.12em] text-linen">
                        {imageIndex + 1} / {images.length}
                      </span>
                    </>
                  )}
                </div>
                {images.length > 1 && (
                  <div
                    className="-mb-[30px] flex items-center justify-center sm:mb-0 sm:mt-1"
                    role="tablist"
                    aria-label="Ring images"
                  >
                    {images.map((img, idx) => {
                      const selected = idx === imageIndex;
                      return (
                        <button
                          key={`${img.url}-${idx}`}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          aria-label={`Show image ${idx + 1}: ${img.altText}`}
                          onClick={() => {
                            setSelectedImage(idx);
                            setZoomed(false);
                          }}
                          className="inline-flex h-11 w-11 items-start justify-center pt-2 sm:items-center sm:pt-0"
                        >
                          <span
                            className={`block rounded-full transition-all ${
                              selected ? "h-2.5 w-2.5 bg-brass" : "h-2 w-2 bg-hairline"
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="hidden lg:block">
                <button
                  ref={mainImageButtonRef}
                  type="button"
                  onClick={() => openZoom(0)}
                  className="detail-zoom block w-full cursor-zoom-in overflow-hidden border border-hairline bg-parchment"
                  aria-label={`Zoom image: ${images[0]?.altText ?? product.name}`}
                >
                  {images[0] ? (
                    <ResponsiveImage
                      src={images[0].url}
                      alt={images[0].altText}
                      width={1200}
                      height={1500}
                      sizes="(min-width: 1024px) 50vw, 100vw"
                      className="aspect-[4/5] h-auto w-full object-cover"
                    />
                  ) : null}
                </button>
                {images.length > 1 && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {images.slice(1, 9).map((img, offset) => {
                      const idx = offset + 1;
                      return (
                        <button
                          key={`${img.url}-${idx}`}
                          type="button"
                          onClick={() => openZoom(idx)}
                          className="detail-zoom group relative aspect-[4/5] cursor-zoom-in overflow-hidden border border-hairline bg-parchment"
                          aria-label={`Zoom image ${idx + 1}: ${img.altText}`}
                        >
                          <ResponsiveImage
                            src={img.url}
                            alt={img.altText}
                            width={900}
                            height={1125}
                            sizes="(min-width: 1024px) 25vw, 50vw"
                            className="h-full w-full object-cover"
                          />
                          <span
                            className="pointer-events-none absolute inset-0 flex items-center justify-center bg-olive/0 opacity-0 transition-all duration-300 group-hover:bg-olive/25 group-hover:opacity-100"
                            aria-hidden="true"
                          >
                            <span className="border border-linen/60 bg-olive/85 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-linen">
                              Zoom
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Sticky info panel */}
            <aside
              className="min-w-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pr-2"
              aria-label="Ring details and options"
            >
              <div className="-mt-1 hidden lg:block">
                <BackLink />
              </div>
              <nav aria-label="Breadcrumb" className="-mb-3 text-xs uppercase tracking-[0.12em] text-stone sm:mb-0">
                <ol className="flex flex-wrap items-start gap-1 sm:items-center">
                  <li>
                    <Link to="/" className="inline-flex min-h-[44px] min-w-[44px] items-start justify-center px-1 transition-colors hover:text-brass sm:items-center">
                      Home
                    </Link>
                  </li>
                  <li aria-hidden="true">/</li>
                  <li>
                    <Link to="/rings" className="inline-flex min-h-[44px] min-w-[44px] items-start justify-center px-1 transition-colors hover:text-brass sm:items-center">
                      Rings
                    </Link>
                  </li>
                  <li aria-hidden="true">/</li>
                  <li className="px-1 text-olive" aria-current="page">
                    {product.name}
                  </li>
                </ol>
              </nav>

              <p className="label-gold leading-none sm:leading-normal">{product.category.name}</p>
              <h1 className="mt-0.5 font-display text-2xl leading-[1.2] text-olive sm:mt-2 sm:text-4xl sm:leading-[1.04] md:text-5xl">
                {product.name}
              </h1>
              <p className="mt-1.5 font-display text-2xl text-olive sm:mt-3 md:text-3xl" aria-live="polite">
                {formatPriceCents(displayPriceCents)}
              </p>

              {/* Metal colour swatches with names */}
              {metalGroup && selectedMetalOption && (
                <div className="mt-3 sm:mt-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone" aria-live="polite">
                    Metal colour: <span className="text-olive">{selectedMetalOption.label}</span>
                  </p>
                  <div className="mt-2 flex flex-nowrap gap-2 sm:flex-wrap" role="group" aria-label="Metal colour">
                    {metalGroup.options.map((option) => {
                      const selected = option.value === selectedMetalOption.value;
                      const label = `${option.label}${adjustmentSuffix(option.priceAdjustment)}`;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => selectOption("METAL_COLOUR", option.value)}
                          aria-pressed={selected}
                          aria-label={label}
                          title={label}
                          className={`inline-flex min-h-[60px] min-w-[44px] flex-col items-center justify-center gap-2 rounded-sm border px-2 py-1 transition-colors sm:min-w-[56px] sm:gap-1.5 sm:px-2.5 sm:py-2 ${
                            selected
                              ? "border-brass bg-linen shadow-[inset_0_0_0_1px_rgb(var(--color-brass))]"
                              : "border-hairline bg-linen hover:border-brass"
                          }`}
                        >
                          <span
                            className="block h-6 w-6 rounded-full border border-ink-900/15 sm:h-7 sm:w-7"
                            style={{ background: swatchForOption(option) }}
                            aria-hidden="true"
                          />
                          <span className="max-w-[92px] truncate text-xs font-semibold uppercase tracking-[0.08em] text-olive sm:text-xs">
                            {option.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Purity pill chips */}
              {purityGroup && selectedPurityOption && (
                <div className="mt-3 sm:mt-5">
                  <p className="label-caps text-xs">{purityGroup.label || "Purity"}</p>
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={purityGroup.label || "Purity"}>
                    {purityGroup.options.map((option) => {
                      const selected = option.value === selectedPurityOption.value;
                      const label = `${option.label}${adjustmentSuffix(option.priceAdjustment)}`;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => selectOption("PURITY", option.value)}
                          aria-pressed={selected}
                          aria-label={label}
                          title={label}
                          className={`min-h-[44px] rounded-full border px-4 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                            selected
                              ? "border-brass bg-brass text-linen"
                              : "border-hairline bg-linen text-olive hover:border-brass"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Carat pill chips */}
              {caratGroup && selectedCaratOption && (
                <div className="mt-3 sm:mt-5">
                  <p className="label-caps text-xs">{caratGroup.label || "Carat"}</p>
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={caratGroup.label || "Carat"}>
                    {caratGroup.options.map((option) => {
                      const selected = option.value === selectedCaratOption.value;
                      const label = `${option.label}${adjustmentSuffix(option.priceAdjustment)}`;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => selectOption("CARAT", option.value)}
                          aria-pressed={selected}
                          aria-label={label}
                          title={label}
                          className={`min-h-[44px] rounded-full border px-4 text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                            selected
                              ? "border-brass bg-brass text-linen"
                              : "border-hairline bg-linen text-olive hover:border-brass"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Ring size */}
              <div className="mt-4 sm:mt-6">
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor="ring-size" className="label-caps text-xs">
                    Ring size
                  </label>
                  <button
                    ref={sizeGuideBtnRef}
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex min-h-[44px] items-center text-xs font-semibold uppercase tracking-wideish text-brass underline decoration-brass/50 underline-offset-4 transition-colors hover:text-olive"
                  >
                    Size guide
                  </button>
                </div>
                <select
                  id="ring-size"
                  value={selectedVariantId ?? ""}
                  onChange={(e) => {
                    const nextId = Number(e.target.value);
                    setSelectedVariantId(Number.isFinite(nextId) && nextId > 0 ? nextId : null);
                    setConfirmation(null);
                  }}
                  className="input-base mt-1"
                >
                  <option value="" disabled>
                    Select size
                  </option>
                  {variants.map((v) => {
                    const out = v.stock <= 0;
                    return (
                      <option key={v.id} value={v.id} disabled={out}>
                        Size {v.ringSize}
                        {out ? " \u2014 out of stock" : ""}
                      </option>
                    );
                  })}
                </select>
                {selectedVariant && selectedVariant.priceAdjustment ? (
                  <p className="mt-2 text-xs text-stone">
                    Size {selectedVariant.ringSize} includes a{" "}
                    {adjustmentSuffix(selectedVariant.priceAdjustment).trim()} price adjustment.
                  </p>
                ) : null}
              </div>

              {/* Engraving */}
              <div className="mt-3 border-t border-hairline pt-1 sm:mt-5">
                <button
                  type="button"
                  onClick={() => setEngravingOpen((v) => !v)}
                  aria-expanded={engravingOpen}
                  aria-controls="engraving-panel"
                  className="flex min-h-[44px] w-full items-center justify-between gap-4 py-2 text-left"
                >
                  <span className="text-sm font-medium text-olive">
                    Add engraving (optional)
                    {settings && settings.engravingPriceCents > 0 ? (
                      <span className="ml-2 text-xs font-normal text-ink-500">
                        +{formatPriceCents(settings.engravingPriceCents)}
                      </span>
                    ) : null}
                  </span>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                    className={`shrink-0 transition-transform ${engravingOpen ? "rotate-180" : ""}`}
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                {engravingOpen && (
                  <div id="engraving-panel" className="mt-2">
                    <label htmlFor="engraving-text" className="sr-only">
                      Engraving text (optional, up to 20 characters)
                    </label>
                    <input
                      id="engraving-text"
                      type="text"
                      value={engravingText}
                      onChange={(e) => {
                        setEngravingText(e.target.value);
                        setConfirmation(null);
                      }}
                      maxLength={ENGRAVING_MAX_LENGTH}
                      placeholder="e.g. A & J 2026"
                      autoComplete="off"
                      aria-invalid={engravingInvalid}
                      aria-describedby="engraving-help engraving-count"
                      className="input-base"
                    />
                    <div className="mt-2 flex items-start justify-between gap-4">
                      <p id="engraving-help" className="text-xs leading-5 text-stone">
                        Up to 20 characters. Letters, numbers and basic punctuation.
                      </p>
                      <span id="engraving-count" className="shrink-0 text-xs tabular-nums text-stone">
                        {engravingText.length}/{ENGRAVING_MAX_LENGTH}
                      </span>
                    </div>
                    {engravingInvalid && (
                      <p className="mt-1 text-xs text-red-800" role="status">
                        Use letters, numbers, spaces and basic punctuation only.
                      </p>
                    )}
                    <div className="mt-3 rounded-sm border border-champagne bg-linen px-4 py-3">
                      <p className="label-caps text-xs">Engraving preview</p>
                      <p className="mt-1 break-words font-accent text-2xl italic text-olive" aria-live="polite">
                        {engravingTrimmed || "Your engraving"}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Drop a hint */}
              <div className="mt-1">
                <button
                  ref={hintBtnRef}
                  type="button"
                  onClick={() => setHintOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm text-olive underline decoration-brass/50 underline-offset-4 transition-colors hover:text-brass"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
                    <path d="M20 12a8 8 0 1 1-3.2-6.4" />
                    <path d="M20 4v5h-5" />
                  </svg>
                  Drop a hint
                </button>
              </div>

              {/* Add to bag / Buy it now */}
              <div ref={mainAddRef} className="mt-3 space-y-3">
                <Button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!canPurchase}
                  className="w-full"
                >
                  Add to bag
                </Button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={!canPurchase}
                  className="btn-secondary w-full"
                >
                  Buy it now
                </button>
              </div>

              <p className="mt-4 text-sm font-semibold text-olive">{shipsByText}</p>
              <p className="mt-1 text-xs leading-5 text-stone">
                Insured shipping to the USA &middot; Duties shown at checkout
              </p>

              {confirmation && (
                <div
                  className="mt-4 flex flex-wrap items-center gap-x-1 rounded-sm border border-hairline border-l-2 border-l-brass bg-parchment px-4 py-2 text-sm text-olive"
                  role="status"
                  aria-live="polite"
                >
                  <span>{confirmation}</span>
                  <Link to="/cart" className="text-link inline-flex min-h-[44px] items-center">
                    View bag
                  </Link>
                </div>
              )}

              {!selectedVariant && (
                <p className="mt-3 text-sm text-stone">Select a size to add this ring to your bag.</p>
              )}
              {selectedVariant && engravingInvalid && (
                <p className="mt-3 text-sm text-red-800">Fix the engraving text to continue.</p>
              )}

              {/* Spec grid with icons for fields that exist */}
              <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-y border-hairline py-5">
                {specItems.map((item) => (
                  <div key={item.label} className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brass/40 bg-linen text-brass" aria-hidden="true">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-stone">
                        {item.label}
                      </dt>
                      <dd className="mt-0.5 truncate text-sm text-olive">{item.value}</dd>
                    </div>
                  </div>
                ))}
              </dl>

              {/* Trust row */}
              {trustItems.length > 0 && (
                <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3" aria-label="Why shop with Jerlia">
                  {trustItems.map((item, idx) => (
                    <li key={`${item.icon}-${idx}`} className="flex items-center gap-2">
                      <TrustIconSvg icon={item.icon} className="h-5 w-5 shrink-0 text-brass" />
                      <span className="text-xs leading-5 text-stone">{item.label}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Returns line */}
              <p className="mt-4">
                <Link
                  to="/returns"
                  className="inline-flex min-h-[44px] items-center text-sm text-olive underline decoration-brass/50 underline-offset-4 transition-colors hover:text-brass"
                >
                  {returnsLine}
                </Link>
              </p>
            </aside>
          </div>
        </div>

        {/* Full-width olive-night STORY band with arch lifestyle photo */}
        <section
          className="grain-olive on-dark relative isolate mt-8 overflow-hidden bg-olive py-16 text-linen sm:mt-16 md:mt-24 md:py-24"
          aria-labelledby="ring-story-heading"
        >
          <div className="container-page grid items-center gap-4 sm:gap-10 lg:grid-cols-12 lg:gap-16">
            <div className="mx-auto w-[70%] min-w-0 sm:mx-0 sm:w-auto lg:col-span-5">
              <ArchFrame tone="dark" className="aspect-square sm:aspect-[4/5]">
                <ResponsiveImage
                  src={storyImageUrl}
                  alt={product.onHandImageUrl ? `${product.name} on hand` : product.name}
                  width={1000}
                  height={1250}
                  sizes="(min-width: 1024px) 40vw, 70vw"
                  className="h-full w-full object-cover"
                />
              </ArchFrame>
            </div>
            <div className="min-w-0 text-center sm:text-left lg:col-span-7">
              <p className="label-gold text-lime">The story</p>
              <h2
                id="ring-story-heading"
                className="mt-2 font-display text-[22px] leading-[1.2] text-linen sm:mt-3 sm:text-4xl sm:leading-[1.06] md:text-5xl"
              >
                {product.name}
              </h2>
              <div className="mt-2 flex justify-center sm:mt-5 sm:justify-start">
                <Ornament tone="dark" />
              </div>
              <p className="mt-2 whitespace-pre-line font-accent text-sm italic leading-6 text-linen/90 sm:mt-6 sm:text-2xl sm:leading-[1.4] md:text-[1.85rem]">
                {product.description}
              </p>
            </div>
          </div>
        </section>

        <div className="container-page">
          <div className="mt-8 grid gap-8 sm:mt-14 md:mt-20 lg:grid-cols-2 lg:gap-12">
            {/* Your ring summary */}
            <section className="border border-hairline bg-parchment p-6 md:p-8" aria-labelledby="your-ring-heading">
              <h2 id="your-ring-heading" className="font-display text-2xl text-olive md:text-3xl">
                Your ring
              </h2>
              <div className="mt-3">
                <Ornament />
              </div>
              <dl className="mt-5 space-y-4" aria-live="polite">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-brass/40" aria-hidden="true">
                    <span className="block h-full w-full" style={{ background: metalThumbBackground }} />
                  </div>
                  <div className="min-w-0">
                    <dt className="label-caps text-xs">Metal</dt>
                    <dd className="mt-0.5 text-sm text-olive">{metalSummary || "\u2014"}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-brass/40 bg-linen text-brass" aria-hidden="true">
                    <StyleIcon style={product.style} className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <dt className="label-caps text-xs">Setting</dt>
                    <dd className="mt-0.5 text-sm text-olive">{settingSummary}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-brass/40 bg-linen text-brass" aria-hidden="true">
                    <ShapeIcon shape={product.shape ?? ""} className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <dt className="label-caps text-xs">
                      {product.stone === "DIAMOND" ? "Diamond" : formatStone(product.stone)}
                    </dt>
                    <dd className="mt-0.5 text-sm text-olive">{diamondSummary}</dd>
                  </div>
                </div>
                {normalizedEngraving && !engravingInvalid && (
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-brass/40 bg-linen font-accent text-base italic text-brass" aria-hidden="true">
                      Aa
                    </div>
                    <div className="min-w-0">
                      <dt className="label-caps text-xs">Engraving</dt>
                      <dd className="mt-0.5 break-words text-sm text-olive">&ldquo;{normalizedEngraving}&rdquo;</dd>
                    </div>
                  </div>
                )}
              </dl>
            </section>

            {/* Details accordions */}
            <div className="border-t border-hairline">
              <details className="group border-b border-hairline">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-medium text-olive [&::-webkit-details-marker]:hidden">
                  <span>Details &amp; care</span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="shrink-0 text-brass transition-transform group-open:rotate-180">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </summary>
                <div className="pb-5 text-sm leading-7 text-stone">
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                    <div>
                      <dt className="text-stone">Metal</dt>
                      <dd className="mt-1 text-olive">{formatMetal(product.metal)}</dd>
                    </div>
                    <div>
                      <dt className="text-stone">Purity</dt>
                      <dd className="mt-1 text-olive">{product.purity}</dd>
                    </div>
                    <div>
                      <dt className="text-stone">Stone</dt>
                      <dd className="mt-1 text-olive">{formatStone(product.stone)}</dd>
                    </div>
                    {product.shape ? (
                      <div>
                        <dt className="text-stone">Shape</dt>
                        <dd className="mt-1 text-olive">{formatShape(product.shape)}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-stone">Weight</dt>
                      <dd className="mt-1 text-olive">{product.weightGrams} g</dd>
                    </div>
                    <div>
                      <dt className="text-stone">Style</dt>
                      <dd className="mt-1 text-olive">{formatEnumLabel(product.style)}</dd>
                    </div>
                  </dl>
                  <div className="mt-5 space-y-3">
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
              </details>

              <details className="group border-b border-hairline">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-medium text-olive [&::-webkit-details-marker]:hidden">
                  <span>Shipping &amp; returns</span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="shrink-0 text-brass transition-transform group-open:rotate-180">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </summary>
                <div className="pb-5 text-sm leading-7 text-stone">
                  {settingsLoading ? (
                    <p>Loading shipping details...</p>
                  ) : settingsError || !settings ? (
                    <div className="space-y-3">
                      <p>Shipping and import duties are calculated at checkout.</p>
                      <p>
                        See our{" "}
                        <Link to="/shipping" className="text-link inline-flex min-h-[44px] items-center">
                          Shipping
                        </Link>{" "}
                        and{" "}
                        <Link to="/returns" className="text-link inline-flex min-h-[44px] items-center">
                          Returns
                        </Link>{" "}
                        pages for full details.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                        <div>
                          <dt className="text-stone">Flat shipping fee</dt>
                          <dd className="mt-1 text-olive">{formatPriceCents(settings.shippingFeeCents)}</dd>
                        </div>
                        <div>
                          <dt className="text-stone">US import duties</dt>
                          <dd className="mt-1 text-olive">{settings.importDutyPercent}% of subtotal</dd>
                        </div>
                      </dl>
                      <p>
                        Shipping is a flat fee and import duties are calculated at checkout. Orders
                        are shipped insured to addresses in the United States.
                      </p>
                      <p>
                        See our{" "}
                        <Link to="/shipping" className="text-link inline-flex min-h-[44px] items-center">
                          Shipping
                        </Link>{" "}
                        and{" "}
                        <Link to="/returns" className="text-link inline-flex min-h-[44px] items-center">
                          Returns
                        </Link>{" "}
                        pages for full details.
                      </p>
                    </div>
                  )}
                  <p className="mt-3">
                    <Link to="/returns" className="text-link inline-flex min-h-[44px] items-center">
                      {returnsLine}
                    </Link>
                  </p>
                </div>
              </details>
            </div>
          </div>

          {/* Editable ring-page sections */}
          {settings?.ringPageSections?.promise ? (
            <PromiseSection promise={settings.ringPageSections.promise} />
          ) : null}
          {settings?.ringPageSections?.timeline ? (
            <TimelineSection
              timeline={settings.ringPageSections.timeline}
              madeToOrder={product.madeToOrder}
              dispatchDays={product.dispatchDays}
            />
          ) : null}
          {product.pairsWith && product.pairsWith.length > 0 ? (
            <PairItWithSection products={product.pairsWith} />
          ) : null}

          {/* You may also love */}
          {related.length > 0 && (
            <section className="mt-8 border-t border-hairline pt-8 sm:mt-20 sm:pt-12" aria-labelledby="related-heading">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-4">
                <h2 id="related-heading" className="font-display text-3xl text-olive md:text-4xl">
                  You may also love
                </h2>
                <Link
                  to="/rings"
                  className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold uppercase tracking-wideish text-brass transition-colors hover:text-olive"
                >
                  View all <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-x-4 sm:gap-y-10 md:grid-cols-4 md:gap-x-6">
                {related.map((p) => (
                  <GalleryProductCard key={p.id} product={p} className="h-full" compact />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Sticky add-to-bag bar on phones with the live configured price */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-brass/40 bg-linen/95 px-4 pt-3 shadow-[0_-4px_16px_rgba(61,50,10,0.10)] backdrop-blur lg:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        role="region"
        aria-label="Add to bag"
      >
        <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
          <p className="font-display text-2xl text-olive" aria-live="polite">
            {formatPriceCents(displayPriceCents)}
          </p>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!canPurchase}
            className="btn-primary min-h-[44px] flex-1 px-5 py-2.5 text-xs sm:flex-none sm:min-w-[190px]"
          >
            Add to bag
          </button>
        </div>
      </div>

      <RingSizeGuideModal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        returnFocusRef={sizeGuideBtnRef}
      />

      <DropHintDialog
        open={hintOpen}
        onClose={() => setHintOpen(false)}
        productName={product.name}
        url={ringUrl}
        returnFocusRef={hintBtnRef}
      />

      {/* Fullscreen lightbox: swipe, arrow keys, Escape and zoom */}
      {zoomOpen && currentImage && (
        <div
          className="on-dark fixed inset-0 z-[80] flex flex-col bg-olive-deep/95 text-linen"
          role="dialog"
          aria-modal="true"
          aria-label={`Image zoom: ${currentImage.altText}`}
        >
          <div className="flex items-center justify-between px-4 py-4 text-linen md:px-6">
            <p className="text-sm">
              {product.name}{" "}
              <span className="text-linen/70">
                &middot; Image {imageIndex + 1} of {images.length}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="min-h-[44px] border border-linen/40 px-3 py-2 text-xs font-semibold uppercase tracking-wideish text-linen transition-colors hover:border-lime hover:text-lime"
                aria-pressed={zoomed}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
              >
                {zoomed ? "Zoom out" : "Zoom in"}
              </button>
              <button
                type="button"
                onClick={closeZoom}
                className="inline-flex h-11 w-11 items-center justify-center text-linen transition-colors hover:text-lime"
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
              <ResponsiveImage
                src={currentImage.url}
                alt={currentImage.altText}
                width={1200}
                height={1200}
                sizes="100vw"
                draggable={false}
                className={zoomed ? "h-auto w-[min(1400px,160vw)] max-w-none" : "max-h-[78vh] w-auto max-w-full"}
              />
            </button>
          </div>
          {images.length > 1 && (
            <div className="flex items-center justify-center gap-4 pb-6">
              <button
                type="button"
                onClick={prevImage}
                className="min-h-[44px] border border-linen/40 px-4 py-3 text-xs font-semibold uppercase tracking-wideish text-linen transition-colors hover:border-lime hover:text-lime"
                aria-label="Previous image"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={nextImage}
                className="min-h-[44px] border border-linen/40 px-4 py-3 text-xs font-semibold uppercase tracking-wideish text-linen transition-colors hover:border-lime hover:text-lime"
                aria-label="Next image"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}

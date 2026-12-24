import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { BackLink } from "../components/BackLink";
import { MediaFrame } from "../components/Atelier";
import { TrustIcon as TrustLineIcon } from "../components/graphics/TrustIcons";
import { Button } from "../components/Button";
import { LinkButton } from "../components/LinkButton";
import { GalleryProductCard } from "../components/GalleryProductCard";
import { ResponsiveImage } from "../components/ResponsiveImage";
import { ErrorState } from "../components/ErrorState";
import { ShapeIcon } from "../components/ShapeIcon";
import { StyleIcon } from "../components/StyleIcon";
import { PairItWithSection, PromiseSection, TimelineSection } from "../components/RingPageSections";
import { DeliveryCheck } from "../components/DeliveryCheck";
import { TrueSizeSection } from "../components/TrueSizeSection";
import { circumferenceForSize, readSavedSize } from "../lib/ringSize";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { absoluteUrl, productJsonLd } from "../lib/seo";
import { fromPriceCents } from "../lib/productPrice";
import { JsonLd } from "../components/JsonLd";
import { API_BASE } from "../lib/apiBase";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { formatPriceCents } from "../lib/format";
import {
  METAL_OPTIONS,
  SIZE_OPTIONS,
  formatEnumLabel,
  formatMetal,
  formatShape,
  formatStone,
  metalSwatchBackground,
} from "../lib/catalog";
import { addToCart, lineKey, readCart, type SelectedOption } from "../lib/cart";
import { validateEngravingInput, ENGRAVING_MAX_LENGTH } from "../lib/engraving";
import { fetchStoreSettings, type StoreSettings } from "../lib/checkoutApi";
import type { Product, ProductOptionGroup } from "../lib/types";

type DetailResponse = { product: Product & { relatedRings: Product[] } };

const DEFAULT_RETURNS_LINE = "See our Returns policy";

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
  requestedMetal?: string | null,
): Record<string, string> {
  const selections: Record<string, string> = {};
  for (const group of product.optionGroups ?? []) {
    if (group.options.length === 0) continue;
    if (group.kind === "METAL_COLOUR" && requestedMetal) {
      const match = group.options.find(
        (option) =>
          option.value === requestedMetal ||
          option.label.toLowerCase() === requestedMetal.toLowerCase(),
      );
      if (match) {
        selections[group.kind] = match.value;
        continue;
      }
    }
    if (group.kind === "CARAT" && requestedCarat) {
      const match = group.options.find(
        (option) => option.value === requestedCarat || option.label === requestedCarat,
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

function ShapeImagePlaceholder({
  shape,
  label,
  className = "",
}: {
  shape: string | null;
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 bg-mist px-4 text-center text-blue ${className}`}
    >
      <ShapeIcon shape={shape ?? ""} className="h-16 w-16 sm:h-20 sm:w-20" />
      <span className="text-[13px] font-medium text-stone">{label}</span>
    </div>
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
          root.querySelectorAll<HTMLElement>(
            "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
          ),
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

  const rows = SIZE_OPTIONS.map((size) => ({
    size,
    mm: `${circumferenceForSize(Number(size)).toFixed(1)} mm`,
  }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-midnight/65"
        aria-label="Close ring size guide"
        onClick={onClose}
      />
      <div
        id="size-guide-modal"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto border border-line bg-paper p-6 md:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="size-guide-title" className="font-display text-3xl text-midnight">
              Ring size guide
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center text-midnight hover:text-stone"
            aria-label="Close ring size guide"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="mt-4 text-sm leading-7 text-midnight">
          Measure a ring you already own that fits the intended finger, or measure your finger at
          the end of the day when it is warm. If you are between sizes, we generally recommend
          choosing the larger size for comfort.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">US ring sizes and inside circumference</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="py-3 pr-4 font-medium text-midnight">
                  US size
                </th>
                <th scope="col" className="py-3 font-medium text-midnight">
                  Inside circumference
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.size} className="border-b border-line">
                  <td className="py-3 pr-4 text-midnight">{r.size}</td>
                  <td className="py-3 text-stone">{r.mm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link to="/ring-size-guide" className="btn-secondary mt-6 w-full">
          Measure a ring on this screen
        </Link>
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
          root.querySelectorAll<HTMLElement>(
            "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
          ),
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
        ? "This device cannot share directly, so the link was copied instead."
        : "Sharing isn't supported on this device.",
    );
  }

  const subject = `A ring from Jerlia: ${productName}`;
  const body = `I thought you might love this ring: ${url}`;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drop-hint-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-midnight/65"
        aria-label="Close drop a hint"
        onClick={onClose}
      />
      <div
        id="drop-hint-dialog"
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto border border-line bg-paper p-6 md:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="drop-hint-title" className="font-display text-3xl text-midnight">
              Drop a hint
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center text-midnight hover:text-stone"
            aria-label="Close drop a hint"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="mt-3 text-sm leading-7 text-midnight">
          Send this ring to someone who might be listening.
        </p>
        <p className="mt-4 break-all border border-line bg-white px-3 py-3 text-sm text-midnight">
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
        <p className="mt-3 min-h-[1.25rem] text-xs text-stone" role="status" aria-live="polite">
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
  const [sizeMissing, setSizeMissing] = useState(false);
  const [engravingText, setEngravingText] = useState("");
  const [engravingOpen, setEngravingOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [infoTab, setInfoTab] = useState<"details" | "care" | "shipping">("details");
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
      // Start on the size this visitor saved in the size guide, if we have it.
      const savedSize = readSavedSize();
      const savedVariant = savedSize
        ? json.product.variants.find((v) => Number(v.ringSize) === Number(savedSize) && v.stock > 0)
        : undefined;
      setSelectedVariantId(savedVariant?.id ?? null);
      setSizeMissing(false);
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
    loading
      ? "Ring | Jerlia"
      : product
        ? `${product.name} | Jerlia`
        : notFound
          ? "Ring not found | Jerlia"
          : "Ring | Jerlia",
    {
      description: product?.description,
      noindex: notFound,
      canonicalPath: product ? `/rings/${product.slug}` : undefined,
      image:
        product?.images.find((image) => !isPlaceholderRingImage(image.url))?.url ??
        product?.onHandImageUrl ??
        undefined,
    },
  );

  const variants = useMemo(() => {
    if (!product) return [];
    return [...product.variants].sort((a, b) => Number(a.ringSize) - Number(b.ringSize));
  }, [product]);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === selectedVariantId) ?? null,
    [variants, selectedVariantId],
  );

  const metalGroup = product ? findGroup(product, "METAL_COLOUR") : null;
  const purityGroup = product ? findGroup(product, "PURITY") : null;
  const caratGroup = product ? findGroup(product, "CARAT") : null;

  const selectedMetalOption = metalGroup
    ? (metalGroup.options.find((o) => o.value === selectedOptions.METAL_COLOUR) ??
      metalGroup.options[0])
    : null;
  const selectedPurityOption = purityGroup
    ? (purityGroup.options.find((o) => o.value === selectedOptions.PURITY) ??
      purityGroup.options[0])
    : null;
  const selectedCaratOption = caratGroup
    ? (caratGroup.options.find((o) => o.value === selectedOptions.CARAT) ?? caratGroup.options[0])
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
  const engravingPriceCents = normalizedEngraving ? (settings?.engravingPriceCents ?? 0) : 0;

  const displayPriceCents = product
    ? product.basePrice +
      (selectedVariant?.priceAdjustment ?? 0) +
      optionAdjustmentCents +
      engravingPriceCents
    : 0;

  const baseImages = useMemo(() => {
    if (!product) return [];
    const realImages = product.images.filter((image) => !isPlaceholderRingImage(image.url));
    if (realImages.length > 0) return realImages;
    if (product.onHandImageUrl) {
      return [
        {
          url: product.onHandImageUrl,
          altText: product.name,
          sortOrder: 1,
          metal: null,
        },
      ];
    }
    return [];
  }, [product]);

  const selectedMetalValue = selectedMetalOption?.value ?? null;
  const metalImageValue =
    selectedMetalValue ??
    (requestedMetal && product?.metal === requestedMetal ? requestedMetal : null);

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
  const soldOut = variants.length > 0 && variants.every((v) => v.stock <= 0);

  /** Without a size, both buy buttons lead to the size field instead. */
  function askForSize(): boolean {
    if (selectedVariant) return false;
    setSizeMissing(true);
    const field = document.getElementById("ring-size");
    field?.scrollIntoView({ block: "center" });
    field?.focus({ preventScroll: true });
    return true;
  }

  function addConfiguredRing(): { ok: boolean; message?: string } {
    if (!product || !selectedVariant) return { ok: false };
    if (selectedVariant.stock <= 0) return { ok: false };
    if (engravingInvalid) {
      return {
        ok: false,
        message: "Please fix the engraving text before adding this ring to your bag.",
      };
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
        message:
          "You already have the maximum available quantity for this configuration in your bag.",
      };
    }
    return {
      ok: true,
      message: `Added to your bag: ${product.name} (size ${selectedVariant.ringSize}).`,
    };
  }

  function handleAddToCart() {
    if (askForSize()) return;
    const result = addConfiguredRing();
    if (result.message) setConfirmation(result.message);
  }

  function handleBuyNow() {
    if (askForSize()) return;
    if (!canPurchase) return;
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
          <p className="text-sm text-stone">Loading ring…</p>
          <div className="mt-8 grid animate-pulse gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="aspect-square bg-paper" />
              <div className="mt-3 grid grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="aspect-square bg-paper" />
                ))}
              </div>
            </div>
            <div className="space-y-4 lg:col-span-5">
              <div className="h-3 w-24 bg-paper" />
              <div className="h-10 w-3/4 bg-paper" />
              <div className="h-5 w-20 bg-paper" />
              <div className="h-24 w-full bg-paper" />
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
          <h1 className="font-display text-4xl leading-[1.02] text-midnight sm:text-5xl md:text-6xl">
            We couldn&rsquo;t find that ring
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-midnight">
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
          <ErrorState
            title="Unable to load ring"
            message={error || "Something went wrong."}
            onRetry={load}
          />
          <div className="mt-8">
            <Link to="/rings" className="text-link text-sm">
              Back to rings
            </Link>
          </div>
        </main>
      </Layout>
    );
  }

  const imageIndex = Math.min(selectedImage, Math.max(0, images.length - 1));
  const currentImage = images[imageIndex] ?? null;
  const related = (data?.product.relatedRings ?? []).slice(0, 4);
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
  const ringUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/rings/${product.slug}`
      : `/rings/${product.slug}`;
  const productLd = productJsonLd({
    name: product.name,
    description: product.description,
    images: (() => {
      const real = product.images
        .filter((image) => !isPlaceholderRingImage(image.url))
        .map((img) => absoluteUrl(img.url, window.location.origin));
      if (real.length > 0) return real;
      return product.onHandImageUrl
        ? [absoluteUrl(product.onHandImageUrl, window.location.origin)]
        : [];
    })(),
    url: ringUrl,
    priceCents: fromPriceCents(product),
    inStock: product.variants.some((variant) => variant.stock > 0),
  });
  const storyImageUrl = product.onHandImageUrl ?? baseImages[1]?.url ?? baseImages[0]?.url ?? null;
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
                  className="relative aspect-[4/5] overflow-hidden border border-line bg-mist"
                  onTouchStart={onTouchStart}
                  onTouchEnd={onTouchEnd}
                >
                  {currentImage ? (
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
                        loading="eager"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ) : (
                    <ShapeImagePlaceholder
                      shape={product.shape}
                      label={product.name}
                      className="h-full w-full"
                    />
                  )}
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={prevImage}
                        className="absolute left-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-blue/40 bg-paper/90 text-midnight hover:bg-paper"
                        aria-label="Previous image"
                      >
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-hidden="true"
                        >
                          <path d="m15 18-6-6 6-6" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={nextImage}
                        className="absolute right-3 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-blue/40 bg-paper/90 text-midnight hover:bg-paper"
                        aria-label="Next image"
                      >
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-hidden="true"
                        >
                          <path d="m9 6 6 6-6 6" />
                        </svg>
                      </button>
                      <span className="pointer-events-none absolute bottom-3 right-3 bg-midnight/85 px-2.5 py-1 text-xs font-semibold tabular-nums text-paper">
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
                            className={`block rounded-full transition-colors ${
                              selected ? "h-2.5 w-2.5 bg-blue" : "h-2 w-2 bg-line"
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
                {currentImage ? (
                  <button
                    ref={mainImageButtonRef}
                    type="button"
                    onClick={() => openZoom(imageIndex)}
                    className="detail-zoom block w-full cursor-zoom-in overflow-hidden bg-mist"
                    aria-label={`Zoom image: ${currentImage.altText}`}
                  >
                    <ResponsiveImage
                      src={currentImage.url}
                      alt={currentImage.altText}
                      width={1200}
                      height={1500}
                      sizes="(min-width: 1024px) 50vw, 100vw"
                      loading="eager"
                      fetchPriority="high"
                      className="aspect-[4/5] h-auto w-full object-cover"
                    />
                  </button>
                ) : (
                  <ShapeImagePlaceholder
                    shape={product.shape}
                    label={product.name}
                    className="aspect-[4/5] w-full"
                  />
                )}
                {images.length > 1 && (
                  <div
                    className="no-scrollbar mt-3 flex gap-2 overflow-x-auto"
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
                          onClick={() => setSelectedImage(idx)}
                          className={`relative h-[72px] w-[72px] shrink-0 overflow-hidden border transition-colors ${
                            selected ? "border-blue" : "border-line hover:border-blue"
                          }`}
                          aria-label={`Show image ${idx + 1}: ${img.altText}`}
                        >
                          <ResponsiveImage
                            src={img.url}
                            alt=""
                            width={144}
                            height={144}
                            sizes="72px"
                            ariaHidden
                            className="h-full w-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Sticky info panel */}
            <aside
              className="min-w-0 lg:sticky lg:top-24 lg:self-start"
              aria-label="Ring details and options"
            >
              <div className="-mt-1 hidden lg:block">
                <BackLink />
              </div>
              <nav aria-label="Breadcrumb" className="-mb-3 text-[13px] text-stone sm:mb-0">
                <ol className="flex flex-wrap items-start gap-1 sm:items-center">
                  <li>
                    <Link
                      to="/"
                      className="inline-flex min-h-[44px] min-w-[44px] items-start justify-center px-1 transition-colors hover:text-blue sm:items-center"
                    >
                      Home
                    </Link>
                  </li>
                  <li aria-hidden="true">/</li>
                  <li>
                    <Link
                      to="/rings"
                      className="inline-flex min-h-[44px] min-w-[44px] items-start justify-center px-1 transition-colors hover:text-blue sm:items-center"
                    >
                      Rings
                    </Link>
                  </li>
                  {product.shape ? (
                    <>
                      <li aria-hidden="true">/</li>
                      <li className="px-1 text-midnight" aria-current="page">
                        {formatShape(product.shape)}
                      </li>
                    </>
                  ) : null}
                </ol>
              </nav>

              <h1 className="mt-2 font-display text-[28px] leading-[1.15] text-midnight sm:text-[32px] sm:leading-[1.1]">
                {product.name}
              </h1>
              <p
                className="mt-2 font-display text-2xl text-midnight sm:text-3xl"
                aria-live="polite"
              >
                {formatPriceCents(displayPriceCents)}
              </p>
              <p className="mt-3 text-sm leading-6 text-stone">
                {product.category.name} in {selectedPurityLabel} {selectedMetalLabel}, set with{" "}
                {formatStone(product.stone).toLowerCase()}
                {product.shape ? `, ${formatShape(product.shape).toLowerCase()} cut` : ""}.
              </p>

              {/* Metal colour swatches with full names */}
              {metalGroup && selectedMetalOption && (
                <div className="mt-4 sm:mt-5">
                  <p className="label" aria-live="polite">
                    Metal
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Metal colour">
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
                          className={`inline-flex min-h-[48px] min-w-[104px] flex-1 basis-[104px] items-center gap-2.5 border px-3 py-2 text-left text-sm transition-colors ${
                            selected
                              ? "border-blue bg-white shadow-[inset_0_0_0_1px_rgb(var(--color-blue))]"
                              : "border-line bg-white hover:border-blue"
                          }`}
                        >
                          <span
                            className="block h-6 w-6 shrink-0 rounded-full border border-midnight/15"
                            style={{ background: swatchForOption(option) }}
                            aria-hidden="true"
                          />
                          <span className="min-w-0 whitespace-normal break-words text-midnight">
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
                  <p className="label">{purityGroup.label || "Purity"}</p>
                  <div
                    className="mt-2 flex flex-wrap gap-2"
                    role="group"
                    aria-label={purityGroup.label || "Purity"}
                  >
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
                          className={`min-h-[44px] rounded-[2px] border px-4 text-sm font-medium transition-colors ${
                            selected
                              ? "border-blue bg-blue text-paper"
                              : "border-blue bg-transparent text-blue hover:bg-blue/5"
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
                  <p className="label">{caratGroup.label || "Carat"}</p>
                  <div
                    className="mt-2 flex flex-wrap gap-2"
                    role="group"
                    aria-label={caratGroup.label || "Carat"}
                  >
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
                          className={`min-h-[44px] rounded-[2px] border px-4 text-sm font-medium transition-colors ${
                            selected
                              ? "border-blue bg-blue text-paper"
                              : "border-blue bg-transparent text-blue hover:bg-blue/5"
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
                  <label htmlFor="ring-size" className="label">
                    Ring size
                  </label>
                  <button
                    ref={sizeGuideBtnRef}
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="inline-flex min-h-[44px] items-center text-sm font-medium text-blue underline decoration-blue/50 underline-offset-4 transition-colors hover:text-midnight"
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
                    setSizeMissing(false);
                    setConfirmation(null);
                  }}
                  aria-invalid={sizeMissing}
                  aria-describedby={sizeMissing ? "ring-size-error" : undefined}
                  className={`input-base mt-1 ${sizeMissing ? "border-danger" : ""}`}
                >
                  <option value="" disabled>
                    Select size
                  </option>
                  {variants.map((v) => {
                    const out = v.stock <= 0;
                    return (
                      <option key={v.id} value={v.id} disabled={out}>
                        Size {v.ringSize}
                        {out ? " (out of stock)" : ""}
                      </option>
                    );
                  })}
                </select>
                {sizeMissing ? (
                  <p id="ring-size-error" role="alert" className="mt-2 text-sm text-danger">
                    Choose a ring size first.
                  </p>
                ) : null}
                {selectedVariant && selectedVariant.priceAdjustment ? (
                  <p className="mt-2 text-xs text-stone">
                    Size {selectedVariant.ringSize} includes a{" "}
                    {adjustmentSuffix(selectedVariant.priceAdjustment).trim()} price adjustment.
                  </p>
                ) : null}
              </div>

              {/* Engraving */}
              <div className="mt-3 border-t border-line pt-1 sm:mt-5">
                <button
                  type="button"
                  onClick={() => setEngravingOpen((v) => !v)}
                  aria-expanded={engravingOpen}
                  aria-controls="engraving-panel"
                  className="flex min-h-[44px] w-full items-center justify-between gap-4 py-2 text-left"
                >
                  <span className="text-sm font-medium text-midnight">
                    Add engraving (optional)
                    {settings && settings.engravingPriceCents > 0 ? (
                      <span className="ml-2 text-xs font-normal text-stone">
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
                      <span
                        id="engraving-count"
                        className="shrink-0 text-xs tabular-nums text-stone"
                      >
                        {engravingText.length}/{ENGRAVING_MAX_LENGTH}
                      </span>
                    </div>
                    {engravingInvalid && (
                      <p className="mt-1 text-xs text-danger" role="status">
                        Use letters, numbers, spaces and basic punctuation only.
                      </p>
                    )}
                    <div className="mt-3 rounded-sm border border-champagne bg-paper px-4 py-3">
                      <p className="label">Engraving preview</p>
                      <p
                        className="mt-1 break-words font-accent text-2xl text-midnight"
                        aria-live="polite"
                      >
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
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm text-midnight underline decoration-blue/50 underline-offset-4 transition-colors hover:text-blue"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    aria-hidden="true"
                  >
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
                  disabled={soldOut || engravingInvalid}
                  className="w-full"
                >
                  Add to bag
                </Button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={soldOut || engravingInvalid}
                  className="btn-secondary w-full"
                >
                  Buy now
                </button>
              </div>

              <ul className="mt-5 space-y-2 border-y border-line py-4" aria-label="Order facts">
                <li className="flex items-center gap-2.5">
                  <TrustLineIcon name="box" className="h-5 w-5 shrink-0 text-blue" />
                  <span className="text-[13px] leading-5 text-stone">
                    Dispatch in {product.dispatchDays} days
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <TrustLineIcon name="shield" className="h-5 w-5 shrink-0 text-blue" />
                  <span className="text-[13px] leading-5 text-stone">
                    Insured shipping to the USA
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <TrustLineIcon name="receipt" className="h-5 w-5 shrink-0 text-blue" />
                  <span className="text-[13px] leading-5 text-stone">Duties shown at checkout</span>
                </li>
              </ul>
              <DeliveryCheck
                dispatchDays={product.dispatchDays}
                deliveryText={settings?.ringPageSections?.timeline?.deliveryDaysText}
              />

              {confirmation && (
                <div
                  className="mt-4 flex flex-wrap items-center gap-x-1 rounded-sm border border-line border-l-2 border-l-blue bg-mist px-4 py-2 text-sm text-midnight"
                  role="status"
                  aria-live="polite"
                >
                  <span>{confirmation}</span>
                  <Link to="/cart" className="text-link inline-flex min-h-[44px] items-center">
                    View bag
                  </Link>
                </div>
              )}

              {soldOut && (
                <p className="mt-3 text-sm text-stone">Every size of this ring is out of stock.</p>
              )}
              {selectedVariant && engravingInvalid && (
                <p className="mt-3 text-sm text-danger">Fix the engraving text to continue.</p>
              )}

              {/* Returns line */}
              <p className="mt-4">
                <Link
                  to="/returns"
                  className="inline-flex min-h-[44px] items-center text-sm text-midnight underline decoration-blue/50 underline-offset-4 transition-colors hover:text-blue"
                >
                  {returnsLine}
                </Link>
              </p>
            </aside>
          </div>
        </div>

        <TrueSizeSection
          shape={product.shape}
          stone={product.stone}
          carats={caratGroup?.options ?? []}
          selected={selectedCaratOption}
          onSelect={(value) => selectOption("CARAT", value)}
          size={selectedVariant?.ringSize ?? null}
          metal={selectedMetalOption?.value ?? product.metal}
        />

        {/* Full-width story band with a lifestyle photo */}
        <section
          className="on-dark relative isolate overflow-hidden bg-midnight py-16 text-paper md:py-24"
          aria-labelledby="ring-story-heading"
        >
          <div className="container-page grid items-center gap-4 sm:gap-10 lg:grid-cols-12 lg:gap-16">
            <div className="mx-auto w-[70%] min-w-0 sm:mx-0 sm:w-auto lg:col-span-5">
              <MediaFrame tone="dark" className="aspect-square sm:aspect-[4/5]">
                {storyImageUrl ? (
                  <ResponsiveImage
                    src={storyImageUrl}
                    alt={product.onHandImageUrl ? `${product.name} on hand` : product.name}
                    width={1000}
                    height={1250}
                    sizes="(min-width: 1024px) 40vw, 70vw"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ShapeImagePlaceholder
                    shape={product.shape}
                    label={product.name}
                    className="h-full w-full"
                  />
                )}
              </MediaFrame>
            </div>
            <div className="min-w-0 text-center sm:text-left lg:col-span-7">
              <h2
                id="ring-story-heading"
                className="font-display text-[26px] leading-[1.15] text-paper sm:text-4xl sm:leading-[1.06] md:text-5xl"
              >
                {product.name}
              </h2>
              <div className="mt-2 flex justify-center sm:mt-5 sm:justify-start">
                <span className="block h-px w-12 bg-champagne" aria-hidden="true" />
              </div>
              <p className="mt-2 whitespace-pre-line font-accent text-sm leading-6 text-paper/90 sm:mt-6 sm:text-2xl sm:leading-[1.4] md:text-[1.85rem]">
                {product.description}
              </p>
            </div>
          </div>
        </section>

        <div className="container-page">
          <div className="mt-8 grid gap-8 sm:mt-14 md:mt-20 lg:grid-cols-2 lg:gap-12">
            {/* Your ring summary */}
            <section
              className="border border-line bg-mist p-6 md:p-8"
              aria-labelledby="your-ring-heading"
            >
              <h2
                id="your-ring-heading"
                className="font-display text-2xl text-midnight md:text-3xl"
              >
                Your ring
              </h2>
              <div className="mt-3">
                <span className="block h-px w-12 bg-champagne" aria-hidden="true" />
              </div>
              <dl className="mt-5 space-y-4" aria-live="polite">
                <div className="flex items-center gap-3">
                  <div
                    className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-blue/40"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full w-full"
                      style={{ background: metalThumbBackground }}
                    />
                  </div>
                  <div className="min-w-0">
                    <dt className="label">Metal</dt>
                    <dd className="mt-0.5 text-sm text-midnight">{metalSummary || "\u2014"}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-blue/40 bg-paper text-blue"
                    aria-hidden="true"
                  >
                    <StyleIcon style={product.style} className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <dt className="label">Setting</dt>
                    <dd className="mt-0.5 text-sm text-midnight">{settingSummary}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-blue/40 bg-paper text-blue"
                    aria-hidden="true"
                  >
                    <ShapeIcon shape={product.shape ?? ""} className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <dt className="label">
                      {product.stone === "DIAMOND" ? "Diamond" : formatStone(product.stone)}
                    </dt>
                    <dd className="mt-0.5 text-sm text-midnight">{diamondSummary}</dd>
                  </div>
                </div>
                {normalizedEngraving && !engravingInvalid && (
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-blue/40 bg-paper font-accent text-base text-blue"
                      aria-hidden="true"
                    >
                      Aa
                    </div>
                    <div className="min-w-0">
                      <dt className="label">Engraving</dt>
                      <dd className="mt-0.5 break-words text-sm text-midnight">
                        &ldquo;{normalizedEngraving}&rdquo;
                      </dd>
                    </div>
                  </div>
                )}
              </dl>
            </section>

            {/* Details / Care / Shipping tabs */}
            <div className="min-w-0">
              <div
                role="tablist"
                aria-label="Ring information"
                className="flex flex-wrap gap-1 border-b border-line"
              >
                {(
                  [
                    { id: "details", label: "Details" },
                    { id: "care", label: "Care" },
                    { id: "shipping", label: "Shipping & returns" },
                  ] as const
                ).map((tab) => {
                  const selected = infoTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`ring-tab-${tab.id}`}
                      aria-selected={selected}
                      aria-controls={`ring-panel-${tab.id}`}
                      onClick={() => setInfoTab(tab.id)}
                      className="tab-btn normal-case tracking-normal"
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div
                id="ring-panel-details"
                role="tabpanel"
                aria-labelledby="ring-tab-details"
                hidden={infoTab !== "details"}
                tabIndex={0}
                className="py-5 text-sm leading-7 text-stone"
              >
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                  <div>
                    <dt className="text-stone">Metal</dt>
                    <dd className="mt-1 text-midnight">{formatMetal(product.metal)}</dd>
                  </div>
                  <div>
                    <dt className="text-stone">Purity</dt>
                    <dd className="mt-1 text-midnight">{product.purity}</dd>
                  </div>
                  <div>
                    <dt className="text-stone">Stone</dt>
                    <dd className="mt-1 text-midnight">{formatStone(product.stone)}</dd>
                  </div>
                  {product.shape ? (
                    <div>
                      <dt className="text-stone">Shape</dt>
                      <dd className="mt-1 text-midnight">{formatShape(product.shape)}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-stone">Weight</dt>
                    <dd className="mt-1 text-midnight">{product.weightGrams} g</dd>
                  </div>
                  <div>
                    <dt className="text-stone">Style</dt>
                    <dd className="mt-1 text-midnight">{formatEnumLabel(product.style)}</dd>
                  </div>
                </dl>
              </div>

              <div
                id="ring-panel-care"
                role="tabpanel"
                aria-labelledby="ring-tab-care"
                hidden={infoTab !== "care"}
                tabIndex={0}
                className="space-y-3 py-5 text-sm leading-7 text-stone"
              >
                <p>
                  Keep your ring away from harsh chemicals, lotions and perfume, and remove it
                  before swimming, showering or exercising.
                </p>
                <p>
                  Store it separately in a soft pouch or box to prevent scratches. Clean gently with
                  a soft, dry cloth; for a deeper clean, use warm water with a drop of mild soap and
                  a soft brush, then dry thoroughly.
                </p>
              </div>

              <div
                id="ring-panel-shipping"
                role="tabpanel"
                aria-labelledby="ring-tab-shipping"
                hidden={infoTab !== "shipping"}
                tabIndex={0}
                className="py-5 text-sm leading-7 text-stone"
              >
                {settingsLoading ? (
                  <p>Loading shipping details…</p>
                ) : settingsError || !settings ? (
                  <div className="space-y-3">
                    <p>Shipping and import duties are calculated at checkout.</p>
                    <p>
                      See our{" "}
                      <Link
                        to="/shipping"
                        className="text-link inline-flex min-h-[44px] items-center"
                      >
                        Shipping
                      </Link>{" "}
                      and{" "}
                      <Link
                        to="/returns"
                        className="text-link inline-flex min-h-[44px] items-center"
                      >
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
                        <dd className="mt-1 text-midnight">
                          {formatPriceCents(settings.shippingFeeCents)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-stone">US import duties</dt>
                        <dd className="mt-1 text-midnight">
                          {settings.importDutyPercent}% of subtotal
                        </dd>
                      </div>
                    </dl>
                    <p>
                      Shipping is a flat fee and import duties are calculated at checkout. Orders
                      are shipped insured to addresses in the United States.
                    </p>
                    <p>
                      See our{" "}
                      <Link
                        to="/shipping"
                        className="text-link inline-flex min-h-[44px] items-center"
                      >
                        Shipping
                      </Link>{" "}
                      and{" "}
                      <Link
                        to="/returns"
                        className="text-link inline-flex min-h-[44px] items-center"
                      >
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
            <section
              className="mt-8 border-t border-line pt-8 sm:mt-20 sm:pt-12"
              aria-labelledby="related-heading"
            >
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
                <h2
                  id="related-heading"
                  className="font-display text-3xl text-midnight md:text-4xl"
                >
                  You may also love
                </h2>
                <Link
                  to="/rings"
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-blue transition-colors hover:text-midnight"
                >
                  View all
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
        className="fixed inset-x-0 bottom-0 z-40 border-t border-blue/40 bg-paper/95 px-4 pt-3 shadow-float backdrop-blur lg:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        role="region"
        aria-label="Add to bag"
      >
        <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
          <p className="font-display text-2xl text-midnight" aria-live="polite">
            {formatPriceCents(displayPriceCents)}
          </p>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={soldOut || engravingInvalid}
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
          className="on-dark fixed inset-0 z-[80] flex flex-col bg-midnight/95 text-paper"
          role="dialog"
          aria-modal="true"
          aria-label={`Image zoom: ${currentImage.altText}`}
        >
          <div className="flex items-center justify-between px-4 py-4 text-paper md:px-6">
            <p className="text-sm">
              {product.name}{" "}
              <span className="text-paper/70">
                image {imageIndex + 1} of {images.length}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="min-h-[44px] border border-paper/40 px-3 py-2 text-sm font-medium text-paper transition-colors hover:border-serenity hover:text-serenity"
                aria-pressed={zoomed}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
              >
                {zoomed ? "Zoom out" : "Zoom in"}
              </button>
              <button
                type="button"
                onClick={closeZoom}
                className="inline-flex h-11 w-11 items-center justify-center text-paper transition-colors hover:text-serenity"
                aria-label="Close zoom"
                autoFocus
              >
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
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
                className={
                  zoomed
                    ? "h-auto w-[min(1400px,160vw)] max-w-none"
                    : "max-h-[78vh] w-auto max-w-full"
                }
              />
            </button>
          </div>
          {images.length > 1 && (
            <div className="flex items-center justify-center gap-4 pb-6">
              <button
                type="button"
                onClick={prevImage}
                className="min-h-[44px] border border-paper/40 px-4 py-3 text-sm font-medium text-paper transition-colors hover:border-serenity hover:text-serenity"
                aria-label="Previous image"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={nextImage}
                className="min-h-[44px] border border-paper/40 px-4 py-3 text-sm font-medium text-paper transition-colors hover:border-serenity hover:text-serenity"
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

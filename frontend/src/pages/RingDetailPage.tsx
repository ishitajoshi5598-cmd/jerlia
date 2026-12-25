import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { BackLink } from "../components/BackLink";
import { BuildSteps } from "../components/BuildSteps";
import { SaveRingButton } from "../components/SaveRingButton";
import { StoneTypeDialog } from "../components/StoneTypeDialog";
import { TrustIcon as TrustLineIcon } from "../components/graphics/TrustIcons";
import { Button } from "../components/Button";
import { LinkButton } from "../components/LinkButton";
import { GalleryProductCard } from "../components/GalleryProductCard";
import { ResponsiveImage } from "../components/ResponsiveImage";
import { ErrorState } from "../components/ErrorState";
import { PairItWithSection, PromiseSection, TimelineSection } from "../components/RingPageSections";
import { RingGallery } from "../components/RingGallery";
import { RingFacts, RingDisclosure, type RingFact } from "../components/RingFacts";
import {
  CaratPicker,
  MetalPicker,
  PurityPicker,
  SizePicker,
} from "../components/RingOptionPickers";
import { PairCards } from "../components/PairCard";
import { BuyerQuestions } from "../components/BuyerQuestions";
import { formatStoneSize, parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import { EngravingPreview } from "../components/EngravingPreview";
import { TrueSizeSection } from "../components/TrueSizeSection";
import { circumferenceForSize, readSavedSize } from "../lib/ringSize";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useStickyPanel } from "../lib/useStickyPanel";
import { defaultSelections, fitPurity, puritiesForMetal, sortCarats } from "../lib/ringOptions";
import { absoluteUrl, productJsonLd } from "../lib/seo";
import { fromPriceCents } from "../lib/productPrice";
import { JsonLd } from "../components/JsonLd";
import { API_BASE } from "../lib/apiBase";
import { settingPriceCents, stoneFits, updateBuild } from "../lib/ringBuild";
import { useBuildParts } from "../lib/useBuildParts";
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
import { flyToBag } from "../lib/flyToBag";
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
  const [stoneOpen, setStoneOpen] = useState(false);
  const build = useBuildParts();
  const [engravingText, setEngravingText] = useState("");
  const [engravingOpen, setEngravingOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<{ ok: boolean; text: string } | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [buyButtonsVisible, setBuyButtonsVisible] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState(false);
  const mainAddRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const sizeGuideBtnRef = useRef<HTMLButtonElement | null>(null);
  const hintBtnRef = useRef<HTMLButtonElement | null>(null);
  const zoomOpener = useRef<HTMLElement | null>(null);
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
      setSelectedOptions(
        defaultSelections(json.product, { metal: requestedMetal, carat: requestedCarat }),
      );
      setStoneOpen(false);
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
  const panelTop = useStickyPanel(panelRef, product !== null);

  // The buy bar steps aside while the real buy buttons are on screen.
  useEffect(() => {
    const buttons = mainAddRef.current;
    if (!buttons || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === buttons) setBuyButtonsVisible(entry.isIntersecting);
        else setFooterVisible(entry.isIntersecting);
      }
    });
    observer.observe(buttons);
    const footer = document.querySelector("footer");
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, [product]);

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
  const caratOptions = sortCarats(caratGroup?.options ?? []);

  const selectedMetalOption = metalGroup
    ? (metalGroup.options.find((o) => o.value === selectedOptions.METAL_COLOUR) ??
      metalGroup.options[0])
    : null;
  const selectedPurityOption = purityGroup
    ? (purityGroup.options.find((o) => o.value === selectedOptions.PURITY) ??
      purityGroup.options[0])
    : null;
  const purityOptions = puritiesForMetal(selectedMetalOption?.value, purityGroup?.options ?? []);
  const selectedCaratOption = caratGroup
    ? (caratGroup.options.find((o) => o.value === selectedOptions.CARAT) ?? caratGroup.options[0])
    : null;

  const optionAdjustmentCents = useMemo(() => {
    if (!product) return 0;
    let total = 0;
    for (const group of product.optionGroups ?? []) {
      const option = group.options.find((o) => o.value === selectedOptions[group.kind]);
      if (option) total += option.priceAdjustment;
    }
    return total;
  }, [product, selectedOptions]);

  const engravingValidation = validateEngravingInput(engravingText);
  const engravingTrimmed = engravingValidation.trimmed;
  const engravingInvalid = engravingValidation.invalid;
  const normalizedEngraving = engravingValidation.normalized;
  const engravingPriceCents = normalizedEngraving ? (settings?.engravingPriceCents ?? 0) : 0;

  const isSetting = product?.isSetting === true;
  const displayPriceCents = !product
    ? 0
    : isSetting
      ? settingPriceCents(product, {
          metal: selectedMetalOption?.value ?? null,
          purity: selectedPurityOption?.value ?? null,
        })
      : product.basePrice +
        (selectedVariant?.priceAdjustment ?? 0) +
        optionAdjustmentCents +
        engravingPriceCents;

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

  // Says so when the chosen colour has no photos of its own.
  const photoMetal = images.find((img) => img.metal)?.metal ?? null;
  const photosDiffer = Boolean(
    selectedMetalValue && photoMetal && photoMetal !== selectedMetalValue,
  );

  const chosenOptions: SelectedOption[] = useMemo(() => {
    if (!product) return [];
    const chosen: SelectedOption[] = [];
    for (const group of product.optionGroups ?? []) {
      const value = selectedOptions[group.kind];
      if (value) chosen.push({ kind: group.kind, value });
    }
    return chosen;
  }, [product, selectedOptions]);

  function selectOption(kind: ProductOptionGroup["kind"], value: string) {
    setSelectedOptions((prev) =>
      fitPurity(product?.optionGroups ?? [], { ...prev, [kind]: value }),
    );
    if (kind === "METAL_COLOUR") {
      setSelectedImage(0);
    }
    setZoomed(false);
    setConfirmation(null);
  }

  // Without a size, the best-stocked size holds a piece until the size is confirmed.
  const bagVariant =
    selectedVariant ??
    variants.reduce<(typeof variants)[number] | null>(
      (best, variant) => (variant.stock > (best?.stock ?? 0) ? variant : best),
      null,
    );
  const canPurchase = Boolean(bagVariant && bagVariant.stock > 0 && !engravingInvalid);
  const soldOut = variants.length > 0 && variants.every((v) => v.stock <= 0);

  function addConfiguredRing(): { ok: boolean; message?: string } {
    if (!product || !bagVariant) return { ok: false };
    if (bagVariant.stock <= 0) return { ok: false };
    if (engravingInvalid) {
      return {
        ok: false,
        message: "Please fix the engraving text before adding this ring to your bag.",
      };
    }
    const input = {
      variantId: bagVariant.id,
      sizeToConfirm: !selectedVariant,
      quantity: 1,
      selectedOptions: chosenOptions,
      engravingText: normalizedEngraving,
    };
    const key = lineKey(input);
    const before = readCart().find((i) => lineKey(i) === key)?.quantity ?? 0;
    addToCart(input, bagVariant.stock);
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
      message: selectedVariant
        ? `Added to your bag: ${product.name} (size ${selectedVariant.ringSize}).`
        : `Added to your bag: ${product.name}. We will contact you to confirm the size.`,
    };
  }

  // The button says "Added" for a moment, then is ready again.
  useEffect(() => {
    if (!justAdded) return;
    const timer = window.setTimeout(() => setJustAdded(false), 2500);
    return () => window.clearTimeout(timer);
  }, [justAdded]);

  function handleAddToCart(event: React.MouseEvent<HTMLElement>) {
    const result = addConfiguredRing();
    if (result.ok) {
      setJustAdded(true);
      flyToBag(event.currentTarget, images[0]?.url);
    }
    if (result.message) setConfirmation({ ok: result.ok, text: result.message });
  }

  /** Keeps this setting, then asks for a stone unless one that fits is waiting. */
  function chooseStone() {
    if (!product) return;
    updateBuild({
      setting: {
        slug: product.slug,
        metal: selectedMetalOption?.value ?? null,
        purity: selectedPurityOption?.value ?? null,
      },
    });
    if (build.stone && build.stoneCents !== null && stoneFits(product, build.stone)) {
      navigate("/build/ring");
    } else if (build.prices?.length) {
      setStoneOpen(true);
    } else {
      navigate("/build/stone");
    }
  }

  function handleBuyNow() {
    if (!canPurchase) return;
    addConfiguredRing();
    navigate("/checkout");
  }

  function openZoom(index: number) {
    zoomOpener.current = document.activeElement as HTMLElement | null;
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

  // Return focus to the photo that opened the lightbox.
  useEffect(() => {
    if (zoomOpen || !zoomOpener.current) return;
    zoomOpener.current.focus({ preventScroll: true });
    zoomOpener.current = null;
  }, [zoomOpen]);

  if (loading) {
    return (
      <Layout>
        <main className="container-page py-10 md:py-16" aria-busy="true">
          <p className="text-sm text-stone">Loading ring…</p>
          <div className="mt-8 grid animate-pulse gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="aspect-square bg-mist" />
              <div className="mt-3 grid grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="aspect-square bg-mist" />
                ))}
              </div>
            </div>
            <div className="space-y-4 lg:col-span-5">
              <div className="h-3 w-24 bg-mist" />
              <div className="h-10 w-3/4 bg-mist" />
              <div className="h-5 w-20 bg-mist" />
              <div className="h-24 w-full bg-mist" />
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
  const metalSummary = [selectedPurityLabel, selectedMetalLabel.toLowerCase()]
    .filter(Boolean)
    .join(" ");
  const stoneSummary = [
    selectedCaratOption?.label ?? null,
    product.shape ? formatShape(product.shape).toLowerCase() : null,
    formatStone(product.stone).toLowerCase(),
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/^[a-z]/, (letter) => letter.toUpperCase());
  const facts: RingFact[] = [
    { label: "Metal", value: metalSummary },
    ...(isSetting
      ? [{ label: "Stone", value: "You choose it next" }]
      : product.stone === "NONE"
        ? []
        : [{ label: "Stone", value: stoneSummary }]),
    { label: "Style", value: formatEnumLabel(product.style) },
    ...(isSetting
      ? []
      : [
          {
            label: "Ring size",
            value: selectedVariant ? `US ${selectedVariant.ringSize}` : "Not chosen yet",
          },
        ]),
    ...(normalizedEngraving && !engravingInvalid
      ? [{ label: "Engraving", value: normalizedEngraving }]
      : []),
    { label: "Weight", value: `About ${product.weightGrams} g` },
  ];
  // A ring sold in one metal still shows that colour.
  const ringMetal = { value: product.metal, label: formatMetal(product.metal), priceAdjustment: 0 };
  const pairs = product.pairsWith ?? [];
  const stoneSize = stoneSizeMm(
    product.shape,
    parseCarat(selectedCaratOption?.value),
    product.stone,
  );
  const describeOption = (option: { label: string; priceAdjustment: number }) =>
    `${option.label}${adjustmentSuffix(option.priceAdjustment)}`;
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
  return (
    <Layout hideBackLink>
      {/* A setting's price is not the price of a ring, so search engines get none. */}
      {isSetting ? null : <JsonLd id="product-jsonld" data={productLd} />}
      <main className="pb-28 md:pb-24 lg:pb-12">
        <div className="container-page pt-4">
          {isSetting ? (
            <div className="mb-6 lg:mb-5">
              <BuildSteps current={0} parts={build} />
            </div>
          ) : null}
          <div className="grid gap-4 sm:gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
            <div className="min-w-0">
              <div className="-mt-3 mb-1 lg:hidden">
                <BackLink />
              </div>
              <RingGallery
                images={images}
                shape={product.shape}
                name={product.name}
                videoUrl={product.videoUrl}
                onOpen={openZoom}
              />
            </div>

            {/* Sticky info panel */}
            <aside
              ref={panelRef}
              style={{ top: panelTop }}
              className="min-w-0 lg:sticky lg:self-start"
              aria-label="Ring details and options"
            >
              <div className="-mt-3 hidden items-center justify-between gap-4 lg:flex">
                <BackLink />
                <nav aria-label="Breadcrumb" className="text-[13px] text-stone">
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
              </div>

              <div className="flex items-start justify-between gap-2">
                <h1 className="min-w-0 font-display text-[28px] leading-[1.15] text-midnight sm:text-[32px] sm:leading-[1.1] lg:mt-1 lg:text-[28px]">
                  {product.name}
                </h1>
                <SaveRingButton slug={product.slug} name={product.name} className="-mr-2.5" />
              </div>
              <div className="lg:flex lg:flex-wrap lg:items-baseline lg:gap-x-4">
                <p
                  className="mt-2 font-display text-2xl text-midnight sm:text-3xl"
                  aria-live="polite"
                >
                  {formatPriceCents(displayPriceCents)}
                </p>
                <p className="mt-2 text-[15px] leading-6 text-stone lg:mt-0">
                  {isSetting
                    ? `Setting only, ${metalSummary}`
                    : product.stone === "NONE"
                      ? metalSummary
                      : `${stoneSummary}, ${metalSummary}`}
                </p>
              </div>

              <div className="mt-5 space-y-5 lg:mt-4 lg:space-y-4">
                <MetalPicker
                  options={metalGroup?.options ?? [ringMetal]}
                  selected={selectedMetalOption?.value ?? ringMetal.value}
                  onSelect={(value) => {
                    if (metalGroup) selectOption("METAL_COLOUR", value);
                  }}
                  swatch={swatchForOption}
                  describe={describeOption}
                />
                {photosDiffer && photoMetal ? (
                  <p className="!mt-2 text-sm leading-6 text-stone">
                    Photos show this ring in {formatMetal(photoMetal).toLowerCase()}.
                  </p>
                ) : null}
                {selectedPurityOption ? (
                  <PurityPicker
                    options={
                      metalGroup
                        ? purityOptions
                        : puritiesForMetal(product.metal, purityGroup?.options ?? [])
                    }
                    selected={selectedPurityOption.value}
                    onSelect={(value) => selectOption("PURITY", value)}
                    describe={describeOption}
                  />
                ) : null}
                {!isSetting && caratGroup && selectedCaratOption ? (
                  <CaratPicker
                    shape={product.shape}
                    stone={product.stone}
                    note={stoneSize ? `about ${formatStoneSize(stoneSize)}` : null}
                    options={caratOptions}
                    selected={selectedCaratOption.value}
                    onSelect={(value) => selectOption("CARAT", value)}
                    describe={describeOption}
                  />
                ) : null}
                {isSetting ? null : (
                  <div>
                    <SizePicker
                      variants={variants}
                      selectedId={selectedVariantId}
                      onSelect={(id) => {
                        setSelectedVariantId(id);
                        setConfirmation(null);
                      }}
                      guide={
                        <button
                          ref={sizeGuideBtnRef}
                          type="button"
                          onClick={() => setSizeGuideOpen(true)}
                          className="inline-flex min-h-[44px] items-center text-sm font-medium text-blue underline decoration-blue/50 underline-offset-4 transition-colors hover:text-midnight"
                        >
                          Find your size
                        </button>
                      }
                    />
                    {selectedVariant?.priceAdjustment ? (
                      <p className="mt-2 text-[13px] text-stone">
                        Size {selectedVariant.ringSize} includes a{" "}
                        {adjustmentSuffix(selectedVariant.priceAdjustment).trim()} price adjustment.
                      </p>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Engraving and hint: one line on computers */}
              <div className="lg:mt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-x-8 lg:border-t lg:border-line lg:pt-1">
                <div
                  className={
                    isSetting
                      ? "hidden"
                      : "mt-3 border-t border-line pt-1 sm:mt-5 lg:mt-0 lg:border-t-0 lg:pt-0"
                  }
                >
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
                      <EngravingPreview
                        text={engravingTrimmed}
                        metal={selectedMetalOption?.value ?? product.metal}
                      />
                    </div>
                  )}
                </div>

                <div className="mt-1 lg:mt-0">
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
              </div>

              {/* Add to bag / Buy it now */}
              <div
                ref={mainAddRef}
                className={`mt-3 space-y-3 lg:mt-2 ${isSetting ? "" : "lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0"}`}
              >
                {isSetting ? (
                  <>
                    <button
                      type="button"
                      onClick={chooseStone}
                      disabled={soldOut}
                      className="btn-primary w-full"
                    >
                      Add a centre stone
                    </button>
                    <p className="text-[13px] leading-5 text-stone">
                      Next you choose the stone, then your ring size and engraving.
                    </p>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={soldOut || engravingInvalid}
                      className="w-full gap-2"
                    >
                      {justAdded ? (
                        <>
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            aria-hidden="true"
                          >
                            <path d="m5 12.5 4.5 4.5L19 7.5" pathLength={1} className="tick-draw" />
                          </svg>
                          Added
                        </>
                      ) : (
                        "Add to bag"
                      )}
                    </Button>
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      disabled={soldOut || engravingInvalid}
                      className="btn-secondary w-full"
                    >
                      Buy now
                    </button>
                  </>
                )}
              </div>

              {confirmation && (
                <div
                  className="mt-4 flex flex-wrap items-center gap-x-1 rounded-sm border border-line border-l-2 border-l-blue bg-mist px-4 py-2 text-sm text-midnight"
                  role="status"
                  aria-live="polite"
                >
                  <span>{confirmation.text}</span>
                  <Link to="/cart" className="text-link inline-flex min-h-[44px] items-center">
                    View bag
                  </Link>
                </div>
              )}

              <ul
                className="mt-5 space-y-2 border-y border-line py-4 xl:grid xl:grid-cols-2 xl:gap-4 xl:space-y-0"
                aria-label="Order facts"
              >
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
              {soldOut && (
                <p className="mt-3 text-sm text-stone">Every size of this ring is out of stock.</p>
              )}
              {engravingInvalid && (
                <p className="mt-3 text-sm text-danger">Fix the engraving text to continue.</p>
              )}

              {/* Returns line */}
              <p className="mt-4 lg:mt-1">
                <Link
                  to="/returns"
                  className="inline-flex min-h-[44px] items-center text-sm text-midnight underline decoration-blue/50 underline-offset-4 transition-colors hover:text-blue"
                >
                  {returnsLine}
                </Link>
              </p>
              {pairs.length > 0 && pairs.length < 3 ? <PairCards products={pairs} /> : null}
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

        <div className="container-page">
          <RingFacts description={product.description} facts={facts}>
            {product.detailBoxes?.map((box, index) => (
              <RingDisclosure key={index} title={box.title}>
                <p className="whitespace-pre-line break-words">{box.text}</p>
              </RingDisclosure>
            ))}
            <RingDisclosure title="Care">
              <p>
                Keep your ring away from harsh chemicals, lotions and perfume, and remove it before
                swimming, showering or exercising.
              </p>
              <p>
                Store it separately in a soft pouch or box to prevent scratches. Clean gently with a
                soft, dry cloth. For a deeper clean, use warm water with a drop of mild soap and a
                soft brush, then dry thoroughly.
              </p>
            </RingDisclosure>
            <RingDisclosure title="Shipping and returns">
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
                    Shipping is a flat fee and import duties are calculated at checkout. Orders are
                    shipped insured to addresses in the United States.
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
                    <Link to="/returns" className="text-link inline-flex min-h-[44px] items-center">
                      Returns
                    </Link>{" "}
                    pages for full details.
                  </p>
                </div>
              )}
            </RingDisclosure>
            <BuyerQuestions
              madeToOrder={product.madeToOrder}
              engraved={Boolean(normalizedEngraving)}
              onSizeGuide={() => setSizeGuideOpen(true)}
            />
          </RingFacts>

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
          {pairs.length > 2 ? <PairItWithSection products={pairs} /> : null}

          {/* You may also love */}
          {related.length > 0 && (
            <section
              className="mt-8 border-t border-line pt-8 sm:mt-20 sm:pt-12 lg:mt-16"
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

      {/* Buy bar: price, what is chosen and the next step */}
      <div
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-blue/40 bg-paper px-4 pt-3 shadow-float transition-[transform,visibility] duration-200 ${
          buyButtonsVisible
            ? "invisible translate-y-full"
            : footerVisible
              ? "translate-y-0 lg:invisible lg:translate-y-full"
              : "translate-y-0"
        }`}
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        role="region"
        aria-label={isSetting ? "Add a centre stone" : "Add to bag"}
      >
        <div className="mx-auto flex max-w-xl items-center justify-between gap-4 lg:max-w-content lg:px-8">
          <p className="hidden min-w-0 flex-1 truncate font-display text-lg text-midnight lg:block">
            {product.name}
          </p>
          <div className="min-w-0 lg:text-right">
            <p className="font-display text-xl leading-tight text-midnight">
              {formatPriceCents(displayPriceCents)}
            </p>
            <p className="truncate text-[13px] leading-5 text-stone">
              {confirmation?.ok
                ? "Added to your bag"
                : [
                    isSetting ? "Setting only" : (selectedCaratOption?.label ?? null),
                    selectedMetalLabel,
                    selectedVariant ? `size ${selectedVariant.ringSize}` : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
            </p>
          </div>
          {confirmation?.ok ? (
            <Link to="/cart" className="btn-primary min-h-[48px] shrink-0 px-6 text-sm">
              View bag
            </Link>
          ) : isSetting ? (
            <button
              type="button"
              onClick={chooseStone}
              disabled={soldOut}
              className="btn-primary min-h-[48px] shrink-0 px-6 text-sm"
            >
              {soldOut ? "Out of stock" : "Add a centre stone"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={soldOut || engravingInvalid}
              className="btn-primary min-h-[48px] shrink-0 px-6 text-sm"
            >
              {soldOut ? "Out of stock" : "Add to bag"}
            </button>
          )}
        </div>
      </div>

      {stoneOpen && build.prices ? (
        <StoneTypeDialog
          prices={build.prices}
          shape={product.shape}
          carat={selectedCaratOption?.value}
          onClose={() => setStoneOpen(false)}
        />
      ) : null}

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

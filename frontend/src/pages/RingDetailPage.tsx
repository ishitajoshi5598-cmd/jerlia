import { addBusinessDays } from "../lib/shipsBy";
import { InStockChoices } from "../components/InStockChoices";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { BackLink } from "../components/BackLink";
import { BuildSteps } from "../components/BuildSteps";
import { Crumbs } from "../components/Crumbs";
import { DropHintDialog } from "../components/DropHintDialog";
import { RingSizeGuideModal } from "../components/RingSizeGuideModal";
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
  ChainLengthPicker,
  MetalPicker,
  PurityPicker,
  ShapeTiles,
  SizePicker,
} from "../components/RingOptionPickers";
import { ChainLengthDrawing } from "../components/ChainLengthDrawing";
import { PairCards } from "../components/PairCard";
import { BuyerQuestions } from "../components/BuyerQuestions";
import { formatStoneSize, parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import { EngravingBox } from "../components/EngravingBox";
import { TrueSizeSection } from "../components/TrueSizeSection";
import { readSavedSize } from "../lib/ringSize";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useStickyPanel } from "../lib/useStickyPanel";
import { defaultSelections, fitPurity, puritiesForMetal, sortCarats } from "../lib/ringOptions";
import { absoluteUrl, productJsonLd } from "../lib/seo";
import { fromPriceCents } from "../lib/productPrice";
import { JsonLd } from "../components/JsonLd";
import { API_BASE } from "../lib/apiBase";
import { settingPriceCents, shapesForSetting, stoneFits, updateBuild } from "../lib/ringBuild";
import { pictureFitsStyle, ringPicture } from "../lib/stonePictures";
import { lowestStoneCents, stoneListHref } from "../lib/stones";
import { useBuildParts } from "../lib/useBuildParts";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { formatPriceCents, formatPriceShort } from "../lib/format";
import { splitRingName } from "../lib/ringName";
import {
  METAL_OPTIONS,
  labelForStyle,
  formatMetal,
  formatShape,
  formatStone,
  metalSwatchBackground,
} from "../lib/catalog";
import {
  CATEGORY_RULES,
  categoryRules,
  isCategorySlug,
  productPath,
  type CategorySlug,
} from "../lib/categories";
import { flyToBag } from "../lib/flyToBag";
import { addToCart, lineKey, readCart, type SelectedOption } from "../lib/cart";
import { validateEngravingInput } from "../lib/engraving";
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

const GALLERY_NOUN: Record<CategorySlug, string> = {
  rings: "Ring",
  "wedding-rings": "Ring",
  necklaces: "Necklace",
  earrings: "Earring",
  bracelets: "Bracelet",
};

const FACTS_HEADING: Record<CategorySlug, string> = {
  rings: "Your ring",
  "wedding-rings": "Your ring",
  necklaces: "Your necklace",
  earrings: "Your earrings",
  bracelets: "Your bracelet",
};

const PAGE_TITLE_NOUN: Record<CategorySlug, string> = {
  rings: "Ring",
  "wedding-rings": "Wedding ring",
  necklaces: "Necklace",
  earrings: "Earrings",
  bracelets: "Bracelets",
};

const withArticle = (word: string) => `${/^[aeio]/.test(word) ? "an" : "a"} ${word}`;

/** Rings keep their original entry point. */
export function RingDetailPage() {
  return <ProductDetailPage category="rings" />;
}

/**
 * Shared product page for rings, wedding rings, necklaces and earrings.
 * `category` comes from the route; a product opened on the wrong category path
 * is redirected to its own URL.
 */
export function ProductDetailPage({ category }: { category: CategorySlug }) {
  const routeRules = CATEGORY_RULES[category];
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
  const [shapeChoice, setShapeChoice] = useState<string | null>(null);
  /** The stone weight wanted for a setting, once the customer picks one. */
  const [caratChoice, setCaratChoice] = useState<string | null>(null);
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
      if (!res.ok) throw new Error(`Unable to load this ${routeRules.itemNoun}.`);
      const json = (await res.json()) as DetailResponse;
      setData(json);
      setSelectedImage(0);
      const loadedRules = categoryRules(json.product.category?.slug);
      const loadedVariants = [...json.product.variants].sort(
        (a, b) => Number(a.ringSize) - Number(b.ringSize),
      );
      let initialVariantId: number | null = null;
      if (loadedRules.sizeType === "NONE") {
        // Earrings have a single size option, chosen for the customer.
        initialVariantId =
          loadedVariants.find((variant) => variant.stock > 0)?.id ??
          loadedVariants[0]?.id ??
          null;
      } else if (loadedRules.sizeType === "CHAIN_LENGTH") {
        // 18 in is the usual chain length, chosen first when it is in stock.
        const eighteen = loadedVariants.find(
          (variant) => variant.ringSize === "18" && variant.stock > 0,
        );
        const bestStocked = loadedVariants.reduce<(typeof loadedVariants)[number] | null>(
          (best, variant) =>
            variant.stock > 0 && variant.stock > (best?.stock ?? 0) ? variant : best,
          null,
        );
        initialVariantId = eighteen?.id ?? bestStocked?.id ?? null;
      } else {
        // Start on the size this visitor saved in the size guide, if we have it.
        const savedSize = readSavedSize();
        const savedVariant = savedSize
          ? loadedVariants.find(
              (variant) => Number(variant.ringSize) === Number(savedSize) && variant.stock > 0,
            )
          : undefined;
        initialVariantId = savedVariant?.id ?? null;
      }
      setSelectedVariantId(initialVariantId);
      setSelectedOptions(
        defaultSelections(json.product, { metal: requestedMetal, carat: requestedCarat }),
      );
      setStoneOpen(false);
      setEngravingText("");
      setCaratChoice(null);
      setSizeGuideOpen(false);
      setHintOpen(false);
      setZoomOpen(false);
      setZoomed(false);
      setConfirmation(null);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : `Unable to load this ${routeRules.itemNoun}.`,
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [slug, requestedCarat, requestedMetal, routeRules.itemNoun]);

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
  const productRules = categoryRules(product?.category?.slug ?? category);
  const supportsEngraving = productRules.allowsEngraving;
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

  const pageTitleNoun = PAGE_TITLE_NOUN[routeRules.slug];

  useDocumentTitle(
    loading
      ? `${pageTitleNoun} | Aaveri`
      : product
        ? `${product.name} | Aaveri`
        : notFound
          ? `${pageTitleNoun} not found | Aaveri`
          : `${pageTitleNoun} | Aaveri`,
    {
      description: product?.description,
      noindex: notFound,
      canonicalPath: product ? productPath(product) : undefined,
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
  // A setting starts at the weight in the link, or that of a stone already chosen.
  const wantedCarat = product?.isSetting
    ? (caratChoice ?? requestedCarat ?? build.stone?.carat)
    : selectedOptions.CARAT;
  const selectedCaratOption = caratGroup
    ? (caratGroup.options.find((o) => o.value === wantedCarat) ?? caratOptions[0])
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
  const engravingInvalid = supportsEngraving && engravingValidation.invalid;
  const normalizedEngraving = supportsEngraving ? engravingValidation.normalized : null;
  const engravingPriceCents = normalizedEngraving ? (settings?.engravingPriceCents ?? 0) : 0;

  const isSetting = product?.isSetting === true && productRules.allowsSetting;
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

  const photos = useMemo(() => {
    if (!metalImageValue) return baseImages;
    const tagged = baseImages.filter((img) => img.metal === metalImageValue);
    return tagged.length > 0 ? tagged : baseImages;
  }, [baseImages, metalImageValue]);

  // A setting is made for the cut the customer wants: theirs, the link's, or its stone's.
  const settingShapes = useMemo(
    () => (product?.isSetting ? shapesForSetting(product) : []),
    [product],
  );
  const settingShape =
    [
      shapeChoice,
      searchParams.get("shape"),
      build.setting?.slug === product?.slug ? build.setting?.shape : null,
      build.stone?.shape,
      product?.shape,
    ].find((shape) => shape && settingShapes.includes(shape)) ??
    settingShapes[0] ??
    null;

  // Our own picture leads when the photos show the setting with another cut.
  const hasPicture = Boolean(settingShape && product && pictureFitsStyle(product.style));
  const pictureFirst = hasPicture && settingShape !== product?.shape;
  const images = useMemo(() => {
    if (!settingShape || !hasPicture) return photos;
    const picture = ringPicture(settingShape, metalImageValue);
    const shown = {
      url: picture.url,
      altText: `${formatShape(settingShape)} stone on a plain band, computer-made picture`,
      sortOrder: 0,
      metal: null,
    };
    return pictureFirst ? [shown, ...photos] : [...photos.slice(0, 1), shown, ...photos.slice(1)];
  }, [photos, settingShape, hasPicture, metalImageValue, pictureFirst]);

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
    if (kind === "CARAT") setCaratChoice(value);
    if (kind === "METAL_COLOUR") {
      setSelectedImage(0);
    }
    setZoomed(false);
    setConfirmation(null);
  }

  // Rings can be added without a size and confirmed later; necklaces need a
  // chosen chain length; earrings use their single size option.
  const bagVariant = productRules.requiresVariantChoice
    ? selectedVariant && selectedVariant.stock > 0
      ? selectedVariant
      : null
    : selectedVariant ??
      (productRules.sizeType === "RING"
        ? variants.reduce<(typeof variants)[number] | null>(
            (best, variant) => (variant.stock > (best?.stock ?? 0) ? variant : best),
            null,
          )
        : (variants[0] ?? null));
  const canPurchase = Boolean(bagVariant && bagVariant.stock > 0 && !engravingInvalid);
  const soldOut = variants.length > 0 && variants.every((v) => v.stock <= 0);

  function addConfiguredRing(): { ok: boolean; message?: string } {
    if (!product || !bagVariant) return { ok: false };
    if (bagVariant.stock <= 0) return { ok: false };
    if (engravingInvalid) {
      return {
        ok: false,
        message: `Please fix the engraving text before adding this ${productRules.itemNoun} to your bag.`,
      };
    }
    const sizeToConfirm = productRules.canConfirmSizeLater && !selectedVariant;
    const input = {
      variantId: bagVariant.id,
      sizeToConfirm,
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
    const variantNote = selectedVariant
      ? productRules.sizeType === "CHAIN_LENGTH"
        ? ` (chain length ${selectedVariant.ringSize} in)`
        : productRules.sizeType === "RING"
          ? ` (size ${selectedVariant.ringSize})`
          : ""
      : "";
    return {
      ok: true,
      message: selectedVariant
        ? `Added to your bag: ${product.name}${variantNote}.`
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

  const stoneWaiting =
    product !== null &&
    build.stone !== null &&
    build.stoneCents !== null &&
    build.stone.shape === settingShape &&
    (!selectedCaratOption || build.stone.carat === selectedCaratOption.value) &&
    stoneFits(product, build.stone);

  /** Keeps this setting, then asks for a stone unless one that fits is waiting. */
  function chooseStone() {
    if (!product) return;
    // Carry the chosen size to the ring builder.
    const chosen = variants.find((variant) => variant.id === selectedVariantId);
    try {
      if (chosen) sessionStorage.setItem("aaveri-build-size", String(chosen.ringSize));
    } catch {
      // Without storage the builder simply asks again.
    }
    updateBuild({
      setting: {
        slug: product.slug,
        metal: selectedMetalOption?.value ?? null,
        purity: selectedPurityOption?.value ?? null,
        shape: settingShape,
      },
    });
    if (stoneWaiting) {
      navigate("/build/ring");
    } else if (build.prices?.length) {
      setStoneOpen(true);
    } else {
      navigate(stoneListHref({ shape: settingShape, carat: selectedCaratOption?.value }));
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

  // A product opened on another category's path goes to its own address.
  const actualCategorySlug =
    product && isCategorySlug(product.category?.slug) ? product.category.slug : null;
  if (product && actualCategorySlug && actualCategorySlug !== category) {
    const search = searchParams.toString();
    return (
      <Navigate
        replace
        to={`${productPath(actualCategorySlug, product.slug)}${search ? `?${search}` : ""}`}
      />
    );
  }

  if (loading) {
    return (
      <Layout>
        <main className="container-page py-10 md:py-16" aria-busy="true">
          <p className="text-sm text-stone">Loading {routeRules.itemNoun}…</p>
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
            We couldn&rsquo;t find that {routeRules.itemNoun}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-midnight">
            It may have been moved or is no longer in the collection. Explore the rest of the
            collection to find something you love.
          </p>
          <div className="mt-10">
            <LinkButton to={routeRules.path}>Explore {routeRules.itemNounPlural}</LinkButton>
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
            title={`Unable to load ${routeRules.itemNoun}`}
            message={error || "Something went wrong."}
            onRetry={load}
          />
          <div className="mt-8">
            <Link to={routeRules.path} className="text-link text-sm">
              Back to {routeRules.itemNounPlural}
            </Link>
          </div>
        </main>
      </Layout>
    );
  }

  const sizeType = product.category?.sizeType ?? productRules.sizeType;
  const itemNoun = productRules.itemNoun;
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
      ? [{ label: "Stone", value: `${[selectedCaratOption?.label, settingShape ? formatShape(settingShape).toLowerCase() : null].filter(Boolean).join(" ")}, you choose it next`.replace(/^, y/, "Y") }]
      : product.stone === "NONE"
        ? []
        : [{ label: "Stone", value: stoneSummary }]),
    { label: "Style", value: labelForStyle(product.style) },
    ...(isSetting
      ? []
      : sizeType === "CHAIN_LENGTH"
        ? [
            {
              label: productRules.sizeLabel ?? "Chain length",
              value: selectedVariant ? `${selectedVariant.ringSize} in` : "Not chosen yet",
            },
          ]
        : sizeType === "RING"
          ? [
              {
                label: "Ring size",
                value: selectedVariant ? `US ${selectedVariant.ringSize}` : "Not chosen yet",
              },
            ]
          : []),
    ...(normalizedEngraving && !engravingInvalid
      ? [{ label: "Engraving", value: normalizedEngraving }]
      : []),
    ...(product.sideStones ? [{ label: "Side stones", value: product.sideStones }] : []),
    ...(product.bandWidthMm ? [{ label: "Band width", value: `${Number(product.bandWidthMm)} mm` }] : []),
    ...(product.settingHeightMm
      ? [{ label: "Setting height", value: `${Number(product.settingHeightMm)} mm` }]
      : []),
    ...(product.weightGrams ? [{ label: "Weight", value: `About ${Number(product.weightGrams)} g` }] : []),
  ];
  // An item sold in one metal still shows that colour.
  const ringMetal = { value: product.metal, label: formatMetal(product.metal), priceAdjustment: 0 };
  const pairs = product.pairsWith ?? [];
  const stoneSize = stoneSizeMm(
    settingShape ?? product.shape,
    parseCarat(selectedCaratOption?.value),
    product.stone,
  );
  const labFromCents = lowestStoneCents(build.prices, "LAB_DIAMOND", selectedCaratOption?.value);
  const describeOption = (option: { label: string; priceAdjustment: number }) =>
    `${option.label}${adjustmentSuffix(option.priceAdjustment)}`;
  const ringPath = productPath(product);
  const ringUrl =
    typeof window !== "undefined" ? `${window.location.origin}${ringPath}` : ringPath;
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
  const ringName = splitRingName(product.name);
  const showRingBuilder = isSetting;
  // A finished ring is sold as it is: no metal or carat choice.
  const fixed = !product.madeToOrder && productRules.sizeType === "RING";
  const showTrueSize = productRules.slug === "rings" && !fixed;
  const showCareForRing = productRules.usesRingSize;
  const canShowSizeGuide = productRules.usesRingSize;
  const sizeAdjustmentNote =
    selectedVariant?.priceAdjustment
      ? productRules.sizeType === "CHAIN_LENGTH"
        ? `Length ${selectedVariant.ringSize} in includes a ${adjustmentSuffix(
            selectedVariant.priceAdjustment,
          ).trim()} price adjustment.`
        : `Size ${selectedVariant.ringSize} includes a ${adjustmentSuffix(
            selectedVariant.priceAdjustment,
          ).trim()} price adjustment.`
      : null;
  const outOfStockLine =
    sizeType === "CHAIN_LENGTH"
      ? `Every chain length of this ${itemNoun} is out of stock.`
      : sizeType === "RING"
        ? `Every size of this ${itemNoun} is out of stock.`
        : `This ${itemNoun} is out of stock.`;

  return (
    <Layout hideBackLink>
      {/* A setting's price is not the price of a ring, so search engines get none. */}
      {isSetting ? null : <JsonLd id="product-jsonld" data={productLd} />}
      <main className="pb-28 md:pb-24 lg:pb-12">
        <div className="container-page pt-4">
          {showRingBuilder ? (
            <div className="mb-6 lg:mb-5">
              <Crumbs
                trail={[{ label: "Settings", to: "/rings?setting=true" }]}
                here={ringName.title}
              />
              <BuildSteps current={0} parts={build} />
            </div>
          ) : null}
          {fixed ? <InStockChoices product={product} onPickCarat={(value) => selectOption("CARAT", value)} /> : null}
          <div className="grid gap-4 sm:gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
            <div className="min-w-0">
              <div className={isSetting ? "hidden" : "-mt-3 mb-1 lg:hidden"}>
                <BackLink />
              </div>
              <RingGallery
                images={images}
                shape={product.shape}
                name={product.name}
                videoUrl={product.videoUrl}
                itemNoun={GALLERY_NOUN[productRules.slug]}
                note={
                  hasPicture
                    ? {
                        index: pictureFirst || photos.length === 0 ? 0 : 1,
                        text: "Computer-made on a plain band, 2 ct",
                      }
                    : null
                }
                onOpen={openZoom}
              />
            </div>

            {/* Sticky info panel */}
            <aside
              ref={panelRef}
              style={{ top: panelTop }}
              className="min-w-0 lg:sticky lg:self-start"
              aria-label="Product details and options"
            >
              <div
                className={
                  isSetting ? "hidden" : "-mt-3 hidden items-center justify-between gap-4 lg:flex"
                }
              >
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
                        to={productRules.path}
                        className="inline-flex min-h-[44px] min-w-[44px] items-start justify-center px-1 transition-colors hover:text-blue sm:items-center"
                      >
                        {productRules.name}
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
                <h1 className="min-w-0 font-display text-[36px] leading-[1.1] text-midnight sm:text-[44px]">
                  {ringName.title}
                </h1>
                <SaveRingButton
                  slug={product.slug}
                  name={product.name}
                  itemNoun={itemNoun}
                  className="-mr-2.5"
                />
              </div>
              {ringName.detail ? (
                <p className="mt-2 max-w-[40ch] text-[15px] leading-6 text-stone">
                  {ringName.detail}
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="font-display text-2xl text-midnight" aria-live="polite">
                  {formatPriceShort(displayPriceCents)}
                </p>
                <p className="text-[15px] leading-6 text-stone">
                  {isSetting
                    ? `Setting only, ${metalSummary}`
                    : product.stone === "NONE"
                      ? metalSummary
                      : `${stoneSummary}, ${metalSummary}`}
                </p>
              </div>

              <div className="mt-7 space-y-6 border-t border-line pt-6">
                {settingShape ? (
                  <ShapeTiles
                    shapes={settingShapes}
                    selected={settingShape}
                    onSelect={(shape) => {
                      setShapeChoice(shape);
                      setSelectedImage(0);
                    }}
                  />
                ) : null}
                {settingShape && product.shape && settingShape !== product.shape && !hasPicture ? (
                  <p className="!mt-2 text-sm leading-6 text-stone">
                    Photos show this ring with {withArticle(formatShape(product.shape).toLowerCase())}{" "}
                    stone. We make it to hold yours.
                  </p>
                ) : null}
                {fixed ? (
                  <>
                    <dl className="grid grid-cols-2 gap-4 text-sm text-midnight">
                      <div>
                        <dt className="text-xs uppercase tracking-wide text-stone">Stone</dt>
                        <dd className="capitalize">
                          {[selectedCaratOption?.label, product.shape && formatShape(product.shape), product.stone.toLowerCase().replace(/_/g, " ")].filter(Boolean).join(" · ")}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs uppercase tracking-wide text-stone">Metal</dt>
                        <dd>{formatMetal(product.metal)}</dd>
                      </div>
                    </dl>
                    {product.dispatchDays ? (
                      <div className="rounded-md border border-line bg-white p-4 text-midnight">
                        <p className="flex justify-between gap-3 text-sm">
                          <span>Ships by</span>
                          <span className="font-medium">
                            {addBusinessDays(new Date(), product.dispatchDays).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                          </span>
                        </p>
                        <p className="text-xs text-stone">Dispatched within {product.dispatchDays} business days</p>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <>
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
                    Photos show this {itemNoun} in {formatMetal(photoMetal).toLowerCase()}.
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
                {productRules.sizeType === "RING" && caratGroup && selectedCaratOption ? (
                  <CaratPicker
                    shape={settingShape ?? product.shape}
                    stone={product.stone}
                    note={stoneSize ? `about ${formatStoneSize(stoneSize)}` : null}
                    options={caratOptions}
                    selected={selectedCaratOption.value}
                    onSelect={(value) => selectOption("CARAT", value)}
                    describe={isSetting ? (option) => option.label : describeOption}
                  />
                ) : null}
                  </>
                )}
                {isSetting && selectedCaratOption && labFromCents !== null ? (
                  <p className="!mt-2 text-sm leading-6 text-stone">
                    {selectedCaratOption.label} lab diamonds from {formatPriceShort(labFromCents)}. You
                    choose the stone next.
                  </p>
                ) : null}
                {isSetting && sizeType !== "RING" ? null : sizeType === "CHAIN_LENGTH" ? (
                  <div>
                    <ChainLengthPicker
                      variants={variants}
                      selectedId={selectedVariantId}
                      onSelect={(id) => {
                        setSelectedVariantId(id);
                        setConfirmation(null);
                      }}
                    />
                    <ChainLengthDrawing
                      selected={selectedVariant?.ringSize ?? null}
                      className="mt-5"
                    />
                    {sizeAdjustmentNote ? (
                      <p className="mt-2 text-[13px] text-stone">{sizeAdjustmentNote}</p>
                    ) : null}
                  </div>
                ) : sizeType === "RING" ? (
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
                    {sizeAdjustmentNote ? (
                      <p className="mt-2 text-[13px] text-stone">{sizeAdjustmentNote}</p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* Engraving, then the hint link */}
              <div
                className="lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-x-8"
              >
                {supportsEngraving ? (
                  <div className="mt-5 lg:col-span-2 lg:mt-3">
                    <EngravingBox
                      key={product.slug}
                      value={isSetting ? build.engraving : engravingText}
                      onChange={(engraving) => {
                        if (isSetting) updateBuild({ engraving });
                        else setEngravingText(engraving);
                        setConfirmation(null);
                      }}
                      priceCents={settings?.engravingPriceCents ?? 0}
                      metal={selectedMetalOption?.value ?? product.metal}
                      plain
                    />
                  </div>
                ) : null}

                <div className="mt-1 lg:col-start-2 lg:mt-0">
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
              <div ref={mainAddRef} className={"mt-4 space-y-3"}>
                {isSetting ? (
                  <>
                    <button
                      type="button"
                      onClick={chooseStone}
                      disabled={soldOut}
                      className="btn-primary btn-quiet min-h-[56px] w-full text-base"
                    >
                      {stoneWaiting ? "Complete your ring" : "Add a centre stone"}
                    </button>
                    <p className="text-center text-[13px] leading-5 text-stone">
                      {stoneWaiting
                        ? "Your stone is ready. Next you see them together and pick your size."
                        : null}
                    </p>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={soldOut || engravingInvalid || !canPurchase}
                      className="btn-quiet min-h-[56px] w-full gap-2 text-base"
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
                      disabled={soldOut || engravingInvalid || !canPurchase}
                      className="btn-secondary btn-quiet min-h-[56px] w-full text-base"
                    >
                      Buy now
                    </button>
                  </>
                )}
              </div>

              {confirmation && (
                <div
                  className="mt-4 flex flex-wrap items-center gap-x-1 border-y border-line px-1 py-2 text-sm text-midnight"
                  role="status"
                  aria-live="polite"
                >
                  <span>{confirmation.text}</span>
                  <Link to="/cart" className="text-link inline-flex min-h-[44px] items-center">
                    View bag
                  </Link>
                </div>
              )}

              {fixed ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Link to="/contact" className="border border-blue px-4 py-3 text-center text-sm text-midnight">
                    Book a phone call
                  </Link>
                  <Link to="/contact" className="border border-blue px-4 py-3 text-center text-sm text-midnight">
                    Make an enquiry
                  </Link>
                </div>
              ) : null}

              <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-2" aria-label="Order facts">
                <li className="flex items-center gap-2.5">
                  <TrustLineIcon name="shield" className="h-5 w-5 shrink-0 text-midnight" />
                  <span className="text-[13px] leading-5 text-stone">
                    Insured shipping to the USA
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <TrustLineIcon name="receipt" className="h-5 w-5 shrink-0 text-midnight" />
                  <span className="text-[13px] leading-5 text-stone">Duties shown at checkout</span>
                </li>
              </ul>
              {soldOut && <p className="mt-3 text-sm text-stone">{outOfStockLine}</p>}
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

        {showTrueSize ? (
          <TrueSizeSection
            shape={settingShape ?? product.shape}
            stone={product.stone}
            carats={caratGroup?.options ?? []}
            selected={selectedCaratOption}
            onSelect={(value) => selectOption("CARAT", value)}
            size={selectedVariant?.ringSize ?? null}
            metal={selectedMetalOption?.value ?? product.metal}
          />
        ) : null}

        <div className="container-page">
          <RingFacts description={product.description} facts={facts} heading={FACTS_HEADING[productRules.slug]}>
            {product.detailBoxes?.map((box, index) => (
              <RingDisclosure key={index} title={box.title}>
                <p className="whitespace-pre-line break-words">{box.text}</p>
              </RingDisclosure>
            ))}
            <RingDisclosure title="Care">
              {showCareForRing ? (
                <>
                  <p>
                    Keep your ring away from harsh chemicals, lotions and perfume, and remove it
                    before swimming, showering or exercising.
                  </p>
                  <p>
                    Store it separately in a soft pouch or box to prevent scratches. Clean gently
                    with a soft, dry cloth. For a deeper clean, use warm water with a drop of mild
                    soap and a soft brush, then dry thoroughly.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Keep your jewellery away from harsh chemicals, lotions and perfume, and remove
                    it before swimming, showering or exercising.
                  </p>
                  <p>
                    Store it separately in a soft pouch or box to prevent scratches. Clean gently
                    with a soft, dry cloth. For a deeper clean, use warm water with a drop of mild
                    soap and a soft brush, then dry thoroughly.
                  </p>
                </>
              )}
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
                      <dd className="mt-1 text-midnight tabular-nums">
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
              category={productRules.slug}
            />
          </RingFacts>

          {/* Editable ring-page sections: the ring promise and making timeline */}
          {showCareForRing && settings?.ringPageSections?.promise ? (
            <PromiseSection promise={settings.ringPageSections.promise} />
          ) : null}
          {showCareForRing && settings?.ringPageSections?.timeline ? (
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
              className="border-t border-line pt-14 md:pt-20 lg:pt-24"
              aria-labelledby="related-heading"
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2
                  id="related-heading"
                  className="font-display text-3xl text-midnight md:text-4xl"
                >
                  You may also love
                </h2>
                <Link
                  to={productRules.path}
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-blue transition-colors hover:text-midnight"
                >
                  View all
                </Link>
              </div>
              <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-4 md:grid-cols-4 md:gap-x-6">
                {related.map((p) => (
                  <GalleryProductCard key={p.id} product={p} className="h-full" compact quiet />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Buy bar: price, what is chosen and the next step */}
      <div
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-4 pt-3 transition-[transform,visibility] duration-200 ${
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
            {ringName.title}
          </p>
          <div className="min-w-0 lg:text-right">
            <p className="font-display text-xl leading-tight text-midnight">
              {formatPriceShort(displayPriceCents)}
            </p>
            <p className="truncate text-[13px] leading-5 text-stone">
              {confirmation?.ok
                ? "Added to your bag"
                : [
                    isSetting ? "Setting only" : (selectedCaratOption?.label ?? null),
                    selectedMetalLabel,
                    selectedVariant
                      ? sizeType === "CHAIN_LENGTH"
                        ? `${selectedVariant.ringSize} in`
                        : sizeType === "RING"
                          ? `size ${selectedVariant.ringSize}`
                          : null
                      : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
            </p>
          </div>
          {confirmation?.ok ? (
            <Link to="/cart" className="btn-primary btn-quiet min-h-[48px] shrink-0 px-6 text-sm">
              View bag
            </Link>
          ) : isSetting ? (
            <button
              type="button"
              onClick={chooseStone}
              disabled={soldOut}
              className="btn-primary btn-quiet min-h-[48px] shrink-0 px-6 text-sm"
            >
              {soldOut
                ? "Out of stock"
                : stoneWaiting
                  ? "Complete your ring"
                  : "Add a centre stone"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={soldOut || engravingInvalid || !canPurchase}
              className="btn-primary btn-quiet min-h-[48px] shrink-0 px-6 text-sm"
            >
              {soldOut ? "Out of stock" : "Add to bag"}
            </button>
          )}
        </div>
      </div>

      {stoneOpen && build.prices ? (
        <StoneTypeDialog
          prices={build.prices}
          shape={settingShape}
          carat={selectedCaratOption?.value}
          onClose={() => setStoneOpen(false)}
        />
      ) : null}

      {canShowSizeGuide ? (
        <RingSizeGuideModal
          open={sizeGuideOpen}
          onClose={() => setSizeGuideOpen(false)}
          returnFocusRef={sizeGuideBtnRef}
        />
      ) : null}

      <DropHintDialog
        open={hintOpen}
        onClose={() => setHintOpen(false)}
        productName={product.name}
        url={ringUrl}
        returnFocusRef={hintBtnRef}
        itemNoun={itemNoun}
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
                className="min-h-[44px] border border-paper/40 px-3 py-2 text-sm font-medium text-paper transition-colors hover:border-aqua hover:text-aqua"
                aria-pressed={zoomed}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
              >
                {zoomed ? "Zoom out" : "Zoom in"}
              </button>
              <button
                type="button"
                onClick={closeZoom}
                className="inline-flex h-11 w-11 items-center justify-center text-paper transition-colors hover:text-aqua"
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
                className="min-h-[44px] border border-paper/40 px-4 py-3 text-sm font-medium text-paper transition-colors hover:border-aqua hover:text-aqua"
                aria-label="Previous image"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={nextImage}
                className="min-h-[44px] border border-paper/40 px-4 py-3 text-sm font-medium text-paper transition-colors hover:border-aqua hover:text-aqua"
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

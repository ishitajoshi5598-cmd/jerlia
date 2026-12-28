import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { GalleryProductCard } from "../components/GalleryProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { EditorialTile, isRenderableGalleryTile } from "../components/EditorialTile";
import { ShapeIcon } from "../components/ShapeIcon";
import { StyleIcon } from "../components/StyleIcon";
import { BuildSteps } from "../components/BuildSteps";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { LineFigure } from "../components/graphics/LineFigure";
import { Crumbs } from "../components/Crumbs";
import { ShapeRow } from "../components/ShapeRow";
import { CategoryDrawing } from "../components/CategoryDrawing";
import { LinkButton } from "../components/LinkButton";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { API_BASE } from "../lib/apiBase";
import { formatPriceCents } from "../lib/format";
import { parseCarat } from "../lib/stoneGeometry";
import { shapesForSetting } from "../lib/ringBuild";
import { STONE_SHAPES } from "../lib/stones";
import {
  CARAT_OPTIONS,
  METAL_OPTIONS,
  SHAPE_OPTIONS,
  STONE_OPTIONS,
  STYLE_OPTIONS,
  SIZE_OPTIONS,
  SORT_OPTIONS,
  isCaratValue,
  labelForMetal,
  labelForShape,
  labelForStone,
  labelForStyle,
  metalSwatchBackground,
  type SortValue,
} from "../lib/catalog";
import {
  CATEGORY_RULES,
  CHAIN_LENGTHS,
  categorySupportsFilter,
  type CategoryRules,
  type CategorySlug,
} from "../lib/categories";
import { productMatchesCarat, productMatchesMetal } from "../lib/productFilterRules";
import { setOnHandView, useOnHandView } from "../lib/onHandPreference";
import { useBuildParts } from "../lib/useBuildParts";
import { fetchHomeContent, type GalleryTileSetting } from "../lib/homeApi";
import type { Product } from "../lib/types";

type ProductsResponse = {
  items: Product[];
  total: number;
  page: number;
  totalPages: number;
};

type FiltersState = {
  /** Only rings that take a stone of the customer's choice. */
  setting: string;
  metal: string;
  carat: string;
  stone: string;
  shape: string;
  style: string;
  /** US ring size for rings and wedding rings; chain length in inches for necklaces. */
  size: string;
  madeToOrder: string;
  sort: SortValue;
  minPrice: string;
  maxPrice: string;
  search: string;
};

const DEFAULT_FILTERS: FiltersState = {
  setting: "",
  metal: "",
  carat: "",
  stone: "",
  shape: "",
  style: "",
  size: "",
  madeToOrder: "",
  sort: "newest",
  minPrice: "",
  maxPrice: "",
  search: "",
};

const PAGE_SIZE = 12;

/** Title shown in the category banner and updated from the active URL filters. */
function categoryBannerTitle(
  rules: CategoryRules,
  filters: {
    setting: string;
    shape: string;
    style: string;
    stone: string;
    metal: string;
    carat: string;
  },
): string {
  if (rules.slug === "rings") {
    if (filters.setting) {
      return filters.shape
        ? `Select your ${labelForShape(filters.shape).toLowerCase()} setting`
        : "Select your setting";
    }
    if (filters.shape) return `${labelForShape(filters.shape)} rings`;
    if (filters.style) return `${labelForStyle(filters.style)} rings`;
    if (filters.stone) return `${labelForStone(filters.stone)} rings`;
    if (filters.metal) return `${labelForMetal(filters.metal)} rings`;
    if (filters.carat) return `${parseCarat(filters.carat)} carat rings`;
    return "Rings";
  }
  if (filters.style) return `${labelForStyle(filters.style)} ${rules.itemNounPlural}`;
  if (filters.metal) return `${labelForMetal(filters.metal)} ${rules.itemNounPlural}`;
  return rules.name;
}

function parsePositiveInt(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

function parseDollarInput(value: string | null): string {
  if (value === null || value === "") return "";
  if (!/^\d+(\.\d{0,2})?$/.test(value)) return "";
  return value;
}

function dollarsToCents(value: string): number | null {
  if (!value) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(value)) return null;
  const [whole, frac = ""] = value.split(".");
  const cents = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  if (!Number.isInteger(cents) || cents < 0) return null;
  return cents;
}

function formatDollarsLabel(value: string): string {
  const cents = dollarsToCents(value);
  if (cents === null) return value;
  return formatPriceCents(cents);
}

function formatWholeDollars(value: number): string {
  return `$${value.toLocaleString("en-US")}`;
}

function buildProductsUrl(
  filters: FiltersState,
  page: number,
  limit: number,
  category: CategorySlug,
): string {
  const q = new URLSearchParams();
  q.set("category", category);
  q.set("limit", String(limit));
  q.set("page", String(page));
  q.set("sort", filters.sort);
  if (filters.metal) q.set("metal", filters.metal);
  if (filters.carat) q.set("carat", filters.carat);
  if (filters.stone) q.set("stone", filters.stone);
  if (filters.shape) q.set("shape", filters.shape);
  if (filters.style) q.set("style", filters.style);
  if (filters.size) q.set("size", filters.size);
  if (filters.setting) q.set("setting", filters.setting);
  if (filters.madeToOrder) q.set("madeToOrder", filters.madeToOrder);
  if (filters.search) q.set("search", filters.search);
  const minCents = dollarsToCents(filters.minPrice);
  const maxCents = dollarsToCents(filters.maxPrice);
  if (minCents !== null) q.set("minPrice", String(minCents));
  if (maxCents !== null) q.set("maxPrice", String(maxCents));
  return `${API_BASE}/api/products?${q.toString()}`;
}

function hasActiveFilterValue(filters: FiltersState): boolean {
  return (Object.keys(DEFAULT_FILTERS) as (keyof FiltersState)[]).some(
    (key) => filters[key] !== DEFAULT_FILTERS[key],
  );
}

type FilterPanelProps = {
  idPrefix: string;
  category: CategorySlug;
  value: FiltersState;
  onChange: (patch: Partial<FiltersState>) => void;
  onClearAll: () => void;
  availableMetals: readonly { value: string; label: string }[];
  availableCarats: readonly string[];
  availableShapes: readonly { value: string; label: string }[];
  availableStyles: readonly { value: string; label: string }[];
  priceBounds: { min: number; max: number };
  hasActiveFilters: boolean;
};

function FilterPanel({
  idPrefix,
  category,
  value,
  onChange,
  onClearAll,
  availableMetals,
  availableCarats,
  availableShapes,
  availableStyles,
  priceBounds,
  hasActiveFilters,
}: FilterPanelProps) {
  const [minInput, setMinInput] = useState(value.minPrice);
  const [maxInput, setMaxInput] = useState(value.maxPrice);
  const [priceError, setPriceError] = useState<string | null>(null);

  useEffect(() => {
    setMinInput(value.minPrice);
    setMaxInput(value.maxPrice);
    setPriceError(null);
  }, [value.minPrice, value.maxPrice]);

  const showShape = categorySupportsFilter(category, "shape");
  const showCarat = categorySupportsFilter(category, "carat");
  const showRingSize = category === "rings" || category === "wedding-rings";
  const showChainLength = category === "necklaces";

  const boundMin = priceBounds.min;
  const boundMax = priceBounds.max;
  const urlMinCents = dollarsToCents(value.minPrice);
  const urlMaxCents = dollarsToCents(value.maxPrice);
  const keepInBounds = (dollars: number) => Math.min(Math.max(dollars, boundMin), boundMax);
  const effectiveMin =
    urlMinCents !== null ? keepInBounds(Math.round(urlMinCents / 100)) : boundMin;
  const effectiveMax =
    urlMaxCents !== null ? keepInBounds(Math.round(urlMaxCents / 100)) : boundMax;

  const [sliderMin, setSliderMin] = useState(effectiveMin);
  const [sliderMax, setSliderMax] = useState(Math.max(effectiveMin, effectiveMax));

  useEffect(() => {
    setSliderMin(effectiveMin);
    setSliderMax(Math.max(effectiveMin, effectiveMax));
  }, [effectiveMin, effectiveMax]);

  function commitSlider(nextMin = sliderMin, nextMax = sliderMax) {
    const low = Math.max(boundMin, Math.min(nextMin, boundMax));
    const high = Math.max(low, Math.min(nextMax, boundMax));
    const minParam = low <= boundMin ? "" : String(low);
    const maxParam = high >= boundMax ? "" : String(high);
    if (minParam === value.minPrice && maxParam === value.maxPrice) return;
    setPriceError(null);
    onChange({ minPrice: minParam, maxPrice: maxParam });
  }

  function applyPriceInputs() {
    const rawMin = minInput.trim();
    const rawMax = maxInput.trim();
    const minNormalized = /^\d+(\.\d{0,2})?$/.test(rawMin) ? rawMin : "";
    const maxNormalized = /^\d+(\.\d{0,2})?$/.test(rawMax) ? rawMax : "";
    const minCents = dollarsToCents(minNormalized);
    const maxCents = dollarsToCents(maxNormalized);
    if (minCents !== null && maxCents !== null && minCents > maxCents) {
      setPriceError("Minimum price must be less than or equal to maximum price.");
      return;
    }
    setPriceError(null);
    if (minNormalized === value.minPrice && maxNormalized === value.maxPrice) {
      setMinInput(minNormalized);
      setMaxInput(maxNormalized);
      return;
    }
    onChange({ minPrice: minNormalized, maxPrice: maxNormalized });
  }

  const leftPct = boundMax > boundMin ? ((sliderMin - boundMin) / (boundMax - boundMin)) * 100 : 0;
  const rightPct =
    boundMax > boundMin ? ((sliderMax - boundMin) / (boundMax - boundMin)) * 100 : 100;

  return (
    <div className="space-y-7">
      {showShape && availableShapes.length > 0 ? (
        <div>
          <p className="label">Shape</p>
          <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label="Shape">
            {availableShapes.map((shapeOption) => {
              const active = value.shape === shapeOption.value;
              return (
                <button
                  key={shapeOption.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ shape: active ? "" : shapeOption.value })}
                  className={`flex min-h-[84px] flex-col items-center justify-center gap-1 border px-1 py-2 text-center text-xs leading-tight transition-colors ${
                    active
                      ? "border-blue bg-aqua/40 text-midnight"
                      : "border-line bg-white text-stone hover:border-blue"
                  }`}
                >
                  <ShapeIcon
                    shape={shapeOption.value}
                    className={`h-7 w-7 shrink-0 ${active ? "text-blue" : "text-midnight"}`}
                  />
                  <span>{shapeOption.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div>
        <p className="label">Metal</p>
        <div className="mt-2.5 space-y-0.5">
          {availableMetals.length === 0 ? (
            <p className="text-xs text-stone">Loading metals…</p>
          ) : (
            availableMetals.map((metal) => {
              const active = value.metal === metal.value;
              return (
                <button
                  key={metal.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ metal: active ? "" : metal.value })}
                  className={`flex min-h-[44px] w-full items-center gap-3 text-left text-sm transition-colors ${
                    active ? "font-medium text-midnight" : "text-stone hover:text-midnight"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border p-[3px] ${
                      active ? "border-midnight" : "border-line"
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full w-full rounded-full"
                      style={{ background: metalSwatchBackground(metal.value) }}
                    />
                  </span>
                  <span>{metal.label}</span>
                  {active ? (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      {showCarat && availableCarats.length > 0 ? (
        <div>
          <p className="label">Carat</p>
          <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Carat">
            {availableCarats.map((caratOption) => {
              const active = value.carat === caratOption;
              return (
                <button
                  key={caratOption}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ carat: active ? "" : caratOption })}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center border px-3 text-sm transition-colors ${
                    active
                      ? "border-blue bg-blue text-paper"
                      : "border-field bg-paper text-midnight hover:border-blue"
                  }`}
                >
                  {caratOption}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div>
        <p className="label">Availability</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {[
            { value: "false", label: "Ready to ship" },
            { value: "true", label: "Made to order" },
          ].map((option) => {
            const active = value.madeToOrder === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ madeToOrder: active ? "" : option.value })}
                className={`inline-flex min-h-[44px] items-center justify-center border px-2 text-xs font-medium transition-colors ${
                  active
                    ? "border-blue bg-blue text-paper"
                    : "border-field bg-paper text-midnight hover:border-blue"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <p className="label">Price (USD)</p>
          <p className="text-xs text-stone">
            {formatWholeDollars(sliderMin)} to {formatWholeDollars(sliderMax)}
          </p>
        </div>
        <div className="relative mt-1 h-11">
          <div
            className="pointer-events-none absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-line"
            aria-hidden="true"
          >
            <div
              className="absolute h-full rounded-full bg-blue"
              style={{ left: `${leftPct}%`, right: `${100 - rightPct}%` }}
            />
          </div>
          <input
            type="range"
            min={boundMin}
            max={boundMax}
            step={1}
            value={sliderMin}
            onChange={(event) => {
              const next = Math.min(Number(event.target.value), sliderMax);
              setSliderMin(next);
            }}
            onPointerUp={() => commitSlider()}
            onKeyUp={() => commitSlider()}
            onBlur={() => commitSlider()}
            aria-label="Minimum price in US dollars"
            className="range-dual absolute inset-x-0 top-0 h-11 w-full"
            style={{ zIndex: sliderMin > boundMax - 10 ? 5 : 3 }}
          />
          <input
            type="range"
            min={boundMin}
            max={boundMax}
            step={1}
            value={sliderMax}
            onChange={(event) => {
              const next = Math.max(Number(event.target.value), sliderMin);
              setSliderMax(next);
            }}
            onPointerUp={() => commitSlider()}
            onKeyUp={() => commitSlider()}
            onBlur={() => commitSlider()}
            aria-label="Maximum price in US dollars"
            className="range-dual absolute inset-x-0 top-0 h-11 w-full"
            style={{ zIndex: 4 }}
          />
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <input
            id={`${idPrefix}-min-price`}
            type="text"
            inputMode="decimal"
            aria-label="Minimum price in US dollars"
            placeholder="Min"
            value={minInput}
            onChange={(event) => {
              setMinInput(event.target.value.replace(/[^\d.]/g, ""));
              setPriceError(null);
            }}
            onBlur={applyPriceInputs}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyPriceInputs();
              }
            }}
            className="input-base min-w-0 flex-1 px-2.5 text-sm"
          />
          <span aria-hidden="true" className="text-sm text-stone">
            to
          </span>
          <input
            id={`${idPrefix}-max-price`}
            type="text"
            inputMode="decimal"
            aria-label="Maximum price in US dollars"
            placeholder="Max"
            value={maxInput}
            onChange={(event) => {
              setMaxInput(event.target.value.replace(/[^\d.]/g, ""));
              setPriceError(null);
            }}
            onBlur={applyPriceInputs}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyPriceInputs();
              }
            }}
            className="input-base min-w-0 flex-1 px-2.5 text-sm"
          />
        </div>
        {priceError ? (
          <p className="mt-2 text-xs text-danger" role="alert">
            {priceError}
          </p>
        ) : null}
      </div>

      {availableStyles.length > 0 ? (
        <div>
          <p className="label">Style</p>
          <div className="mt-1.5">
            {availableStyles.map((option) => {
              const active = value.style === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ style: active ? "" : option.value })}
                  className={`flex min-h-[44px] w-full items-center gap-3 border-b border-line/70 text-left text-sm transition-colors last:border-b-0 ${
                    active ? "font-medium text-midnight" : "text-stone hover:text-midnight"
                  }`}
                >
                  <StyleIcon
                    style={option.value}
                    className={active ? "text-midnight" : "text-stone"}
                  />
                  <span>{option.label}</span>
                  {active ? (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {showRingSize ? (
        <div>
          <p className="label">Size</p>
          <div className="mt-2.5 grid grid-cols-5 gap-1.5">
            {SIZE_OPTIONS.map((sizeOption) => {
              const active = value.size === sizeOption;
              return (
                <button
                  key={sizeOption}
                  type="button"
                  aria-pressed={active}
                  aria-label={`US ring size ${sizeOption}`}
                  onClick={() => onChange({ size: active ? "" : sizeOption })}
                  className={`inline-flex min-h-[44px] items-center justify-center border text-sm transition-colors ${
                    active
                      ? "border-blue bg-blue text-paper"
                      : "border-field bg-paper text-midnight hover:border-blue"
                  }`}
                >
                  {sizeOption}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {showChainLength ? (
        <div>
          <p className="label">Chain length</p>
          <div className="mt-2.5 grid grid-cols-5 gap-1.5" role="group" aria-label="Chain length">
            {CHAIN_LENGTHS.map((lengthOption) => {
              const active = value.size === lengthOption;
              return (
                <button
                  key={lengthOption}
                  type="button"
                  aria-pressed={active}
                  aria-label={`Chain length ${lengthOption} inches`}
                  onClick={() => onChange({ size: active ? "" : lengthOption })}
                  className={`inline-flex min-h-[44px] items-center justify-center border text-sm tabular-nums transition-colors ${
                    active
                      ? "border-blue bg-blue text-paper"
                      : "border-field bg-paper text-midnight hover:border-blue"
                  }`}
                >
                  {lengthOption} in
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onClearAll}
        disabled={!hasActiveFilters}
        className="inline-flex min-h-[44px] items-center text-sm font-medium text-midnight underline underline-offset-4 hover:text-stone disabled:cursor-not-allowed disabled:text-stone disabled:no-underline"
      >
        Clear all
      </button>
    </div>
  );
}

type GalleryCell =
  { kind: "product"; product: Product } | { kind: "tile"; tile: GalleryTileSetting; slot: number };

/**
 * Shared listing page for every category. Rings keep their full filter set,
 * setting builder row and style row; the other categories only offer the
 * filters and words that make sense for their pieces.
 */
export function CategoryPage({ category }: { category: CategorySlug }) {
  const rules = CATEGORY_RULES[category];
  const isRings = category === "rings";
  const supportsShape = categorySupportsFilter(category, "shape");
  const supportsCarat = categorySupportsFilter(category, "carat");
  const supportsRingSize = category === "rings" || category === "wedding-rings";
  const supportsChainLength = category === "necklaces";
  const allowedStyles = useMemo(
    () => STYLE_OPTIONS.filter((option) => rules.allowedStyles.includes(option.value)),
    [rules],
  );

  const [params, setParams] = useSearchParams();
  const onHandView = useOnHandView();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersOpener = useRef<HTMLElement | null>(null);
  const closeDrawerRef = useRef<HTMLButtonElement | null>(null);
  const drawerWasOpen = useRef(false);

  // Read & validate URL state (invalid values are ignored, not crashing)
  const metalRaw = params.get("metal") || "";
  const stoneRaw = params.get("stone") || "";
  const shapeRaw = params.get("shape") || "";
  const styleRaw = params.get("style") || "";
  const sizeRaw = params.get("size") || "";
  const sortRaw = params.get("sort") || "";
  const caratRaw = params.get("carat") || "";
  const carat = isRings && isCaratValue(caratRaw) ? caratRaw : "";
  const setting = isRings && params.get("setting") === "true" ? "true" : "";
  const madeToOrderRaw = params.get("madeToOrder") || "";
  const madeToOrder = madeToOrderRaw === "true" || madeToOrderRaw === "false" ? madeToOrderRaw : "";

  const metal = METAL_OPTIONS.some((o) => o.value === metalRaw)
    ? (metalRaw as (typeof METAL_OPTIONS)[number]["value"])
    : "";
  const stone = isRings && STONE_OPTIONS.some((o) => o.value === stoneRaw)
    ? (stoneRaw as (typeof STONE_OPTIONS)[number]["value"])
    : "";
  const shape = supportsShape && SHAPE_OPTIONS.some((o) => o.value === shapeRaw)
    ? (shapeRaw as (typeof SHAPE_OPTIONS)[number]["value"])
    : "";
  const style = allowedStyles.some((o) => o.value === styleRaw) ? styleRaw : "";
  const size = supportsRingSize
    ? SIZE_OPTIONS.some((o) => o === sizeRaw)
      ? (sizeRaw as (typeof SIZE_OPTIONS)[number])
      : ""
    : supportsChainLength
      ? CHAIN_LENGTHS.some((o) => o === sizeRaw)
        ? sizeRaw
        : ""
      : "";
  const sort: SortValue = SORT_OPTIONS.some((o) => o.value === sortRaw)
    ? (sortRaw as SortValue)
    : "newest";
  const search = (params.get("search") || "").trim().slice(0, 100);
  const minPriceRaw = parseDollarInput(params.get("minPrice"));
  const maxPriceRaw = parseDollarInput(params.get("maxPrice"));
  const page = parsePositiveInt(params.get("page")) ?? 1;

  const urlFilters = useMemo<FiltersState>(
    () => ({
      setting,
      metal,
      carat,
      stone,
      shape,
      style,
      size,
      madeToOrder,
      sort,
      minPrice: minPriceRaw,
      maxPrice: maxPriceRaw,
      search,
    }),
    [
      setting,
      metal,
      carat,
      stone,
      shape,
      style,
      size,
      madeToOrder,
      sort,
      minPriceRaw,
      maxPriceRaw,
      search,
    ],
  );

  const updateParams = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      if (resetPage) next.delete("page");
      setParams(next);
    },
    [params, setParams],
  );

  const clearAll = useCallback(() => {
    setParams(new URLSearchParams(setting ? { setting } : {}));
  }, [setParams, setting]);

  // Catalog facets (available metals and price bounds) come from active products
  // in this category.
  const [catalog, setCatalog] = useState<Product[]>([]);
  useEffect(() => {
    let cancelled = false;
    setCatalog([]);
    (async () => {
      try {
        const firstRes = await fetch(
          `${API_BASE}/api/products?category=${category}&limit=24&page=1&sort=newest`,
        );
        if (!firstRes.ok) return;
        const firstJson = (await firstRes.json()) as ProductsResponse;
        const all: Product[] = Array.isArray(firstJson.items) ? [...firstJson.items] : [];
        const totalPages = Math.max(1, firstJson.totalPages || 1);
        // Load remaining catalogue pages a few at a time so filters and counts
        // cover the whole catalogue without adding requests one after another.
        for (let start = 2; start <= totalPages; start += 4) {
          const batch = Array.from(
            { length: Math.min(4, totalPages - start + 1) },
            (_, index) => start + index,
          );
          const responses = await Promise.all(
            batch.map(async (pageNumber) => {
              const res = await fetch(
                `${API_BASE}/api/products?category=${category}&limit=24&page=${pageNumber}&sort=newest`,
              );
              return res.ok ? ((await res.json()) as ProductsResponse) : null;
            }),
          );
          if (cancelled) return;
          for (const json of responses) {
            if (json && Array.isArray(json.items)) all.push(...json.items);
          }
        }
        if (!cancelled) setCatalog(all);
      } catch {
        // Facets are optional; the catalog grid still works without them.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [category]);

  const availableMetals = useMemo(
    () =>
      METAL_OPTIONS.filter(
        (option) =>
          !catalog.length || catalog.some((product) => productMatchesMetal(product, option.value)),
      ),
    [catalog],
  );

  const availableCarats = useMemo(
    () =>
      supportsCarat
        ? CARAT_OPTIONS.filter((caratOption) =>
            catalog.some((product) => productMatchesCarat(product, caratOption)),
          )
        : [],
    [catalog, supportsCarat],
  );

  const availableShapes = useMemo(
    () =>
      supportsShape
        ? SHAPE_OPTIONS.filter((option) => catalog.some((product) => product.shape === option.value))
        : [],
    [catalog, supportsShape],
  );

  const priceBounds = useMemo(() => {
    if (catalog.length === 0) return { min: 0, max: 3000 };
    const prices = catalog.map((product) => product.basePrice);
    const min = Math.floor(Math.min(...prices) / 100);
    const max = Math.max(Math.ceil(Math.max(...prices) / 100), min + 1);
    return { min, max };
  }, [catalog]);

  const build = useBuildParts();

  // The styles that lead somewhere; all of the category's styles until we know.
  const stylesOnSale = useMemo(
    () =>
      allowedStyles.filter(
        (option) => !catalog.length || catalog.some((ring) => ring.style === option.value),
      ),
    [allowedStyles, catalog],
  );
  const settingShapes = useMemo(
    () =>
      isRings
        ? STONE_SHAPES.filter(
            (value) =>
              !catalog.length ||
              catalog.some((ring) => ring.isSetting && shapesForSetting(ring).includes(value)),
          )
        : [],
    [catalog, isRings],
  );

  // Editorial gallery tiles from Admin > Home page (rings listing only).
  const [galleryTiles, setGalleryTiles] = useState<GalleryTileSetting[]>([]);
  useEffect(() => {
    if (!isRings) {
      setGalleryTiles([]);
      return;
    }
    let cancelled = false;
    fetchHomeContent()
      .then((data) => {
        if (cancelled) return;
        const tiles = data.settings.galleryTiles.filter(isRenderableGalleryTile);
        if (tiles.length > 0) {
          setGalleryTiles(tiles);
        } else if (data.settings.giftGuideImageUrl) {
          // Keep the editorial rhythm even before an admin adds gallery tiles.
          setGalleryTiles([
            {
              id: "gift-guide-fallback",
              imageUrl: data.settings.giftGuideImageUrl,
              linkUrl: "/shapes",
              label: "Find your shape",
              enabled: true,
            },
          ]);
        }
      })
      .catch(() => {
        // No gallery tiles is a valid state.
      });
    return () => {
      cancelled = true;
    };
  }, [isRings]);

  const [data, setData] = useState<ProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const apiUrl = useMemo(
    () => buildProductsUrl(urlFilters, page, PAGE_SIZE, category),
    [urlFilters, page, category],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || `Unable to load ${rules.itemNounPlural}.`);
      }
      const json = (await res.json()) as ProductsResponse;
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : `Unable to load ${rules.itemNounPlural}.`);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [apiUrl, rules.itemNounPlural]);

  useEffect(() => {
    void load();
  }, [load]);

  // If the requested page is beyond the last valid page, move to the last page and correct the URL.
  useEffect(() => {
    if (!data || loading) return;
    const last = Math.max(1, data.totalPages);
    if (page > last) {
      const next = new URLSearchParams(params);
      if (last === 1) next.delete("page");
      else next.set("page", String(last));
      setParams(next, { replace: true });
    }
  }, [data, loading, page, params, setParams]);

  // Mobile full-screen filters draft + live result preview.
  const [draft, setDraft] = useState<FiltersState>(urlFilters);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const total = data?.total ?? 0;

  function openFilters() {
    filtersOpener.current = document.activeElement as HTMLElement | null;
    setDraft(urlFilters);
    setPreviewCount(total);
    setFiltersOpen(true);
  }

  function applyDraft() {
    const next = new URLSearchParams(params);
    const setOrDelete = (key: string, value: string, defaultValue = "") => {
      if (!value || value === defaultValue) next.delete(key);
      else next.set(key, value);
    };
    setOrDelete("setting", draft.setting);
    setOrDelete("metal", draft.metal);
    setOrDelete("carat", draft.carat);
    setOrDelete("stone", draft.stone);
    setOrDelete("shape", draft.shape);
    setOrDelete("style", draft.style);
    setOrDelete("size", draft.size);
    setOrDelete("madeToOrder", draft.madeToOrder);
    setOrDelete("search", draft.search);
    setOrDelete("minPrice", draft.minPrice);
    setOrDelete("maxPrice", draft.maxPrice);
    setOrDelete("sort", draft.sort, "newest");
    next.delete("page");
    setParams(next);
    setFiltersOpen(false);
  }

  useEffect(() => {
    if (!filtersOpen) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(buildProductsUrl(draft, 1, 1, category), {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("preview failed");
        const json = (await res.json()) as { total?: number };
        if (!controller.signal.aborted) {
          setPreviewCount(typeof json.total === "number" ? json.total : null);
        }
      } catch {
        if (!controller.signal.aborted) setPreviewCount(null);
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filtersOpen, draft, category]);

  // Mobile filters panel: focus on open, trap focus while open, restore focus on close.
  useEffect(() => {
    if (filtersOpen) {
      requestAnimationFrame(() => closeDrawerRef.current?.focus());
    } else if (drawerWasOpen.current) {
      filtersOpener.current?.focus();
    }
    drawerWasOpen.current = filtersOpen;
  }, [filtersOpen]);

  useEffect(() => {
    if (!filtersOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setFiltersOpen(false);
        return;
      }
      if (e.key === "Tab") {
        const root = document.getElementById("mobile-filters-panel");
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
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [filtersOpen]);

  const activeFilters: { key: string; label: string; onRemove: () => void }[] = [];
  if (search) {
    activeFilters.push({
      key: "search",
      label: `Search: “${search}”`,
      onRemove: () => updateParams({ search: null }),
    });
  }
  if (metal) {
    activeFilters.push({
      key: "metal",
      label: `Metal: ${labelForMetal(metal)}`,
      onRemove: () => updateParams({ metal: null }),
    });
  }
  if (carat) {
    activeFilters.push({
      key: "carat",
      label: `Carat: ${carat}`,
      onRemove: () => updateParams({ carat: null }),
    });
  }
  if (stone) {
    activeFilters.push({
      key: "stone",
      label: `Stone: ${labelForStone(stone)}`,
      onRemove: () => updateParams({ stone: null }),
    });
  }
  if (shape) {
    activeFilters.push({
      key: "shape",
      label: `Shape: ${labelForShape(shape)}`,
      onRemove: () => updateParams({ shape: null }),
    });
  }
  if (style) {
    activeFilters.push({
      key: "style",
      label: `Style: ${labelForStyle(style)}`,
      onRemove: () => updateParams({ style: null }),
    });
  }
  if (size) {
    activeFilters.push({
      key: "size",
      label: supportsChainLength ? `${rules.sizeLabel}: ${size} in` : `Size: US ${size}`,
      onRemove: () => updateParams({ size: null }),
    });
  }
  if (madeToOrder) {
    activeFilters.push({
      key: "madeToOrder",
      label: madeToOrder === "true" ? "Made to order" : "Ready to ship",
      onRemove: () => updateParams({ madeToOrder: null }),
    });
  }
  if (minPriceRaw) {
    activeFilters.push({
      key: "minPrice",
      label: `Min: ${formatDollarsLabel(minPriceRaw)}`,
      onRemove: () => updateParams({ minPrice: null }),
    });
  }
  if (maxPriceRaw) {
    activeFilters.push({
      key: "maxPrice",
      label: `Max: ${formatDollarsLabel(maxPriceRaw)}`,
      onRemove: () => updateParams({ maxPrice: null }),
    });
  }

  const draftHasActiveFilters = hasActiveFilterValue(draft);

  const totalPages = data?.totalPages ?? 1;
  const items = useMemo(() => data?.items ?? [], [data]);
  const displayPage = Math.min(page, totalPages);
  const pageOutOfRange = !!data && !loading && page > totalPages;

  // A category with nothing in it yet gets its own gentle message and noindex,
  // never sample products.
  const categoryEmpty =
    !loading && !error && !pageOutOfRange && items.length === 0 && !hasActiveFilterValue(urlFilters);

  useDocumentTitle(`${rules.name} | Jerlia`, {
    canonicalPath: rules.path,
    noindex: categoryEmpty,
  });

  const gridCells = useMemo<GalleryCell[]>(() => {
    const cells: GalleryCell[] = [];
    items.forEach((product, index) => {
      cells.push({ kind: "product", product });
      const position = index + 1;
      if (isRings && position % 9 === 0 && galleryTiles.length > 0 && !setting) {
        const slot = Math.floor(position / 9) - 1;
        cells.push({
          kind: "tile",
          tile: galleryTiles[slot % galleryTiles.length],
          slot,
        });
      }
    });
    return cells;
  }, [items, galleryTiles, setting, isRings]);

  const applyButtonCount = previewCount ?? total;

  const pills: {
    key: "metal" | "shape" | "carat" | "stone";
    label: string;
    value: string;
    options: readonly { value: string; label: string }[];
  }[] = [
    { key: "metal", label: "Metal", value: metal, options: availableMetals },
    ...(isRings && !setting
      ? [
          { key: "shape" as const, label: "Shape", value: shape, options: availableShapes },
          {
            key: "carat" as const,
            label: "Carat",
            value: carat,
            options: availableCarats.map((value) => ({ value, label: value })),
          },
          { key: "stone" as const, label: "Stone", value: stone, options: STONE_OPTIONS },
        ]
      : []),
  ];

  const noun = setting ? "setting" : rules.itemNoun;
  const nounPlural = setting ? "settings" : rules.itemNounPlural;

  return (
    <Layout hideBackLink>
      <main className="pb-16">
        <div className="container-page pt-2">
          <Crumbs trail={[]} here={setting ? "Settings" : rules.name} />
          {isRings ? <BuildSteps current={0} parts={build} /> : null}
          <div className="mx-auto mt-8 max-w-2xl text-center">
            <h1
              id="rings-heading"
              className="font-display text-[32px] leading-[1.08] text-midnight md:text-[44px]"
            >
              {categoryBannerTitle(rules, urlFilters)}
            </h1>
            <p className="mt-2 text-[15px] leading-6 text-stone md:text-base">
              {setting
                ? "Each setting has its own price. You choose the centre stone next."
                : rules.intro}
            </p>
          </div>

          {/* One row of drawings: the cut for a setting, the style for a piece */}
          <div className="mt-6 min-h-[100px]">
            {setting ? (
              <ShapeRow
                shapes={settingShapes}
                selected={shape}
                onSelect={(value) => updateParams({ shape: value === shape ? null : value })}
              />
            ) : stylesOnSale.length > 0 ? (
              <div className="no-scrollbar -mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
                <div
                  role="group"
                  aria-label={rules.styleRowLabel}
                  className="mx-auto flex w-max gap-1.5 py-1"
                >
                  {stylesOnSale.map((option) => {
                    const active = style === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => updateParams({ style: active ? null : option.value })}
                        className={`flex min-h-[92px] w-[104px] flex-col items-center justify-center gap-2 rounded-lg border px-1 text-midnight transition-colors lg:w-[132px] ${
                          active
                            ? "border-midnight bg-white shadow-[inset_0_0_0_1px_rgb(var(--color-midnight))]"
                            : "border-transparent hover:bg-mist"
                        }`}
                      >
                        <StyleIcon style={option.value} className="h-11 w-11" />
                        <span className="text-[13px] font-medium leading-tight">
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="container-page">
          {/* Result count and sort sit at the top of the grid */}
          <div className="mt-5 border-t border-line pt-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="hidden flex-wrap items-center gap-2 lg:flex">
                {pills.map((pill) => (
                  <select
                    key={pill.key}
                    aria-label={`Filter by ${pill.label.toLowerCase()}`}
                    value={pill.value}
                    onChange={(event) => updateParams({ [pill.key]: event.target.value || null })}
                    className={`min-h-[44px] rounded-full border bg-white px-4 text-sm text-midnight hover:border-midnight ${
                      pill.value ? "border-midnight font-medium" : "border-field"
                    }`}
                  >
                    <option value="">{pill.label}</option>
                    {pill.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ))}
                <button
                  type="button"
                  onClick={openFilters}
                  aria-expanded={filtersOpen}
                  aria-controls="mobile-filters-panel"
                  className="min-h-[44px] rounded-full border border-field bg-white px-4 text-sm text-midnight transition-colors hover:border-midnight"
                >
                  Price and more
                </button>
              </div>
              <p className="shrink-0 text-sm text-stone" aria-live="polite">
                {loading ? `Loading ${rules.itemNounPlural}…` : `${total} ${noun}${total === 1 ? "" : "s"}`}
              </p>

              <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
                <label htmlFor="rings-sort" className="sr-only">
                  Sort {rules.itemNounPlural}
                </label>
                <select
                  id="rings-sort"
                  value={sort}
                  onChange={(event) =>
                    updateParams({
                      sort: event.target.value === "newest" ? null : event.target.value,
                    })
                  }
                  className="min-h-[44px] min-w-0 flex-1 rounded-full border border-field bg-white px-4 text-sm text-midnight focus-visible:border-blue sm:flex-none"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                {isRings && !setting ? (
                  <button
                    type="button"
                    aria-pressed={onHandView}
                    onClick={() => setOnHandView(!onHandView)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-full border border-field bg-white px-4 text-sm text-midnight transition-colors hover:border-blue"
                  >
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                        onHandView ? "border-blue bg-blue" : "border-stone bg-paper"
                      }`}
                      aria-hidden="true"
                    >
                      <span
                        className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                          onHandView ? "translate-x-[18px] bg-paper" : "translate-x-[3px] bg-stone"
                        }`}
                      />
                    </span>
                    On-hand
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={openFilters}
                  aria-expanded={filtersOpen}
                  aria-controls="mobile-filters-panel"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-field bg-white px-4 text-sm text-midnight transition-colors hover:border-blue lg:hidden"
                >
                  Filters
                  {activeFilters.length > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue px-1 text-xs leading-none text-white">
                      {activeFilters.length}
                    </span>
                  ) : null}
                </button>
              </div>
            </div>
          </div>

          {activeFilters.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Active filters">
              {activeFilters.map((filter) => (
                <button
                  key={filter.key}
                  type="button"
                  onClick={filter.onRemove}
                  className="inline-flex min-h-[44px] items-center gap-2 border border-line px-3 text-[13px] font-medium text-midnight hover:border-midnight"
                  aria-label={`Remove filter: ${filter.label}`}
                >
                  <span>{filter.label}</span>
                  <span aria-hidden="true">&times;</span>
                </button>
              ))}
              <button
                type="button"
                onClick={clearAll}
                className="ml-1 inline-flex min-h-[44px] items-center text-[13px] font-medium text-midnight underline underline-offset-4 hover:text-stone"
              >
                Clear all
              </button>
            </div>
          ) : null}
        </div>

        <section aria-labelledby="rings-results-heading" className="container-page mt-6">
          <h2 id="rings-results-heading" className="sr-only">
            {rules.name} results
          </h2>

          <div>
            <div className="min-w-0">
              <div>
                {loading && (
                  <div
                    className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4"
                    aria-label={`Loading ${rules.itemNounPlural}`}
                  >
                    {Array.from({ length: 12 }).map((_, index) => (
                      <ProductCardSkeleton key={index} />
                    ))}
                  </div>
                )}

                {!loading && error && (
                  <div className="border-y border-line">
                    <ErrorState message={error} onRetry={load} />
                  </div>
                )}

                {categoryEmpty && (
                  <EmptyState
                    title={rules.emptyMessage}
                    message="Explore our rings for now, or contact us and tell us what you are looking for."
                    figure={
                      <CategoryDrawing
                        category={category}
                        className="h-28 w-40 text-blue"
                      />
                    }
                    action={
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <LinkButton to="/rings">Explore rings</LinkButton>
                        <LinkButton to="/contact" variant="secondary">
                          Contact us
                        </LinkButton>
                      </div>
                    }
                  />
                )}

                {!loading &&
                  !error &&
                  !pageOutOfRange &&
                  !categoryEmpty &&
                  items.length === 0 && (
                    <EmptyState
                      title={`No ${nounPlural} match all of that`}
                      message={`Remove a filter or two and more ${nounPlural} will come through.`}
                      figure={
                        <LineFigure
                          name="sieve"
                          label="Line drawing of three test sieves stacked over a pan."
                          className="max-w-[300px]"
                        />
                      }
                      action={
                        <button type="button" onClick={clearAll} className="btn-primary">
                          Clear all filters
                        </button>
                      }
                    />
                  )}

                {!loading && !error && !pageOutOfRange && items.length > 0 && (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4 grid-flow-row-dense">
                    {gridCells.map((cell) =>
                      cell.kind === "product" ? (
                        <GalleryProductCard
                          key={`p-${cell.product.id}`}
                          product={cell.product}
                          carat={carat || null}
                          metal={metal || null}
                          shape={shape || null}
                          variant="catalog"
                        />
                      ) : (
                        <div
                          key={`t-${cell.slot}-${cell.tile.id}`}
                          className="col-span-2 aspect-[4/5] bg-paper lg:col-span-2 lg:row-span-2 lg:aspect-auto"
                        >
                          <EditorialTile tile={cell.tile} className="h-full w-full" />
                        </div>
                      ),
                    )}
                  </div>
                )}
              </div>

              {!loading && !error && !pageOutOfRange && totalPages > 1 && (
                <nav
                  className="mt-10 flex items-center justify-center gap-4"
                  aria-label="Pagination"
                >
                  <button
                    type="button"
                    onClick={() => updateParams({ page: String(displayPage - 1) }, false)}
                    disabled={displayPage <= 1}
                    className="btn-secondary px-4"
                  >
                    Previous
                  </button>
                  <p className="text-xs text-stone">
                    Page <span className="text-midnight">{displayPage}</span> of{" "}
                    <span className="text-midnight">{totalPages}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => updateParams({ page: String(displayPage + 1) }, false)}
                    disabled={displayPage >= totalPages}
                    className="btn-secondary px-4"
                  >
                    Next
                  </button>
                </nav>
              )}
            </div>
          </div>
        </section>

        {/* All filters: a sheet on phones, a side panel on computers */}
        {filtersOpen && (
          <div className="fixed inset-0 z-50">
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => setFiltersOpen(false)}
              className="absolute inset-0 bg-midnight/50"
            />
            <div
              id="mobile-filters-panel"
              className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col bg-white shadow-float lg:inset-y-0 lg:left-0 lg:right-auto lg:max-h-none lg:w-[400px]"
              role="dialog"
              aria-modal="true"
              aria-label="Filters"
            >
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-5 py-2.5">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="h-1 w-8 rounded-full bg-line lg:hidden" />
                  <h2 className="text-sm font-medium text-midnight">Filters</h2>
                </div>
                <button
                  ref={closeDrawerRef}
                  type="button"
                  className="-mr-2 inline-flex h-11 w-11 items-center justify-center text-midnight"
                  onClick={() => setFiltersOpen(false)}
                  aria-label="Close filters"
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
                <FilterPanel
                  idPrefix="mobile"
                  category={category}
                  value={draft}
                  onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
                  onClearAll={() => setDraft(DEFAULT_FILTERS)}
                  availableMetals={availableMetals}
                  availableCarats={availableCarats}
                  availableShapes={availableShapes}
                  availableStyles={allowedStyles}
                  priceBounds={priceBounds}
                  hasActiveFilters={draftHasActiveFilters}
                />
              </div>
              <div
                className="flex shrink-0 gap-3 border-t border-line px-5 py-3"
                style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
              >
                <button
                  type="button"
                  onClick={() => setDraft(DEFAULT_FILTERS)}
                  className="btn-secondary flex-1 px-3"
                >
                  Clear all
                </button>
                <button type="button" onClick={applyDraft} className="btn-primary flex-1 px-3">
                  Show {applyButtonCount} {applyButtonCount === 1 ? noun : nounPlural}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}

export function RingsPage() {
  return <CategoryPage category="rings" />;
}

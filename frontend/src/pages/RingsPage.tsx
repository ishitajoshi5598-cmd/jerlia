import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { GalleryProductCard } from "../components/GalleryProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { EditorialTile, isRenderableGalleryTile } from "../components/EditorialTile";
import { ShapeIcon } from "../components/ShapeIcon";
import { StyleIcon } from "../components/StyleIcon";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { ArchFrame, ArchPlaceholder } from "../components/Atelier";
import { ResponsiveImage } from "../components/ResponsiveImage";
import { ShapeTileGrid } from "../components/ShapeTileGrid";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { API_BASE } from "../lib/apiBase";
import { formatPriceCents } from "../lib/format";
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
import { productMatchesCarat, productMatchesMetal } from "../lib/productFilterRules";
import { setOnHandView, useOnHandView } from "../lib/onHandPreference";
import { fetchHomeContent, fetchShapes, type GalleryTileSetting, type PublicShapeCount } from "../lib/homeApi";
import type { Product } from "../lib/types";

type ProductsResponse = {
  items: Product[];
  total: number;
  page: number;
  totalPages: number;
};

type FiltersState = {
  metal: string;
  carat: string;
  stone: string;
  shape: string;
  style: string;
  size: string;
  madeToOrder: string;
  sort: SortValue;
  minPrice: string;
  maxPrice: string;
  search: string;
};

const DEFAULT_FILTERS: FiltersState = {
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

/** Title shown in the rings banner and updated from the active URL filters. */
function ringsBannerTitle(filters: {
  shape: string;
  style: string;
  stone: string;
  metal: string;
  carat: string;
}): string {
  if (filters.shape) return `${labelForShape(filters.shape)} rings`;
  if (filters.style) return `${labelForStyle(filters.style)} rings`;
  if (filters.stone) return `${labelForStone(filters.stone)} rings`;
  if (filters.metal) return `${labelForMetal(filters.metal)} rings`;
  if (filters.carat) return `${filters.carat} rings`;
  return "Rings";
}

const QUICK_STONE_CHIPS = [
  { value: "DIAMOND", label: "Diamond" },
  { value: "SAPPHIRE", label: "Sapphire" },
  { value: "EMERALD", label: "Emerald" },
  { value: "RUBY", label: "Ruby" },
  { value: "NONE", label: "None" },
] as const;

/** Promises already written on the site (trust strip, ring page, footer). */
const TRUST_LINES = [
  "Handcrafted in India",
  "Insured shipping to the USA",
  "Made to order in about 15 days",
];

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

function buildProductsUrl(filters: FiltersState, page: number, limit: number): string {
  const q = new URLSearchParams();
  q.set("limit", String(limit));
  q.set("page", String(page));
  q.set("sort", filters.sort);
  if (filters.metal) q.set("metal", filters.metal);
  if (filters.carat) q.set("carat", filters.carat);
  if (filters.stone) q.set("stone", filters.stone);
  if (filters.shape) q.set("shape", filters.shape);
  if (filters.style) q.set("style", filters.style);
  if (filters.size) q.set("size", filters.size);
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
    (key) => filters[key] !== DEFAULT_FILTERS[key]
  );
}

type FilterPanelProps = {
  idPrefix: string;
  value: FiltersState;
  onChange: (patch: Partial<FiltersState>) => void;
  onClearAll: () => void;
  availableMetals: readonly { value: string; label: string }[];
  availableCarats: readonly string[];
  availableShapes: readonly { value: string; label: string }[];
  priceBounds: { min: number; max: number };
  hasActiveFilters: boolean;
};

function FilterPanel({
  idPrefix,
  value,
  onChange,
  onClearAll,
  availableMetals,
  availableCarats,
  availableShapes,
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

  const leftPct =
    boundMax > boundMin ? ((sliderMin - boundMin) / (boundMax - boundMin)) * 100 : 0;
  const rightPct =
    boundMax > boundMin ? ((sliderMax - boundMin) / (boundMax - boundMin)) * 100 : 100;

  return (
    <div className="space-y-7">
      <div>
        <label htmlFor={`${idPrefix}-sort`} className="label-caps block">
          Sort
        </label>
        <select
          id={`${idPrefix}-sort`}
          value={value.sort}
          onChange={(event) => onChange({ sort: event.target.value as SortValue })}
          className="input-base mt-2"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <p className="label-caps">Metal</p>
        <div className="mt-2.5 space-y-0.5">
          {availableMetals.length === 0 ? (
            <p className="text-xs text-ink-500">Loading metals...</p>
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
                    active ? "font-medium text-ink-900" : "text-ink-600 hover:text-ink-900"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border p-[3px] ${
                      active ? "border-ink-900" : "border-line"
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
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      {availableCarats.length > 0 ? (
        <div>
          <p className="label-caps">Carat</p>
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
                      ? "border-brass bg-brass text-linen"
                      : "border-hairline bg-linen text-stone hover:border-brass"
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
        <p className="label-caps">Availability</p>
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
                    ? "border-brass bg-brass text-linen"
                    : "border-hairline bg-linen text-stone hover:border-brass"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {availableShapes.length > 0 ? (
        <div>
          <p className="label-caps">Shape</p>
          <div className="mt-1.5">
            {availableShapes.map((shapeOption) => {
              const active = value.shape === shapeOption.value;
              return (
                <button
                  key={shapeOption.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange({ shape: active ? "" : shapeOption.value })}
                  className={`flex min-h-[44px] w-full items-center gap-3 border-b border-line/70 text-left text-sm transition-colors last:border-b-0 ${
                    active ? "font-medium text-ink-900" : "text-ink-600 hover:text-ink-900"
                  }`}
                >
                  <ShapeIcon
                    shape={shapeOption.value}
                    className={`h-6 w-6 shrink-0 ${active ? "text-ink-900" : "text-ink-500"}`}
                  />
                  <span>{shapeOption.label}</span>
                  {active ? (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <p className="label-caps">Price (USD)</p>
          <p className="text-xs text-ink-600">
            {formatWholeDollars(sliderMin)} &ndash; {formatWholeDollars(sliderMax)}
          </p>
        </div>
        <div className="relative mt-1 h-11">
          <div
            className="pointer-events-none absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-line"
            aria-hidden="true"
          >
            <div
              className="absolute h-full rounded-full bg-brass"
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
          <span aria-hidden="true" className="text-ink-500">
            &ndash;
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
          <p className="mt-2 text-xs text-red-800" role="alert">
            {priceError}
          </p>
        ) : null}
      </div>

      <div>
        <p className="label-caps">Style</p>
        <div className="mt-1.5">
          {STYLE_OPTIONS.map((option) => {
            const active = value.style === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ style: active ? "" : option.value })}
                className={`flex min-h-[44px] w-full items-center gap-3 border-b border-line/70 text-left text-sm transition-colors last:border-b-0 ${
                  active
                    ? "font-medium text-ink-900"
                    : "text-ink-600 hover:text-ink-900"
                }`}
              >
                <StyleIcon style={option.value} className={active ? "text-ink-900" : "text-ink-500"} />
                <span>{option.label}</span>
                {active ? (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="label-caps">Size</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {SIZE_OPTIONS.map((sizeOption) => {
            const active = value.size === sizeOption;
            return (
              <button
                key={sizeOption}
                type="button"
                aria-pressed={active}
                aria-label={`US ring size ${sizeOption}`}
                onClick={() => onChange({ size: active ? "" : sizeOption })}
                className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center border px-2 text-sm transition-colors ${
                  active
                    ? "border-brass bg-brass text-linen"
                    : "border-hairline bg-linen text-stone hover:border-brass"
                }`}
              >
                {sizeOption}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={onClearAll}
        disabled={!hasActiveFilters}
        className="inline-flex min-h-[44px] items-center text-xs font-medium uppercase tracking-wideish text-ink-900 underline underline-offset-4 hover:text-ink-500 disabled:cursor-not-allowed disabled:text-ink-500/60 disabled:no-underline"
      >
        Clear all
      </button>
    </div>
  );
}

type GalleryCell =
  | { kind: "product"; product: Product }
  | { kind: "tile"; tile: GalleryTileSetting; slot: number };

export function RingsPage() {
  useDocumentTitle("Rings | Jerlia", { canonicalPath: "/rings" });
  const [params, setParams] = useSearchParams();
  const onHandView = useOnHandView();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const filtersButtonRef = useRef<HTMLButtonElement | null>(null);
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
  const carat = isCaratValue(caratRaw) ? caratRaw : "";
  const madeToOrderRaw = params.get("madeToOrder") || "";
  const madeToOrder =
    madeToOrderRaw === "true" || madeToOrderRaw === "false" ? madeToOrderRaw : "";

  const metal = METAL_OPTIONS.some((o) => o.value === metalRaw)
    ? (metalRaw as (typeof METAL_OPTIONS)[number]["value"])
    : "";
  const stone = STONE_OPTIONS.some((o) => o.value === stoneRaw)
    ? (stoneRaw as (typeof STONE_OPTIONS)[number]["value"])
    : "";
  const shape = SHAPE_OPTIONS.some((o) => o.value === shapeRaw)
    ? (shapeRaw as (typeof SHAPE_OPTIONS)[number]["value"])
    : "";
  const style = STYLE_OPTIONS.some((o) => o.value === styleRaw)
    ? (styleRaw as (typeof STYLE_OPTIONS)[number]["value"])
    : "";
  const size = SIZE_OPTIONS.some((o) => o === sizeRaw)
    ? (sizeRaw as (typeof SIZE_OPTIONS)[number])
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
    [metal, carat, stone, shape, style, size, madeToOrder, sort, minPriceRaw, maxPriceRaw, search]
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
    [params, setParams]
  );

  const clearAll = useCallback(() => {
    setParams(new URLSearchParams());
  }, [setParams]);

  function updateFiltersFromPanel(patch: Partial<FiltersState>) {
    const updates: Record<string, string | null> = {};
    for (const [key, rawValue] of Object.entries(patch)) {
      if (rawValue === undefined) continue;
      const value = String(rawValue);
      if (key === "sort") {
        updates.sort = value === "newest" ? null : value;
      } else if (key === "search") {
        updates.search = value.trim() || null;
      } else {
        updates[key] = value || null;
      }
    }
    updateParams(updates);
  }

  // Catalog facets (available metals and price bounds) come from active products.
  const [catalog, setCatalog] = useState<Product[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all: Product[] = [];
        let pageNumber = 1;
        let totalPages = 1;
        do {
          const res = await fetch(
            `${API_BASE}/api/products?limit=24&page=${pageNumber}&sort=newest`
          );
          if (!res.ok) break;
          const json = (await res.json()) as ProductsResponse;
          if (Array.isArray(json.items)) all.push(...json.items);
          totalPages = Math.min(json.totalPages || 1, 10);
          pageNumber += 1;
        } while (pageNumber <= totalPages);
        if (!cancelled) setCatalog(all);
      } catch {
        // Facets are optional; the catalog grid still works without them.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const availableMetals = useMemo(
    () =>
      METAL_OPTIONS.filter((option) =>
        catalog.some((product) => productMatchesMetal(product, option.value))
      ),
    [catalog]
  );

  const availableCarats = useMemo(
    () => CARAT_OPTIONS.filter((caratOption) => catalog.some((product) => productMatchesCarat(product, caratOption))),
    [catalog]
  );

  const availableShapes = useMemo(
    () => SHAPE_OPTIONS.filter((option) => catalog.some((product) => product.shape === option.value)),
    [catalog]
  );

  const priceBounds = useMemo(() => {
    if (catalog.length === 0) return { min: 0, max: 3000 };
    const prices = catalog.map((product) => product.basePrice);
    const min = Math.floor(Math.min(...prices) / 100);
    const max = Math.max(Math.ceil(Math.max(...prices) / 100), min + 1);
    return { min, max };
  }, [catalog]);

  // Style tiles (image, name, ring count) from the active catalogue.
  const styleTiles = useMemo(
    () =>
      STYLE_OPTIONS.map((option) => {
        const products = catalog.filter((product) => product.style === option.value);
        const imageUrl =
          products.find((product) => product.images.length > 0)?.images[0]?.url ?? null;
        return { value: option.value, label: option.label, count: products.length, imageUrl };
      }).filter((tile) => tile.count > 0),
    [catalog]
  );

  // Editorial gallery tiles from Admin > Home page.
  const [galleryTiles, setGalleryTiles] = useState<GalleryTileSetting[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetchHomeContent()
      .then((data) => {
        if (!cancelled) {
          setGalleryTiles(data.settings.galleryTiles.filter(isRenderableGalleryTile));
        }
      })
      .catch(() => {
        // No gallery tiles is a valid state.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Shape counts for the "Shop by shape" grid (active shapes only).
  const [shapes, setShapes] = useState<PublicShapeCount[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetchShapes()
      .then((items) => {
        if (!cancelled) setShapes(items);
      })
      .catch(() => {
        // The shape grid is optional; the rest of the page still works.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [data, setData] = useState<ProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const apiUrl = useMemo(
    () => buildProductsUrl(urlFilters, page, PAGE_SIZE),
    [urlFilters, page]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || "Unable to load rings.");
      }
      const json = (await res.json()) as ProductsResponse;
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load rings.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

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
        const res = await fetch(buildProductsUrl(draft, 1, 1), { signal: controller.signal });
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
  }, [filtersOpen, draft]);

  // Mobile filters panel: focus on open, trap focus while open, restore focus on close.
  useEffect(() => {
    if (filtersOpen) {
      requestAnimationFrame(() => closeDrawerRef.current?.focus());
    } else if (drawerWasOpen.current) {
      filtersButtonRef.current?.focus();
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
            "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
          )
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
      label: `Size: US ${size}`,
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

  const desktopHasActiveFilters = hasActiveFilterValue(urlFilters);
  const draftHasActiveFilters = hasActiveFilterValue(draft);

  const totalPages = data?.totalPages ?? 1;
  const items = data?.items ?? [];
  const displayPage = Math.min(page, totalPages);
  const pageOutOfRange = !!data && !loading && page > totalPages;

  const gridCells = useMemo<GalleryCell[]>(() => {
    const cells: GalleryCell[] = [];
    items.forEach((product, index) => {
      cells.push({ kind: "product", product });
      const position = index + 1;
      if (position % 6 === 0 && galleryTiles.length > 0) {
        const slot = Math.floor(position / 6) - 1;
        cells.push({
          kind: "tile",
          tile: galleryTiles[slot % galleryTiles.length],
          slot,
        });
      }
    });
    return cells;
  }, [items, galleryTiles]);

  const applyButtonCount = previewCount ?? total;

  return (
    <Layout hideBackLink>
      <main className="pb-16">
        {/* Banner: breadcrumb, short title, one line of text */}
        <section
          className="border-b border-hairline bg-parchment py-8 md:py-14"
          aria-labelledby="rings-heading"
        >
          <div className="container-page">
            <nav
              aria-label="Breadcrumb"
              className="text-xs uppercase tracking-[0.12em] text-stone"
            >
              <ol className="flex flex-wrap items-center gap-1">
                <li>
                  <Link
                    to="/"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-1 transition-colors hover:text-brass"
                  >
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li className="px-1 text-olive" aria-current="page">
                  Rings
                </li>
              </ol>
            </nav>
            <h1
              id="rings-heading"
              className="font-display text-4xl leading-[1.04] text-olive md:text-6xl"
            >
              {ringsBannerTitle(urlFilters)}
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-stone md:text-base">
              Fine rings in precious metals and considered stones.
            </p>
          </div>
        </section>

        {/* Shop by style */}
        {styleTiles.length > 0 ? (
          <section
            aria-labelledby="rings-style-heading"
            className="container-page mt-10 md:mt-14"
          >
            <h2
              id="rings-style-heading"
              className="font-display text-2xl leading-tight text-olive md:text-3xl"
            >
              Shop by style
            </h2>
            <ul
              className={`mt-4 ${
                styleTiles.length > 6
                  ? "no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5"
                  : "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
              }`}
            >
              {styleTiles.map((tile) => (
                <li
                  key={tile.value}
                  className={styleTiles.length > 6 ? "w-[45%] shrink-0" : "min-w-0"}
                >
                  <Link
                    to={`/rings?style=${encodeURIComponent(tile.value)}`}
                    className="group flex h-full flex-col focus-visible:outline-offset-4"
                  >
                    <ArchFrame className="aspect-[4/5] w-full">
                      {tile.imageUrl ? (
                        <ResponsiveImage
                          src={tile.imageUrl}
                          alt=""
                          width={640}
                          height={800}
                          sizes="(min-width: 1024px) 18vw, (min-width: 640px) 30vw, 45vw"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ArchPlaceholder label={tile.label} />
                      )}
                    </ArchFrame>
                    <span className="mt-2 flex items-baseline justify-between gap-2">
                      <span className="font-display text-base leading-tight text-olive transition-colors group-hover:text-brass">
                        {tile.label}
                      </span>
                      <span className="shrink-0 text-xs text-stone">
                        {tile.count} {tile.count === 1 ? "ring" : "rings"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Shop by shape */}
        {shapes.length > 0 ? (
          <section
            aria-labelledby="rings-shape-heading"
            className="container-page mt-10 md:mt-14"
          >
            <h2
              id="rings-shape-heading"
              className="font-display text-2xl leading-tight text-olive md:text-3xl"
            >
              Shop by shape
            </h2>
            <ShapeTileGrid
              shapes={shapes}
              selected={shape}
              onSelect={(item) =>
                updateParams({ shape: shape === item.value ? null : item.value })
              }
              className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6"
            />
          </section>
        ) : null}

        <div className="container-page">
          {/* Slim toolbar: on-hand toggle, filters button, count, quick stone chips */}
          <div className="mt-6 border-y border-hairline py-2.5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <button
                type="button"
                aria-pressed={onHandView}
                onClick={() => setOnHandView(!onHandView)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2.5 text-xs font-medium uppercase tracking-wideish text-ink-900"
              >
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                    onHandView ? "border-brass bg-brass" : "border-stone bg-linen"
                  }`}
                  aria-hidden="true"
                >
                  <span
                    className={`block h-3.5 w-3.5 rounded-full transition-transform ${
                      onHandView
                        ? "translate-x-[18px] bg-linen"
                        : "translate-x-[3px] bg-stone"
                    }`}
                  />
                </span>
                On-hand view
              </button>

              <button
                type="button"
                onClick={() => setSidebarOpen((open) => !open)}
                aria-expanded={sidebarOpen}
                aria-controls="rings-sidebar"
                className="hidden min-h-[44px] shrink-0 items-center gap-2 border border-line px-3 text-xs font-medium uppercase tracking-wideish text-ink-900 transition-colors hover:border-ink-900 lg:inline-flex"
              >
                Filter and sort
                {desktopHasActiveFilters ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brass px-1 text-xs leading-none text-pearl">
                    {activeFilters.length}
                  </span>
                ) : null}
              </button>

              <button
                ref={filtersButtonRef}
                type="button"
                onClick={openFilters}
                aria-expanded={filtersOpen}
                aria-controls="mobile-filters-panel"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 border border-line px-3 text-xs font-medium uppercase tracking-wideish text-ink-900 transition-colors hover:border-ink-900 lg:hidden"
              >
                Filter and sort
                {desktopHasActiveFilters ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brass px-1 text-xs leading-none text-pearl">
                    {activeFilters.length}
                  </span>
                ) : null}
              </button>

              <p className="shrink-0 text-xs text-ink-500" aria-live="polite">
                {loading ? "Loading rings..." : `${total} ${total === 1 ? "ring" : "rings"}`}
              </p>

              <div
                className="no-scrollbar -mx-5 flex w-[calc(100%+2.5rem)] items-center gap-2 overflow-x-auto px-5 pb-0.5 lg:mx-0 lg:ml-auto lg:w-auto lg:px-0"
                role="group"
                aria-label="Quick stone filters"
              >
                {QUICK_STONE_CHIPS.map((chip) => {
                  const active = stone === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateParams({ stone: active ? null : chip.value })}
                      className={`inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-xs font-medium transition-colors ${
                        active
                          ? "border-brass bg-brass text-linen"
                          : "border-hairline bg-linen text-stone hover:border-brass"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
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
                  className="inline-flex min-h-[44px] items-center gap-2 border border-line px-3 text-xs font-medium uppercase tracking-wideish text-ink-900 hover:border-ink-900"
                  aria-label={`Remove filter: ${filter.label}`}
                >
                  <span>{filter.label}</span>
                  <span aria-hidden="true">&times;</span>
                </button>
              ))}
              <button
                type="button"
                onClick={clearAll}
                className="ml-1 inline-flex min-h-[44px] items-center text-xs font-medium uppercase tracking-wideish text-ink-900 underline underline-offset-4 hover:text-ink-500"
              >
                Clear all
              </button>
            </div>
          ) : null}
        </div>

        <section aria-labelledby="rings-results-heading" className="container-page mt-6">
          <h2 id="rings-results-heading" className="sr-only">
            Ring results
          </h2>

          <div
            className={
              sidebarOpen ? "lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8" : ""
            }
          >
            {sidebarOpen ? (
              <aside
                id="rings-sidebar"
                aria-label="Filters and sort"
                className="hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pr-1"
              >
                <FilterPanel
                  idPrefix="desktop"
                  value={urlFilters}
                  onChange={updateFiltersFromPanel}
                  onClearAll={clearAll}
                  availableMetals={availableMetals}
                  availableCarats={availableCarats}
                  availableShapes={availableShapes}
                  priceBounds={priceBounds}
                  hasActiveFilters={desktopHasActiveFilters}
                />
              </aside>
            ) : null}

            <div className="min-w-0">
              <div className="-mx-5 lg:mx-0">
                {loading && (
                  <div
                    className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4"
                    aria-label="Loading rings"
                  >
                    {Array.from({ length: 12 }).map((_, index) => (
                      <ProductCardSkeleton key={index} />
                    ))}
                  </div>
                )}

                {!loading && error && (
                  <div className="border-y border-hairline">
                    <ErrorState message={error} onRetry={load} />
                  </div>
                )}

                {!loading && !error && !pageOutOfRange && items.length === 0 && (
                  <EmptyState
                    title="No rings found"
                    message="Try adjusting your filters or search to discover more pieces."
                  />
                )}

                {!loading && !error && !pageOutOfRange && items.length > 0 && (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
                    {gridCells.map((cell) =>
                      cell.kind === "product" ? (
                        <GalleryProductCard
                          key={`p-${cell.product.id}`}
                          product={cell.product}
                          carat={carat || null}
                          metal={metal || null}
                          variant="catalog"
                        />
                      ) : (
                        <div
                          key={`t-${cell.slot}-${cell.tile.id}`}
                          className="col-span-2 aspect-[4/5] bg-linen lg:col-span-2 lg:row-span-2 lg:aspect-auto"
                        >
                          <EditorialTile tile={cell.tile} className="h-full w-full" />
                        </div>
                      )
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
                  <p className="text-xs text-ink-500">
                    Page <span className="text-ink-900">{displayPage}</span> of{" "}
                    <span className="text-ink-900">{totalPages}</span>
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

        {/* Trust strip: only promises already written on the site */}
        <section className="container-page mt-12" aria-label="Our promises">
          <ul className="flex flex-col items-center gap-2 border-t border-hairline pt-6 text-center sm:flex-row sm:justify-center sm:gap-8">
            {TRUST_LINES.map((line) => (
              <li
                key={line}
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-stone"
              >
                <span aria-hidden="true" className="text-xs text-brass">
                  &#9670;
                </span>
                {line}
              </li>
            ))}
          </ul>
        </section>

        {/* Mobile filters: full-screen panel */}
        {filtersOpen && (
          <div
            id="mobile-filters-panel"
            className="fixed inset-0 z-50 flex flex-col bg-linen lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Filters and sort"
          >
            <div className="container-page flex h-16 shrink-0 items-center justify-between border-b border-hairline">
              <h2 className="text-sm font-medium uppercase tracking-wideish text-ink-900">
                Filters &amp; sort
              </h2>
              <button
                ref={closeDrawerRef}
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center text-ink-900"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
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
            <div className="container-page flex-1 overflow-y-auto py-6">
              <FilterPanel
                idPrefix="mobile"
                value={draft}
                onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
                onClearAll={() => setDraft(DEFAULT_FILTERS)}
                availableMetals={availableMetals}
                availableCarats={availableCarats}
                availableShapes={availableShapes}
                priceBounds={priceBounds}
                hasActiveFilters={draftHasActiveFilters}
              />
            </div>
            <div className="container-page flex shrink-0 gap-3 border-t border-hairline py-4">
              <button
                type="button"
                onClick={() => setDraft(DEFAULT_FILTERS)}
                className="btn-secondary flex-1 px-3"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={applyDraft}
                className="btn-primary flex-1 px-3"
              >
                Apply ({applyButtonCount} {applyButtonCount === 1 ? "result" : "results"})
              </button>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}

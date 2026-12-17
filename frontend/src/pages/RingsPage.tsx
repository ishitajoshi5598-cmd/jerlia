import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { ProductCard } from "../components/ProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { API_BASE } from "../lib/apiBase";
import { formatPriceCents } from "../lib/format";
import {
  METAL_OPTIONS,
  STONE_OPTIONS,
  STYLE_OPTIONS,
  SIZE_OPTIONS,
  SORT_OPTIONS,
  labelForMetal,
  labelForStone,
  labelForStyle,
  type SortValue,
} from "../lib/catalog";
import type { Product } from "../lib/types";

type ProductsResponse = {
  items: Product[];
  total: number;
  page: number;
  totalPages: number;
};

function parsePositiveInt(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

function parseDollarInput(value: string | null): string {
  if (value === null || value === "") return "";
  // allow plain number with optional decimals (dollars)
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

export function RingsPage() {
  useDocumentTitle("Rings | Jerlia", { canonicalPath: "/rings" });
  const [params, setParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const filtersButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeDrawerRef = useRef<HTMLButtonElement | null>(null);
  const drawerWasOpen = useRef(false);

  // Read & validate URL state (invalid values are ignored, not crashing)
  const metalRaw = params.get("metal") || "";
  const stoneRaw = params.get("stone") || "";
  const styleRaw = params.get("style") || "";
  const sizeRaw = params.get("size") || "";
  const sortRaw = params.get("sort") || "";

  const metal = METAL_OPTIONS.some((o) => o.value === metalRaw) ? (metalRaw as (typeof METAL_OPTIONS)[number]["value"]) : "";
  const stone = STONE_OPTIONS.some((o) => o.value === stoneRaw) ? (stoneRaw as (typeof STONE_OPTIONS)[number]["value"]) : "";
  const style = STYLE_OPTIONS.some((o) => o.value === styleRaw) ? (styleRaw as (typeof STYLE_OPTIONS)[number]["value"]) : "";
  const size = SIZE_OPTIONS.some((o) => o === sizeRaw) ? (sizeRaw as (typeof SIZE_OPTIONS)[number]) : "";
  const sort: SortValue = SORT_OPTIONS.some((o) => o.value === sortRaw) ? (sortRaw as SortValue) : "newest";
  const search = (params.get("search") || "").trim().slice(0, 100);
  const minPriceRaw = parseDollarInput(params.get("minPrice"));
  const maxPriceRaw = parseDollarInput(params.get("maxPrice"));
  const page = parsePositiveInt(params.get("page")) ?? 1;

  // Local inputs for price (so typing is smooth) synced from URL
  const [minPriceInput, setMinPriceInput] = useState(minPriceRaw);
  const [maxPriceInput, setMaxPriceInput] = useState(maxPriceRaw);
  useEffect(() => { setMinPriceInput(minPriceRaw); }, [minPriceRaw]);
  useEffect(() => { setMaxPriceInput(maxPriceRaw); }, [maxPriceRaw]);

  const [data, setData] = useState<ProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const clearAll = () => {
    setParams(new URLSearchParams());
  };

  // Build API query (convert dollars to integer cents)
  const apiUrl = useMemo(() => {
    const q = new URLSearchParams();
    q.set("limit", "12");
    q.set("page", String(page));
    q.set("sort", sort);
    if (metal) q.set("metal", metal);
    if (stone) q.set("stone", stone);
    if (style) q.set("style", style);
    if (size) q.set("size", size);
    if (search) q.set("search", search);
    const minCents = dollarsToCents(minPriceRaw);
    const maxCents = dollarsToCents(maxPriceRaw);
    if (minCents !== null) q.set("minPrice", String(minCents));
    if (maxCents !== null) q.set("maxPrice", String(maxCents));
    return `${API_BASE}/api/products?${q.toString()}`;
  }, [page, sort, metal, stone, style, size, search, minPriceRaw, maxPriceRaw]);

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

  // Mobile filters panel: focus on open, trap focus while open, restore focus on close.
  useEffect(() => {
    if (drawerOpen) {
      requestAnimationFrame(() => closeDrawerRef.current?.focus());
    } else if (drawerWasOpen.current) {
      filtersButtonRef.current?.focus();
    }
    drawerWasOpen.current = drawerOpen;
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setDrawerOpen(false);
        return;
      }
      if (e.key === "Tab") {
        const root = document.getElementById("mobile-filters");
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
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  const activeFilters: { key: string; label: string; onRemove: () => void }[] = [];
  if (search) activeFilters.push({ key: "search", label: `Search: “${search}”`, onRemove: () => updateParams({ search: null }) });
  if (metal) activeFilters.push({ key: "metal", label: `Metal: ${labelForMetal(metal)}`, onRemove: () => updateParams({ metal: null }) });
  if (stone) activeFilters.push({ key: "stone", label: `Stone: ${labelForStone(stone)}`, onRemove: () => updateParams({ stone: null }) });
  if (style) activeFilters.push({ key: "style", label: `Style: ${labelForStyle(style)}`, onRemove: () => updateParams({ style: null }) });
  if (size) activeFilters.push({ key: "size", label: `Size: ${size}`, onRemove: () => updateParams({ size: null }) });
  if (minPriceRaw) activeFilters.push({ key: "minPrice", label: `Min: ${formatDollarsLabel(minPriceRaw)}`, onRemove: () => { setMinPriceInput(""); updateParams({ minPrice: null }); } });
  if (maxPriceRaw) activeFilters.push({ key: "maxPrice", label: `Max: ${formatDollarsLabel(maxPriceRaw)}`, onRemove: () => { setMaxPriceInput(""); updateParams({ maxPrice: null }); } });

  function applyPriceFilters() {
    // normalize: only accept valid dollar inputs
    const min = parseDollarInput(minPriceInput);
    const max = parseDollarInput(maxPriceInput);
    // Avoid updating the URL (and resetting page / adding history) when nothing changed.
    if (min === minPriceRaw && max === maxPriceRaw) return;
    updateParams({ minPrice: min || null, maxPrice: max || null });
  }

  function onPriceKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      applyPriceFilters();
    }
  }

  const filterControls = (prefix: string) => (
    <div className="space-y-6 lg:flex lg:flex-wrap lg:items-end lg:gap-4 lg:space-y-0">
      <div className="min-w-0">
        <label htmlFor={`${prefix}-metal`} className="label-caps block">Metal</label>
        <select
          id={`${prefix}-metal`}
          value={metal}
          onChange={(e) => updateParams({ metal: e.target.value || null })}
          className="input-base mt-2 lg:min-w-[140px]"
        >
          <option value="">All metals</option>
          {METAL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className="min-w-0">
        <label htmlFor={`${prefix}-stone`} className="label-caps block">Stone</label>
        <select
          id={`${prefix}-stone`}
          value={stone}
          onChange={(e) => updateParams({ stone: e.target.value || null })}
          className="input-base mt-2 lg:min-w-[140px]"
        >
          <option value="">All stones</option>
          {STONE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className="min-w-0">
        <label htmlFor={`${prefix}-style`} className="label-caps block">Style</label>
        <select
          id={`${prefix}-style`}
          value={style}
          onChange={(e) => updateParams({ style: e.target.value || null })}
          className="input-base mt-2 lg:min-w-[140px]"
        >
          <option value="">All styles</option>
          {STYLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className="min-w-0">
        <label htmlFor={`${prefix}-size`} className="label-caps block">Size</label>
        <select
          id={`${prefix}-size`}
          value={size}
          onChange={(e) => updateParams({ size: e.target.value || null })}
          className="input-base mt-2 lg:min-w-[120px]"
        >
          <option value="">Any size</option>
          {SIZE_OPTIONS.map((s) => <option key={s} value={s}>US {s}</option>)}
        </select>
      </div>

      <fieldset className="min-w-0">
        <legend className="label-caps">Price (USD)</legend>
        <div className="mt-2 flex items-center gap-2">
          <div>
            <label htmlFor={`${prefix}-min-price`} className="sr-only">Minimum price in dollars</label>
            <input
              id={`${prefix}-min-price`}
              inputMode="decimal"
              type="text"
              placeholder="Min"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value.replace(/[^\d.]/g, ""))}
              onBlur={applyPriceFilters}
              onKeyDown={onPriceKeyDown}
              className="input-base w-24"
            />
          </div>
          <span aria-hidden="true" className="text-ink-500">&ndash;</span>
          <div>
            <label htmlFor={`${prefix}-max-price`} className="sr-only">Maximum price in dollars</label>
            <input
              id={`${prefix}-max-price`}
              inputMode="decimal"
              type="text"
              placeholder="Max"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value.replace(/[^\d.]/g, ""))}
              onBlur={applyPriceFilters}
              onKeyDown={onPriceKeyDown}
              className="input-base w-24"
            />
          </div>
        </div>
      </fieldset>
    </div>
  );

  const sortControl = (prefix: string) => (
    <div className="min-w-0">
      <label htmlFor={`${prefix}-sort`} className="label-caps block">Sort by</label>
      <select
        id={`${prefix}-sort`}
        value={sort}
        onChange={(e) => updateParams({ sort: e.target.value })}
        className="input-base mt-2 lg:min-w-[180px]"
      >
        {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const items = data?.items ?? [];
  const displayPage = Math.min(page, totalPages);
  const pageOutOfRange = !!data && !loading && page > totalPages;

  return (
    <Layout>
      <main className="container-page py-10 md:py-16">
        <div className="max-w-3xl">
          <p className="label-caps">The collection</p>
          <h1 className="mt-3 font-serif text-5xl font-medium leading-[1.02] tracking-[-0.01em] text-ink-900 md:text-6xl">Rings</h1>
          <p className="mt-4 text-base leading-7 text-ink-700">
            Discover rings made to be worn, loved, and kept — crafted in precious metals and
            finished with thoughtful detail.
          </p>
        </div>

        <section aria-labelledby="rings-results-heading">
          <h2 id="rings-results-heading" className="sr-only">Ring results</h2>

          {/* Desktop filters: one slim row above the grid */}
          <div className="mt-8 hidden border-y border-line py-4 lg:block" aria-label="Filters">
            <div className="flex flex-wrap items-end gap-4">
              {filterControls("desktop")}
              <div className="ml-auto flex items-end gap-4">
                {sortControl("desktop")}
                {activeFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="inline-flex min-h-[44px] items-center text-[11px] font-medium uppercase tracking-wideish text-ink-900 underline underline-offset-4 hover:text-ink-500"
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Mobile toolbar */}
          <div className="mt-8 flex items-end gap-3 border-y border-line py-4 lg:hidden">
            <button
              ref={filtersButtonRef}
              type="button"
              className="btn-secondary flex-1 px-4"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="mobile-filters"
            >
              Filters{activeFilters.length > 0 ? ` (${activeFilters.length})` : ""}
            </button>
            <div className="flex-1">
              <label htmlFor="mobile-sort" className="label-caps block">Sort by</label>
              <select
                id="mobile-sort"
                value={sort}
                onChange={(e) => updateParams({ sort: e.target.value })}
                className="input-base mt-2"
              >
                {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-500" aria-live="polite">
              {loading ? "Loading rings..." : `${total} ${total === 1 ? "ring" : "rings"}`}
            </p>
          </div>

          {activeFilters.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
              {activeFilters.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={f.onRemove}
                  className="inline-flex min-h-[44px] items-center gap-2 border border-line px-3 text-[11px] font-medium uppercase tracking-wideish text-ink-900 hover:border-ink-900"
                  aria-label={`Remove filter: ${f.label}`}
                >
                  <span>{f.label}</span>
                  <span aria-hidden="true">&times;</span>
                </button>
              ))}
              <button
                type="button"
                onClick={clearAll}
                className="ml-1 inline-flex min-h-[44px] items-center text-[11px] font-medium uppercase tracking-wideish text-ink-900 underline underline-offset-4 hover:text-ink-500"
              >
                Clear all
              </button>
            </div>
          )}

          <div className="mt-8">
            {loading && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 md:gap-y-14 xl:grid-cols-4" aria-label="Loading rings">
                {Array.from({ length: 12 }).map((_, i) => <ProductCardSkeleton key={i} />)}
              </div>
            )}

            {!loading && error && <ErrorState message={error} onRetry={load} />}

            {!loading && !error && !pageOutOfRange && items.length === 0 && (
              <EmptyState
                title="No rings found"
                message="Try adjusting your filters or search to discover more pieces."
              />
            )}

            {!loading && !error && !pageOutOfRange && items.length > 0 && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 md:gap-y-14 xl:grid-cols-4">
                {items.map((product) => <ProductCard key={product.id} product={product} />)}
              </div>
            )}
          </div>

          {!loading && !error && !pageOutOfRange && totalPages > 1 && (
            <nav className="mt-14 flex items-center justify-center gap-4" aria-label="Pagination">
              <button
                type="button"
                onClick={() => updateParams({ page: String(displayPage - 1) }, false)}
                disabled={displayPage <= 1}
                className="btn-secondary px-4"
              >
                Previous
              </button>
              <p className="text-xs text-ink-500">
                Page <span className="text-ink-900">{displayPage}</span> of <span className="text-ink-900">{totalPages}</span>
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
        </section>

        {/* Mobile filters: full-screen panel */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex flex-col bg-paper lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
            <div className="container-page flex h-16 shrink-0 items-center justify-between border-b border-line">
              <h2 className="text-sm font-medium uppercase tracking-wideish text-ink-900">Filters</h2>
              <button
                ref={closeDrawerRef}
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center text-ink-900"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <div id="mobile-filters" className="container-page flex-1 overflow-y-auto py-6">
              {filterControls("mobile")}
              <div className="mt-6">{sortControl("mobile")}</div>
            </div>
            <div className="container-page flex shrink-0 gap-3 border-t border-line py-4">
              <button type="button" onClick={clearAll} className="btn-secondary flex-1">
                Clear all
              </button>
              <button type="button" onClick={() => setDrawerOpen(false)} className="btn-primary flex-1">
                Show results
              </button>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}

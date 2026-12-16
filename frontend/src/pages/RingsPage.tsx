import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Layout } from "../components/Layout";
import { ProductCard } from "../components/ProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { useDocumentTitle } from "../lib/useDocumentTitle";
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
  useDocumentTitle("Rings | Jerlia");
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

  const apiBase = import.meta.env.VITE_API_URL || "http://localhost:4000";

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
    return `${apiBase}/api/products?${q.toString()}`;
  }, [apiBase, page, sort, metal, stone, style, size, search, minPriceRaw, maxPriceRaw]);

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

  // Mobile filters drawer: focus on open, trap focus while open, restore focus on close.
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
    return () => window.removeEventListener("keydown", onKey);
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

  const filterControls = (
    <div className="space-y-8">
      <div>
        <label htmlFor="filter-metal" className="block text-xs tracking-wideish uppercase text-ink-500">Metal</label>
        <select
          id="filter-metal"
          value={metal}
          onChange={(e) => updateParams({ metal: e.target.value || null })}
          className="mt-3 w-full border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900"
        >
          <option value="">All metals</option>
          {METAL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor="filter-stone" className="block text-xs tracking-wideish uppercase text-ink-500">Stone</label>
        <select
          id="filter-stone"
          value={stone}
          onChange={(e) => updateParams({ stone: e.target.value || null })}
          className="mt-3 w-full border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900"
        >
          <option value="">All stones</option>
          {STONE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor="filter-style" className="block text-xs tracking-wideish uppercase text-ink-500">Style</label>
        <select
          id="filter-style"
          value={style}
          onChange={(e) => updateParams({ style: e.target.value || null })}
          className="mt-3 w-full border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900"
        >
          <option value="">All styles</option>
          {STYLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div>
        <label htmlFor="filter-size" className="block text-xs tracking-wideish uppercase text-ink-500">Size</label>
        <select
          id="filter-size"
          value={size}
          onChange={(e) => updateParams({ size: e.target.value || null })}
          className="mt-3 w-full border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900"
        >
          <option value="">Any size</option>
          {SIZE_OPTIONS.map((s) => <option key={s} value={s}>US {s}</option>)}
        </select>
      </div>

      <fieldset>
        <legend className="block text-xs tracking-wideish uppercase text-ink-500">Price (USD)</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="filter-min-price" className="sr-only">Minimum price in dollars</label>
            <input
              id="filter-min-price"
              inputMode="decimal"
              type="text"
              placeholder="Min"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value.replace(/[^\d.]/g, ""))}
              onBlur={applyPriceFilters}
              onKeyDown={onPriceKeyDown}
              className="w-full border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900 placeholder:text-ink-500"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="sr-only">Maximum price in dollars</label>
            <input
              id="filter-max-price"
              inputMode="decimal"
              type="text"
              placeholder="Max"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value.replace(/[^\d.]/g, ""))}
              onBlur={applyPriceFilters}
              onKeyDown={onPriceKeyDown}
              className="w-full border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900 placeholder:text-ink-500"
            />
          </div>
        </div>
        <p className="mt-2 text-xs text-ink-500">Enter whole dollars (e.g. 500).</p>
      </fieldset>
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
        <div className="border-b border-line pb-8">
          <p className="text-xs tracking-wideish uppercase text-ink-500">The collection</p>
          <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">Rings</h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-ink-700">
            Explore our collection of rings, crafted in precious metals and set with thoughtful detail.
          </p>
        </div>

        <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-10">
          {/* Desktop filters */}
          <aside className="hidden lg:block lg:col-span-3" aria-label="Filters">
            <div className="sticky top-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-serif text-2xl text-ink-900">Filters</h2>
                {activeFilters.length > 0 && (
                  <button type="button" onClick={clearAll} className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700">
                    Clear all
                  </button>
                )}
              </div>
              {filterControls}
            </div>
          </aside>

          <section className="lg:col-span-9" aria-labelledby="rings-results-heading">
            <h2 id="rings-results-heading" className="sr-only">Ring results</h2>

            {/* Toolbar */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm text-ink-700" aria-live="polite">
                  {loading ? "Loading rings..." : `${total} ${total === 1 ? "ring" : "rings"}`}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  ref={filtersButtonRef}
                  type="button"
                  className="lg:hidden inline-flex items-center gap-2 border border-ink-900 px-4 py-3 text-sm text-ink-900 hover:bg-ivory-100"
                  onClick={() => setDrawerOpen(true)}
                  aria-expanded={drawerOpen}
                  aria-controls="mobile-filters"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                    <path d="M4 6h16M7 12h10M10 18h4" />
                  </svg>
                  Filters{activeFilters.length > 0 ? ` (${activeFilters.length})` : ""}
                </button>
                <div>
                  <label htmlFor="sort" className="sr-only">Sort by</label>
                  <select
                    id="sort"
                    value={sort}
                    onChange={(e) => updateParams({ sort: e.target.value })}
                    className="border border-line bg-ivory-50 px-3 py-3 text-sm text-ink-900 min-w-[190px]"
                  >
                    {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Active filters */}
            {activeFilters.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Active filters">
                {activeFilters.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={f.onRemove}
                    className="inline-flex items-center gap-2 border border-line bg-ivory-100 px-3 py-2 text-xs text-ink-900 hover:border-ink-500"
                    aria-label={`Remove filter: ${f.label}`}
                  >
                    <span>{f.label}</span>
                    <span aria-hidden="true">×</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearAll}
                  className="ml-1 text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
                >
                  Clear all
                </button>
              </div>
            )}

            {/* Results */}
            <div className="mt-8">
              {loading && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-12" aria-label="Loading rings">
                  {Array.from({ length: 12 }).map((_, i) => <ProductCardSkeleton key={i} />)}
                </div>
              )}

              {!loading && error && (
                <ErrorState message={error} onRetry={load} />
              )}

              {!loading && !error && !pageOutOfRange && items.length === 0 && (
                <EmptyState
                  title="No rings found"
                  message="Try adjusting your filters or search to see more pieces."
                />
              )}

              {!loading && !error && !pageOutOfRange && items.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-12">
                  {items.map((product) => <ProductCard key={product.id} product={product} />)}
                </div>
              )}
            </div>

            {/* Pagination */}
            {!loading && !error && !pageOutOfRange && totalPages > 1 && (
              <nav className="mt-14 flex items-center justify-center gap-3" aria-label="Pagination">
                <button
                  type="button"
                  onClick={() => updateParams({ page: String(displayPage - 1) }, false)}
                  disabled={displayPage <= 1}
                  className="px-4 py-3 text-sm border border-line text-ink-900 hover:bg-ivory-100 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <p className="text-sm text-ink-700 px-2">
                  Page <span className="text-ink-900">{displayPage}</span> of <span className="text-ink-900">{totalPages}</span>
                </p>
                <button
                  type="button"
                  onClick={() => updateParams({ page: String(displayPage + 1) }, false)}
                  disabled={displayPage >= totalPages}
                  className="px-4 py-3 text-sm border border-line text-ink-900 hover:bg-ivory-100 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </nav>
            )}
          </section>
        </div>

        {/* Mobile filters drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
            <button
              type="button"
              className="absolute inset-0 bg-ink-900/30"
              aria-hidden="true"
              tabIndex={-1}
              onClick={() => setDrawerOpen(false)}
            />
            <div id="mobile-filters" className="absolute inset-y-0 left-0 w-full max-w-sm bg-ivory-50 border-r border-line overflow-y-auto">
              <div className="flex items-center justify-between px-5 py-5 border-b border-line">
                <h2 className="font-serif text-2xl text-ink-900">Filters</h2>
                <button
                  ref={closeDrawerRef}
                  type="button"
                  className="p-2 -mr-2 text-ink-900"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close filters"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <div className="p-5">
                {filterControls}
              </div>
              <div className="p-5 border-t border-line flex gap-3">
                <button
                  type="button"
                  onClick={() => { clearAll(); setDrawerOpen(false); }}
                  className="flex-1 border border-ink-900 px-4 py-3 text-sm text-ink-900 hover:bg-ivory-100"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="flex-1 bg-emerald-800 px-4 py-3 text-sm text-ivory-50 hover:bg-emerald-700"
                >
                  Show results
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}












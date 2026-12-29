import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminRequest, type AdminProduct, type AdminProductListResponse } from "../../lib/adminApi";
import { formatPriceCents } from "../../lib/format";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { isPlaceholderRingImage } from "../../lib/responsiveImage";
import { labelForMetal, labelForShape, labelForStyle, METAL_OPTIONS, SHAPE_OPTIONS, STONE_OPTIONS, STYLE_OPTIONS } from "../../lib/catalog";
import { CATEGORY_RULES, CATEGORY_SLUGS, categoryRules, productPath } from "../../lib/categories";

const COLUMNS = [
  { key: "status", label: "Status" },
  { key: "inventory", label: "Inventory" },
  { key: "shape", label: "Shape" },
  { key: "style", label: "Style" },
  { key: "metal", label: "Metal" },
  { key: "price", label: "Price" },
  { key: "created", label: "Created" },
  { key: "updated", label: "Updated" },
] as const;
type ColumnKey = (typeof COLUMNS)[number]["key"];
const ALL_COLUMNS = COLUMNS.map((column) => column.key);
const COLUMNS_KEY = "jerlia-admin-products-columns";

function readStoredColumns(): ColumnKey[] {
  try {
    const raw = window.localStorage.getItem(COLUMNS_KEY);
    if (!raw) return ALL_COLUMNS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ALL_COLUMNS;
    return ALL_COLUMNS.filter((key) => parsed.includes(key));
  } catch {
    return ALL_COLUMNS;
  }
}

/** Lowest price with the cheapest enabled variant and option adjustments. */
function fromPriceCents(product: AdminProduct): number {
  let total = product.basePrice;
  const variantAdjustments = product.variants.map((variant) => variant.priceAdjustment ?? 0);
  if (variantAdjustments.length > 0) total += Math.min(0, ...variantAdjustments);
  for (const group of product.optionGroups) {
    const adjustments = group.options
      .filter((option) => option.enabled)
      .map((option) => option.priceAdjustment ?? 0);
    if (adjustments.length > 0) total += Math.min(...adjustments);
  }
  return Math.max(0, total);
}

function csvCell(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  const guarded = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${guarded.replace(/"/g, '""')}"`;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

function inventoryOf(product: AdminProduct): { stock: number; sizes: number; hasLow: boolean } {
  return {
    stock: product.variants.reduce((sum, variant) => sum + Math.max(0, variant.stock), 0),
    sizes: product.variants.filter((variant) => variant.stock > 0).length,
    hasLow: product.variants.some((variant) => variant.stock <= 1),
  };
}

function stockSummary(product: AdminProduct): string {
  const { stock, sizes } = inventoryOf(product);
  const slug = categoryRules(product.category?.slug).slug;
  if (slug === "earrings") return `${stock} in stock`;
  if (slug === "necklaces") {
    return `${stock} in stock across ${sizes} ${sizes === 1 ? "length" : "lengths"}`;
  }
  return `${stock} in stock for ${sizes} ${sizes === 1 ? "size" : "sizes"}`;
}

export function AdminProductsPage() {
  useDocumentTitle("Products | Jerlia Admin", { noindex: true });
  const { csrfToken } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const status = searchParams.get("status") ?? "";
  const search = searchParams.get("q") ?? "";
  const category = searchParams.get("category") ?? "";
  const shape = searchParams.get("shape") ?? "";
  const style = searchParams.get("style") ?? "";
  const metal = searchParams.get("metal") ?? "";
  const stone = searchParams.get("stone") ?? "";
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);

  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => setSearchInput(search), [search]);

  const [data, setData] = useState<AdminProductListResponse | null>(null);
  const [allProducts, setAllProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [pendingBulk, setPendingBulk] = useState<"activate" | "deactivate" | null>(null);
  const [columns, setColumns] = useState<ColumnKey[]>(readStoredColumns);
  const [columnsOpen, setColumnsOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(COLUMNS_KEY, JSON.stringify(columns));
    } catch {
      // Storage may be unavailable.
    }
  }, [columns]);

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== "page") next.delete("page");
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      query.set("page", String(page));
      query.set("limit", "50");
      if (search) query.set("search", search);
      if (category) query.set("category", category);
      if (shape) query.set("shape", shape);
      if (style) query.set("style", style);
      if (metal) query.set("metal", metal);
      if (stone) query.set("stone", stone);
      if (status === "active" || status === "inactive" || status === "demo") query.set("status", status);
      const res = await adminRequest<AdminProductListResponse>(`/api/admin/products?${query.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load products.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page, search, category, shape, style, metal, stone, status]);

  useEffect(() => {
    void load();
  }, [load]);

  // Every product (paged) for the summary strip.
  const loadAll = useCallback(async () => {
    try {
      const all: AdminProduct[] = [];
      let currentPage = 1;
      let pages = 1;
      do {
        const res = await adminRequest<AdminProductListResponse>(`/api/admin/products?page=${currentPage}&limit=100`);
        all.push(...res.items);
        pages = Math.min(res.totalPages, 10);
        currentPage += 1;
      } while (currentPage <= pages);
      setAllProducts(all);
    } catch {
      // The strip hides when the catalogue cannot be loaded.
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll, busy]);

  const summary = useMemo(() => {
    const variants = allProducts.flatMap((product) =>
      product.variants.map((variant) => ({
        stock: variant.stock,
        price: product.basePrice + (variant.priceAdjustment ?? 0),
      }))
    );
    return {
      active: allProducts.filter((product) => product.isActive).length,
      inactive: allProducts.filter((product) => !product.isActive).length,
      lowStock: variants.filter((variant) => variant.stock > 0 && variant.stock <= 1).length,
      outOfStock: variants.filter((variant) => variant.stock <= 0).length,
      inventoryValue: variants.reduce((sum, variant) => sum + Math.max(0, variant.stock) * variant.price, 0),
    };
  }, [allProducts]);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const pageStart = total === 0 ? 0 : (page - 1) * 50 + 1;
  const pageEnd = Math.min(page * 50, total);
  const allSelected = items.length > 0 && items.every((item) => selected.includes(item.id));

  function toggleSelected(id: number) {
    setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
  }

  async function runBulk(action: "activate" | "deactivate") {
    if (!csrfToken || selected.length === 0) return;
    setBusy(true);
    setActionError(null);
    try {
      await adminRequest("/api/admin/products/bulk", {
        method: "POST",
        csrfToken,
        body: { action, ids: selected.slice(0, 200) },
      });
      setSelected([]);
      setPendingBulk(null);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update products.");
    } finally {
      setBusy(false);
    }
  }

  /** Export the current filter (CSV-safe, no descriptions). */
  async function exportCsv() {
    try {
      const rows: AdminProduct[] = [];
      let currentPage = 1;
      let pages = 1;
      do {
        const query = new URLSearchParams();
        query.set("page", String(currentPage));
        query.set("limit", "100");
        if (search) query.set("search", search);
        if (category) query.set("category", category);
        if (shape) query.set("shape", shape);
        if (style) query.set("style", style);
        if (metal) query.set("metal", metal);
        if (stone) query.set("stone", stone);
        if (status === "active" || status === "inactive" || status === "demo") query.set("status", status);
        const res = await adminRequest<AdminProductListResponse>(`/api/admin/products?${query.toString()}`);
        rows.push(...res.items);
        pages = Math.min(res.totalPages, 20);
        currentPage += 1;
      } while (currentPage <= pages);

      const header = ["Product", "Slug", "Category", "Status", "Shape", "Style", "Metal", "Stone", "Price USD", "Created"];
      const lines = [header.map(csvCell).join(",")];
      for (const product of rows) {
        lines.push(
          [
            product.name,
            product.slug,
            categoryRules(product.category?.slug).name,
            product.isActive ? "Active" : "Inactive",
            product.shape ?? "",
            product.style,
            product.metal,
            product.stone,
            (fromPriceCents(product) / 100).toFixed(2),
            formatDate(product.createdAt),
          ]
            .map(csvCell)
            .join(",")
        );
      }
      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `products-${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to export products.");
    }
  }

  const tabs = [
    { key: "", label: "All" },
    { key: "active", label: "Active" },
    { key: "inactive", label: "Inactive" },
    { key: "demo", label: "Demo" },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl text-midnight md:text-4xl">Products</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void exportCsv()} className="admin-btn-secondary">
            Export
          </button>
          <Link to="/admin/products/new" className="admin-btn-primary">
            + Add product
          </Link>
        </div>
      </div>

      {/* Summary strip */}
      <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Active", summary.active],
          ["Inactive", summary.inactive],
          ["Low stock variants", summary.lowStock],
          ["Out of stock variants", summary.outOfStock],
          ["Inventory value", formatPriceCents(summary.inventoryValue)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[14px] border border-line bg-paper px-4 py-3">
            <dt className="text-xs text-blue">{label}</dt>
            <dd className="mt-1 font-display text-xl text-midnight tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Tabs */}
      <div className="mt-6 flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Product status">
        {tabs.map((tab) => {
          const active = status === tab.key;
          return (
            <button
              key={tab.key || "all"}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setParam("status", tab.key)}
              className={`min-h-[44px] shrink-0 border-b-2 px-4 text-sm transition-colors ${
                active ? "border-blue font-medium text-midnight" : "border-transparent text-stone hover:text-midnight"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search + filters */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setParam("q", searchInput.trim());
        }}
        className="mt-4 flex flex-wrap items-center gap-2"
        role="search"
      >
        <input
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search and filter"
          aria-label="Search products"
          className="input-base max-w-xs"
        />
        <select aria-label="Filter by category" value={category} onChange={(event) => setParam("category", event.target.value)} className="input-base max-w-[150px]">
          <option value="">Category</option>
          {CATEGORY_SLUGS.map((slug) => (
            <option key={slug} value={slug}>{CATEGORY_RULES[slug].name}</option>
          ))}
        </select>
        <select aria-label="Filter by shape" value={shape} onChange={(event) => setParam("shape", event.target.value)} className="input-base max-w-[150px]">
          <option value="">Shape</option>
          {SHAPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <select aria-label="Filter by style" value={style} onChange={(event) => setParam("style", event.target.value)} className="input-base max-w-[150px]">
          <option value="">Style</option>
          {STYLE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <select aria-label="Filter by metal" value={metal} onChange={(event) => setParam("metal", event.target.value)} className="input-base max-w-[150px]">
          <option value="">Metal</option>
          {METAL_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <select aria-label="Filter by stone" value={stone} onChange={(event) => setParam("stone", event.target.value)} className="input-base max-w-[150px]">
          <option value="">Stone</option>
          {STONE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <button type="submit" className="admin-btn-secondary">Search</button>
        <div className="relative ml-auto">
          <button type="button" onClick={() => setColumnsOpen((open) => !open)} aria-expanded={columnsOpen} className="admin-btn-secondary">
            Columns
          </button>
          {columnsOpen ? (
            <div className="absolute right-0 z-20 mt-1 w-48 border border-line bg-paper p-2 shadow-float">
              {COLUMNS.map((column) => (
                <label key={column.key} className="flex min-h-[40px] cursor-pointer items-center gap-2 px-1 text-sm text-midnight">
                  <input
                    type="checkbox"
                    checked={columns.includes(column.key)}
                    onChange={() =>
                      setColumns((current) =>
                        current.includes(column.key)
                          ? current.filter((key) => key !== column.key)
                          : [...current, column.key]
                      )
                    }
                  />
                  {column.label}
                </label>
              ))}
            </div>
          ) : null}
        </div>
      </form>

      {actionError ? <p className="mt-4 text-sm text-[rgb(var(--color-admin-danger-fg))]" role="alert">{actionError}</p> : null}
      {error ? (
        <div className="mt-4 rounded-[14px] border border-line bg-paper p-6">
          <p className="text-sm text-midnight">{error}</p>
          <button type="button" onClick={() => void load()} className="admin-btn-secondary mt-3">Try again</button>
        </div>
      ) : null}

      <p className="mt-4 text-sm text-stone" aria-live="polite">
        {loading ? "Loading products…" : `Showing ${pageStart}\u2013${pageEnd} of ${total} products`}
      </p>

      {/* Bulk bar */}
      {selected.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[14px] border border-line bg-paper px-4 py-2">
          <span className="text-sm text-midnight">{selected.length} selected</span>
          <button type="button" onClick={() => setPendingBulk("activate")} className="admin-btn-secondary">Activate</button>
          <button type="button" onClick={() => setPendingBulk("deactivate")} className="admin-btn-danger">Deactivate</button>
          <button type="button" onClick={() => setSelected([])} className="text-sm text-stone underline underline-offset-4">Clear</button>
        </div>
      ) : null}

      {/* Table */}
      <ul className="mt-4 space-y-3 md:hidden">
        {items.map((product) => {
          const { hasLow } = inventoryOf(product);
          const thumb = product.images.find((image) => !isPlaceholderRingImage(image.url)) ?? null;
          return (
            <li key={product.id} className="rounded-[14px] border border-line bg-paper p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line bg-mist">
                  {thumb ? (
                    <ResponsiveImage src={thumb.url} alt="" width={56} height={56} sizes="56px" className="h-full w-full object-cover" />
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-midnight">{product.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className={`admin-badge ${product.isActive ? "admin-badge-paid" : "admin-badge-neutral"}`}>
                      {product.isActive ? "Active" : "Inactive"}
                    </span>
                    <span className="text-xs text-stone">{categoryRules(product.category?.slug).name}</span>
                    <span className={`text-xs ${hasLow ? "text-[rgb(var(--color-admin-danger-fg))]" : "text-stone"}`}>
                      {stockSummary(product)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm tabular-nums text-midnight">from {formatPriceCents(fromPriceCents(product))}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-2">
                <Link
                  to={`/admin/products/${product.id}/edit`}
                  className="inline-flex min-h-[44px] items-center text-sm text-blue underline underline-offset-4 hover:text-midnight"
                >
                  Edit
                </Link>
                <a
                  href={productPath(product)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center text-sm text-stone hover:text-midnight"
                >
                  View
                </a>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="relative mt-4 hidden overflow-x-auto rounded-[14px] border border-line bg-paper md:block">
        <table className="w-full min-w-[1020px] text-left text-sm">
          <caption className="sr-only">Admin product list</caption>
          <thead className="bg-mist text-xs text-stone">
            <tr>
              <th scope="col" className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all products on this page"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? [] : items.map((item) => item.id))}
                />
              </th>
              <th scope="col" className="px-3 py-3 font-semibold">Product</th>
              <th scope="col" className="px-3 py-3 font-semibold">Category</th>
              {columns.includes("status") ? <th scope="col" className="px-3 py-3 font-semibold">Status</th> : null}
              {columns.includes("inventory") ? <th scope="col" className="px-3 py-3 font-semibold">Inventory</th> : null}
              {columns.includes("shape") ? <th scope="col" className="px-3 py-3 font-semibold">Shape</th> : null}
              {columns.includes("style") ? <th scope="col" className="px-3 py-3 font-semibold">Style</th> : null}
              {columns.includes("metal") ? <th scope="col" className="px-3 py-3 font-semibold">Metal</th> : null}
              {columns.includes("price") ? <th scope="col" className="px-3 py-3 font-semibold">Price</th> : null}
              {columns.includes("created") ? <th scope="col" className="px-3 py-3 font-semibold">Created</th> : null}
              {columns.includes("updated") ? <th scope="col" className="px-3 py-3 font-semibold">Updated</th> : null}
              <th scope="col" className="px-3 py-3 font-semibold"><span className="sr-only">View</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((product) => {
              const hasLow = product.variants.some((variant) => variant.stock <= 1);
              const thumb = product.images.find((image) => !isPlaceholderRingImage(image.url)) ?? null;
              return (
                <tr key={product.id} className={`transition-colors hover:bg-champagne/20 ${selected.includes(product.id) ? "bg-aqua/20" : ""}`}>
                  <td className="px-3 py-3">
                    <input type="checkbox" aria-label={`Select ${product.name}`} checked={selected.includes(product.id)} onChange={() => toggleSelected(product.id)} />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line bg-mist">
                        {thumb ? (
                          <ResponsiveImage src={thumb.url} alt="" width={40} height={40} sizes="40px" className="h-full w-full object-cover" />
                        ) : null}
                      </span>
                      <span className="min-w-0">
                        <Link to={`/admin/products/${product.id}/edit`} className="block truncate font-medium text-midnight hover:text-blue">{product.name}</Link>
                        <span className="block truncate text-xs text-stone">{product.slug}</span>
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-stone">{categoryRules(product.category?.slug).name}</td>
                  {columns.includes("status") ? (
                    <td className="px-3 py-3">
                      <span className={`admin-badge ${product.isActive ? "admin-badge-paid" : "admin-badge-neutral"}`}>
                        {product.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                  ) : null}
                  {columns.includes("inventory") ? (
                    <td className={`px-3 py-3 text-xs ${hasLow ? "text-[rgb(var(--color-admin-danger-fg))]" : "text-stone"}`}>
                      {stockSummary(product)}
                    </td>
                  ) : null}
                  {columns.includes("shape") ? <td className="px-3 py-3 text-xs text-stone">{product.shape ? labelForShape(product.shape) : "\u2014"}</td> : null}
                  {columns.includes("style") ? <td className="px-3 py-3 text-xs text-stone">{labelForStyle(product.style)}</td> : null}
                  {columns.includes("metal") ? <td className="px-3 py-3 text-xs text-stone">{labelForMetal(product.metal)}</td> : null}
                  {columns.includes("price") ? <td className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-midnight">from {formatPriceCents(fromPriceCents(product))}</td> : null}
                  {columns.includes("created") ? <td className="whitespace-nowrap px-3 py-3 text-xs text-stone">{formatDate(product.createdAt)}</td> : null}
                  {columns.includes("updated") ? <td className="px-3 py-3 text-xs text-stone">&mdash;</td> : null}
                  <td className="px-3 py-3">
                    <a href={productPath(product)} target="_blank" rel="noopener noreferrer" aria-label={`View ${product.name} on the storefront`} className="inline-flex h-11 w-11 items-center justify-center text-blue hover:text-midnight">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
                    </a>
                  </td>
                </tr>
              );
            })}
            {!loading && !error && items.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 4} className="px-4 py-12 text-center text-sm text-stone">No products match this filter.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <nav className="mt-6 flex items-center justify-center gap-3" aria-label="Pagination">
          <button type="button" onClick={() => setParam("page", String(Math.max(1, page - 1)))} disabled={page <= 1} className="admin-btn-secondary">Previous</button>
          <p className="text-sm text-stone">Page {page} of {totalPages}</p>
          <button type="button" onClick={() => setParam("page", String(Math.min(totalPages, page + 1)))} disabled={page >= totalPages} className="admin-btn-secondary">Next</button>
        </nav>
      ) : null}

      {/* Bulk confirm */}
      {pendingBulk ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-midnight/50 px-4" role="dialog" aria-modal="true" aria-labelledby="bulk-title">
          <div className="w-full max-w-sm rounded-[14px] border border-line bg-paper p-6">
            <h2 id="bulk-title" className="font-display text-2xl text-midnight">
              {pendingBulk === "activate" ? "Activate" : "Deactivate"} {selected.length} {selected.length === 1 ? "product" : "products"}?
            </h2>
            <p className="mt-2 text-sm leading-6 text-stone">
              {pendingBulk === "activate" ? "They will appear in the shop again." : "They will no longer appear in the shop."}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPendingBulk(null)} className="admin-btn-secondary">Cancel</button>
              <button type="button" disabled={busy} onClick={() => void runBulk(pendingBulk)} className={pendingBulk === "deactivate" ? "admin-btn-danger" : "admin-btn-primary"}>
                {busy ? "Saving…" : pendingBulk === "activate" ? "Activate" : "Deactivate"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}


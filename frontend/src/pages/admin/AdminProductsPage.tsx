import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminRequest, type AdminProduct, type AdminProductListResponse } from "../../lib/adminApi";
import { formatPriceCents } from "../../lib/format";

export function AdminProductsPage() {
  useDocumentTitle("Products | Jerlia Admin", { noindex: true });
  const { csrfToken } = useAdminAuth();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminProductListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams();
      q.set("page", String(page));
      q.set("limit", "20");
      if (search) q.set("search", search);
      const res = await adminRequest<AdminProductListResponse>(`/api/admin/products?${q.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load products.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    void load();
  }, [load]);

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  async function deactivate(product: AdminProduct) {
    if (!csrfToken) return;
    if (!window.confirm(`Deactivate "${product.name}"? It will no longer appear in the shop.`)) return;
    setBusyId(product.id);
    setActionError(null);
    try {
      await adminRequest(`/api/admin/products/${product.id}/deactivate`, { method: "POST", csrfToken });
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to deactivate product.");
    } finally {
      setBusyId(null);
    }
  }

  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const items = data?.items ?? [];

  return (
    <div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs tracking-wideish uppercase text-ink-500">Catalog</p>
          <h1 className="mt-2 font-serif text-4xl text-ink-900">Products</h1>
        </div>
        <Link
          to="/admin/products/new"
          className="inline-flex items-center justify-center px-5 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700"
        >
          New product
        </Link>
      </div>

      <form onSubmit={onSearchSubmit} className="mt-8 flex flex-col gap-3 sm:flex-row max-w-xl" role="search">
        <label htmlFor="admin-product-search" className="sr-only">
          Search products
        </label>
        <input
          id="admin-product-search"
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by name, slug or SKU..."
          className="w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-500"
        />
        <button
          type="submit"
          className="px-5 py-3 text-sm border border-ink-900 text-ink-900 hover:bg-ivory-100 whitespace-nowrap"
        >
          Search
        </button>
      </form>

      {actionError && (
        <p className="mt-5 text-sm text-red-800" role="alert">
          {actionError}
        </p>
      )}

      {loading && <p className="mt-8 text-sm text-ink-700">Loading products...</p>}

      {!loading && error && (
        <div className="mt-8 border border-line bg-ivory-100 p-6 max-w-2xl">
          <p className="text-sm text-ink-900">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 text-sm text-emerald-800 underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <p className="mt-6 text-sm text-ink-700" aria-live="polite">
            {total} {total === 1 ? "product" : "products"}
          </p>

          {items.length === 0 ? (
            <div className="mt-6 border border-line bg-ivory-100 px-6 py-10 text-center">
              <p className="font-serif text-2xl text-ink-900">No products found</p>
              <p className="mt-2 text-sm text-ink-700">Try a different search or create a new product.</p>
            </div>
          ) : (
            <>
              <ul className="mt-4 space-y-4 lg:hidden">
                {items.map((product) => (
                  <li key={product.id} className="border border-line bg-ivory-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/products/${product.id}/edit`}
                          className="font-medium text-ink-900 hover:text-emerald-800 break-words"
                        >
                          {product.name}
                        </Link>
                        <p className="mt-1 text-xs text-ink-500 break-all">{product.slug}</p>
                      </div>
                      <span
                        className={`inline-block shrink-0 px-2 py-1 text-xs ${
                          product.isActive ? "bg-emerald-50 text-emerald-800" : "bg-ivory-200 text-ink-500"
                        }`}
                      >
                        {product.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-ink-900">{formatPriceCents(product.basePrice)}</p>
                    <ul className="mt-2 space-y-1 text-xs text-ink-700">
                      {product.variants.map((v) => (
                        <li key={v.id} className="break-words">
                          Size {v.ringSize}: stock {v.stock} · {v.sku} ·{" "}
                          {v.priceAdjustment === null
                            ? "no adjustment"
                            : `${v.priceAdjustment > 0 ? "+" : ""}${formatPriceCents(v.priceAdjustment)}`}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-3">
                      <Link
                        to={`/admin/products/${product.id}/edit`}
                        className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
                      >
                        Edit
                      </Link>
                      {product.isActive && (
                        <button
                          type="button"
                          disabled={busyId === product.id}
                          onClick={() => void deactivate(product)}
                          className="text-sm text-red-800 underline underline-offset-4 hover:text-red-700 disabled:opacity-50"
                        >
                          {busyId === product.id ? "Deactivating..." : "Deactivate"}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-4 hidden overflow-x-auto border border-line lg:block">
                <table className="w-full text-sm border-collapse min-w-[820px]">
                  <caption className="sr-only">Admin product list</caption>
                  <thead>
                    <tr className="border-b border-line bg-ivory-100 text-left">
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Product</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Status</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Base price</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Sizes, stock &amp; SKU</th>
                      <th scope="col" className="px-4 py-3 font-medium text-ink-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {items.map((product) => (
                      <tr key={product.id} className="align-top">
                        <td className="px-4 py-4">
                          <Link
                            to={`/admin/products/${product.id}/edit`}
                            className="text-ink-900 hover:text-emerald-800 font-medium"
                          >
                            {product.name}
                          </Link>
                          <p className="mt-1 text-xs text-ink-500">{product.slug}</p>
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-block px-2 py-1 text-xs ${
                              product.isActive ? "bg-emerald-50 text-emerald-800" : "bg-ivory-200 text-ink-500"
                            }`}
                          >
                            {product.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-ink-900 whitespace-nowrap">{formatPriceCents(product.basePrice)}</td>
                        <td className="px-4 py-4">
                          <ul className="space-y-1 text-xs text-ink-700">
                            {product.variants.map((v) => (
                              <li key={v.id}>
                                Size {v.ringSize}: stock {v.stock} · {v.sku} ·{" "}
                                {v.priceAdjustment === null
                                  ? "no adjustment"
                                  : `${v.priceAdjustment > 0 ? "+" : ""}${formatPriceCents(v.priceAdjustment)}`}
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col items-start gap-2">
                            <Link
                              to={`/admin/products/${product.id}/edit`}
                              className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
                            >
                              Edit
                            </Link>
                            {product.isActive && (
                              <button
                                type="button"
                                disabled={busyId === product.id}
                                onClick={() => void deactivate(product)}
                                className="text-sm text-red-800 underline underline-offset-4 hover:text-red-700 disabled:opacity-50"
                              >
                                {busyId === product.id ? "Deactivating..." : "Deactivate"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {totalPages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-4 py-2 text-sm border border-line text-ink-900 hover:bg-ivory-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <p className="text-sm text-ink-700 px-2">
                Page <span className="text-ink-900">{page}</span> of <span className="text-ink-900">{totalPages}</span>
              </p>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-4 py-2 text-sm border border-line text-ink-900 hover:bg-ivory-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { adminListPolicies, type AdminPolicyPage } from "../../lib/adminApi";

const SLUG_LABELS: Record<string, string> = {
  shipping: "Shipping",
  returns: "Returns",
  contact: "Contact",
  terms: "Terms and Conditions",
  privacy: "Privacy Policy",
};

function formatUpdated(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function AdminPoliciesPage() {
  useDocumentTitle("Policy pages | Jerlia Admin", { noindex: true });

  const [pages, setPages] = useState<AdminPolicyPage[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPages(await adminListPolicies());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load policy pages.");
      setPages(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="max-w-4xl">
      <p className="text-xs tracking-wideish uppercase text-ink-500">Store</p>
      <h1 className="mt-2 font-serif text-4xl text-ink-900">Policy pages</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-ink-700">
        Edit the pages linked in the storefront footer and at checkout. The seeded content is a
        draft outline only, not finished legal wording — review every page with a lawyer before
        relying on it.
      </p>

      {loading && <p className="mt-8 text-sm text-ink-700">Loading policy pages...</p>}

      {!loading && error && (
        <div className="mt-8 border border-line bg-ivory-100 p-6">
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

      {!loading && !error && pages && (
        <ul className="mt-8 divide-y divide-line border border-line bg-ivory-100">
          {pages.map((page) => {
            const isDraft = page.content.includes("[DRAFT - REVIEW WITH LAWYER]");
            return (
              <li key={page.slug} className="p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-serif text-2xl text-ink-900">
                      {page.title}
                      <span className="ml-2 font-sans text-xs text-ink-500">
                        {SLUG_LABELS[page.slug] ?? page.slug} · /{page.slug}
                      </span>
                    </h2>
                    {page.description && (
                      <p className="mt-1 text-sm text-ink-700">{page.description}</p>
                    )}
                    <p className="mt-2 text-xs text-ink-500">
                      Updated {formatUpdated(page.updatedAt)}
                      {isDraft ? " · Draft outline awaiting legal review" : ""}
                    </p>
                  </div>
                  <Link
                    to={`/admin/policies/${page.slug}`}
                    className="inline-flex items-center justify-center px-4 py-2 text-sm tracking-wide border border-ink-900 text-ink-900 hover:bg-ivory-50"
                  >
                    Edit
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

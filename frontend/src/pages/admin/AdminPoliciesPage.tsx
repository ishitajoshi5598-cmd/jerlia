import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { adminListPolicies, type AdminPolicyPage } from "../../lib/adminApi";
import { OwnPagesList } from "./OwnPagesList";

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
      <p className="text-[13px] text-stone">Store</p>
      <h1 className="mt-2 font-serif text-4xl text-midnight">Policy pages</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-midnight">
        Edit the pages linked in the storefront footer and at checkout. Fill in every [ADD: ...] with your own
        details, and have a lawyer review each page before launch.
      </p>

      {loading && <p className="mt-8 text-sm text-midnight">Loading policy pages…</p>}

      {!loading && error && (
        <div className="mt-8 border border-line bg-paper p-6">
          <p className="text-sm text-midnight">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 text-sm text-midnight underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && pages && (
        <ul className="mt-8 divide-y divide-line border border-line bg-paper">
          {pages.map((page) => {
            const isDraft = page.content.includes("[DRAFT - REVIEW WITH LAWYER]");
            return (
              <li key={page.slug} className="p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-serif text-2xl text-midnight">
                      {page.title}
                      <span className="ml-2 font-sans text-xs text-stone">
                        {SLUG_LABELS[page.slug] ?? page.slug} (/{page.slug})
                      </span>
                    </h2>
                    {page.description && (
                      <p className="mt-1 text-sm text-midnight">{page.description}</p>
                    )}
                    <p className="mt-2 text-xs text-stone">
                      Updated {formatUpdated(page.updatedAt)}
                      {isDraft ? ". Draft outline, waiting for a lawyer to review it" : ""}
                    </p>
                  </div>
                  <Link
                    to={`/admin/policies/${page.slug}`}
                    className="inline-flex items-center justify-center px-4 py-2 text-sm border border-midnight text-midnight hover:bg-white"
                  >
                    Edit
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="own-pages-heading" className="mt-14">
        <h2 id="own-pages-heading" className="font-serif text-3xl text-midnight">
          Your own pages
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-midnight">
          Need another page, such as a warranty or a repair policy? Add it here. It stays hidden
          until you publish it.
        </p>
        <OwnPagesList />
      </section>
    </div>
  );
}

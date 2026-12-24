import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { adminListPages, type AdminCustomPage } from "../../lib/adminApi";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

export function AdminPagesPage() {
  useDocumentTitle("Pages | Jerlia Admin", { noindex: true });
  const [pages, setPages] = useState<AdminCustomPage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setPages(await adminListPages());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load your pages.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-serif text-4xl text-midnight">Pages</h1>
        <Link to="/admin/settings/pages/new" className="admin-btn-primary">
          Add page
        </Link>
      </div>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-midnight">
        Add your own pages to the shop. A page stays hidden until you publish it.
      </p>

      {error ? (
        <div role="alert" className="mt-8 border border-line bg-paper p-6 text-sm text-midnight">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : pages === null ? (
        <p className="mt-8 text-sm text-midnight">Loading pages…</p>
      ) : pages.length === 0 ? (
        <p className="mt-8 border border-line bg-paper p-6 text-sm text-midnight">
          You have not added any pages yet.
        </p>
      ) : (
        <ul className="mt-8 divide-y divide-line border border-line bg-paper">
          {pages.map((page) => (
            <li key={page.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <h2 className="break-words font-serif text-2xl text-midnight">{page.title}</h2>
                <p className="mt-1 break-all text-sm text-stone">/pages/{page.slug}</p>
                <p className="mt-1 text-sm text-midnight">
                  {page.isPublished
                    ? page.showInFooter
                      ? "Published, linked in the footer"
                      : "Published, not in the footer"
                    : "Hidden"}
                </p>
              </div>
              <div className="flex gap-2">
                {page.isPublished ? (
                  <a
                    href={`/pages/${page.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`View ${page.title}`}
                    className="admin-btn-secondary"
                  >
                    View
                  </a>
                ) : null}
                <Link
                  to={`/admin/settings/pages/${page.id}`}
                  aria-label={`Edit ${page.title}`}
                  className="admin-btn-secondary"
                >
                  Edit
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

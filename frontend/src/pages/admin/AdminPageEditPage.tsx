import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { PageText } from "../../components/PageText";
import { useAdminAuth } from "../../lib/adminAuth";
import {
  adminDeletePage,
  adminGetPage,
  adminSavePage,
  type AdminCustomPageInput,
} from "../../lib/adminApi";
import { useUnsavedChanges } from "../../lib/adminLeave";
import { forgetFooterPages } from "../../lib/customPageApi";
import { slugFromTitle } from "../../lib/pageSlug";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { Field } from "./AdminFormFields";

const EMPTY = {
  title: "",
  slug: "",
  description: "",
  content: "",
  isPublished: false,
  showInFooter: true,
};

export function AdminPageEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const cameFromPolicies = useLocation().state?.from === "/admin/policies";
  const listPath = cameFromPolicies ? "/admin/policies" : "/admin/settings/pages";
  const { csrfToken } = useAdminAuth();
  const [form, setForm] = useState(EMPTY);
  const [savedTitle, setSavedTitle] = useState<string | null>(null);
  // A new page's address follows its title until the owner edits it.
  const [slugEdited, setSlugEdited] = useState(Boolean(id));
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const clearLeaveGuard = useUnsavedChanges(form, !loading);

  useDocumentTitle(`${id ? "Edit page" : "Add page"} | Jerlia Admin`, { noindex: true });

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    adminGetPage(id)
      .then((page) => {
        if (cancelled) return;
        setForm({
          title: page.title,
          slug: page.slug,
          description: page.description ?? "",
          content: page.content,
          isPublished: page.isPublished,
          showInFooter: page.showInFooter,
        });
        setSavedTitle(page.title);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "Unable to load this page.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const change = (next: Partial<typeof EMPTY>) => setForm((current) => ({ ...current, ...next }));

  async function run(action: (csrf: string) => Promise<unknown>) {
    if (busy) return;
    if (!csrfToken) {
      setError("Your session is not ready. Reload the page and try again.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await action(csrfToken);
      forgetFooterPages();
      clearLeaveGuard();
      navigate(listPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save this page.");
      setBusy(false);
    }
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const input: AdminCustomPageInput = {
      ...form,
      title: form.title.trim(),
      slug: form.slug.trim(),
      description: form.description.trim() || null,
      content: form.content.trim(),
    };
    if (!input.title) return setError("Write a title.");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug)) {
      return setError("The web address can only use small letters, numbers and single hyphens.");
    }
    if (!input.content) return setError("Write the page text.");
    void run((csrf) => adminSavePage(id ?? null, input, csrf));
  }

  if (loading) return <p className="text-sm text-midnight">Loading page…</p>;
  if (loadError) {
    return (
      <div className="max-w-2xl border border-line bg-paper p-6 text-sm text-midnight">
        <p role="alert">{loadError}</p>
        <Link to={listPath} className="mt-3 inline-block underline underline-offset-4">
          Back to pages
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl">
      <h1 className="break-words font-serif text-4xl text-midnight">
        {savedTitle ? `Edit ${savedTitle}` : "Add page"}
      </h1>
      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-8 space-y-6 border border-line bg-paper p-5 sm:p-6"
      >
        <Field
          id="page-title"
          label="Title"
          value={form.title}
          maxLength={120}
          onChange={(title) =>
            change(slugEdited ? { title } : { title, slug: slugFromTitle(title) })
          }
        />
        <Field
          id="page-slug"
          label="Web address"
          value={form.slug}
          maxLength={80}
          helperText={`Customers open it at /pages/${form.slug || "your-page"}`}
          onChange={(slug) => {
            setSlugEdited(true);
            change({ slug });
          }}
        />
        <Field
          id="page-description"
          label="Short description (optional)"
          value={form.description}
          maxLength={300}
          onChange={(description) => change({ description })}
        />
        <Field
          id="page-content"
          label="Page text"
          multiline
          rows={14}
          maxLength={50000}
          value={form.content}
          helperText="Leave a blank line between paragraphs. Start a line with ## for a heading, a hyphen for a list, or 1. for numbered steps."
          onChange={(content) => change({ content })}
        />
        {form.content.trim() ? (
          <details className="border border-line bg-white p-4">
            <summary className="cursor-pointer text-sm text-midnight">Preview the text</summary>
            <div className="mt-4 space-y-5 break-words text-base leading-7 text-stone">
              <PageText content={form.content} />
            </div>
          </details>
        ) : null}
        <div>
          <label className="flex min-h-[44px] items-center gap-3 text-sm text-midnight">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(event) => change({ isPublished: event.target.checked })}
            />
            Published, so customers can open it
          </label>
          <label className="flex min-h-[44px] items-center gap-3 text-sm text-midnight">
            <input
              type="checkbox"
              checked={form.showInFooter}
              onChange={(event) => change({ showInFooter: event.target.checked })}
            />
            Link it in the footer when published
          </label>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className="admin-btn-primary disabled:opacity-50">
          {busy ? "Saving…" : "Save page"}
        </button>
      </form>

      {id ? (
        <div className="mt-6 border border-line bg-paper p-5 sm:p-6">
          {confirmDelete ? (
            <>
              <p className="text-sm text-midnight">
                Delete this page for good? It cannot be brought back.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run((csrf) => adminDeletePage(id, csrf))}
                  className="admin-btn-danger"
                >
                  Yes, delete it
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="admin-btn-secondary"
                >
                  Keep it
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="admin-btn-danger"
            >
              Delete page
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import { useUnsavedChanges } from "../../lib/adminLeave";
import { adminGetPolicy, adminUpdatePolicy, type AdminPolicyPage } from "../../lib/adminApi";

const DRAFT_MARKER = "[DRAFT - REVIEW WITH LAWYER]";

const labelClass = "block text-sm text-midnight";
const inputClass = "mt-2 w-full border border-line bg-white px-4 py-3 text-sm text-midnight";

export function AdminPolicyEditPage() {
  const { slug } = useParams<{ slug: string }>();
  const { csrfToken } = useAdminAuth();
  const [page, setPage] = useState<AdminPolicyPage | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const clearLeaveGuard = useUnsavedChanges({ title, description, content }, !loading);

  useDocumentTitle(
    page ? `Edit ${page.title} | Jerlia Admin` : "Edit policy page | Jerlia Admin",
    { noindex: true }
  );

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setLoadError(null);
    try {
      const loaded = await adminGetPolicy(slug);
      setPage(loaded);
      setTitle(loaded.title);
      setDescription(loaded.description ?? "");
      setContent(loaded.content);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load this policy page.");
      setPage(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!slug || !csrfToken || saving) return;
    setSaveError(null);
    setSavedMessage(null);

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    if (!trimmedTitle) {
      setSaveError("Title is required.");
      return;
    }
    if (!trimmedContent) {
      setSaveError("Content is required.");
      return;
    }

    setSaving(true);
    try {
      const updated = await adminUpdatePolicy(
        slug,
        {
          title: trimmedTitle,
          description: description.trim() ? description.trim() : null,
          content: trimmedContent,
        },
        csrfToken
      );
      setPage(updated);
      setTitle(updated.title);
      setDescription(updated.description ?? "");
      setContent(updated.content);
      setSavedMessage("Policy page saved. The storefront now shows this content.");
      clearLeaveGuard();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to save this policy page.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-midnight">Loading policy page…</p>;
  }

  if (loadError || !page) {
    return (
      <div className="max-w-2xl border border-line bg-paper p-6">
        <p className="text-sm text-midnight">{loadError || "Policy page not found."}</p>
        <div className="mt-3 flex gap-4">
          <button
            type="button"
            onClick={() => void load()}
            className="text-sm text-midnight underline underline-offset-4"
          >
            Try again
          </button>
          <Link to="/admin/policies" className="text-sm text-midnight underline underline-offset-4">
            Back to policy pages
          </Link>
        </div>
      </div>
    );
  }

  const isDraft = content.includes(DRAFT_MARKER);

  return (
    <div className="max-w-4xl">
      <Link
        to="/admin/policies"
        className="text-sm text-midnight underline underline-offset-4 hover:text-midnight"
      >
        Back to policy pages
      </Link>
      <p className="mt-4 text-[13px] text-stone">Policy page at /{page.slug}</p>
      <h1 className="mt-2 font-serif text-4xl text-midnight">Edit {page.title}</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-midnight">
        Replace every [ADD: ...] with your own details. When a lawyer has approved the text, delete the
        draft marker line at the top.
      </p>

      {isDraft && (
        <p className="mt-5 max-w-2xl border border-champagne bg-champagne/25 px-4 py-3 text-sm text-midnight" role="note">
          This page still contains the draft marker {DRAFT_MARKER} and is shown to customers with a
          draft notice until you replace it.
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6 border border-line bg-paper p-6">
        <div>
          <label htmlFor="policy-title" className={labelClass}>
            Title
          </label>
          <input
            id="policy-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="policy-description" className={labelClass}>
            Short description <span className="text-stone">(optional)</span>
          </label>
          <input
            id="policy-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="policy-content" className={labelClass}>
            Content
          </label>
          <textarea
            id="policy-content"
            rows={20}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className={`${inputClass} font-sans leading-7`}
          />
          <p className="mt-2 text-xs text-stone">
            Separate paragraphs with a blank line. Start a line with &ldquo;## &rdquo; for a heading,
            &ldquo;- &rdquo; for a bulleted list or &ldquo;1. &rdquo; for numbered steps. Keep{" "}
            {DRAFT_MARKER} as the first line while the page is still a draft.
          </p>
        </div>

        {saveError && (
          <p className="text-sm text-danger" role="alert">
            {saveError}
          </p>
        )}
        {savedMessage && (
          <p className="text-sm text-midnight" role="status">
            {savedMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={saving || !csrfToken}
            className="inline-flex items-center justify-center px-6 py-3 text-sm bg-midnight text-white hover:bg-midnight disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Saving…" : "Save policy page"}
          </button>
          {page && (
            <span className="text-xs text-stone">
              Last saved{" "}
              {new Date(page.updatedAt).toLocaleString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}

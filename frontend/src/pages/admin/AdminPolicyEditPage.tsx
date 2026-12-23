import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import { useUnsavedChanges } from "../../lib/adminLeave";
import { adminGetPolicy, adminUpdatePolicy, type AdminPolicyPage } from "../../lib/adminApi";

const DRAFT_MARKER = "[DRAFT - REVIEW WITH LAWYER]";

const labelClass = "block text-sm text-ink-900";
const inputClass = "mt-2 w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900";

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
    return <p className="text-sm text-ink-700">Loading policy page...</p>;
  }

  if (loadError || !page) {
    return (
      <div className="max-w-2xl border border-line bg-ivory-100 p-6">
        <p className="text-sm text-ink-900">{loadError || "Policy page not found."}</p>
        <div className="mt-3 flex gap-4">
          <button
            type="button"
            onClick={() => void load()}
            className="text-sm text-emerald-800 underline underline-offset-4"
          >
            Try again
          </button>
          <Link to="/admin/policies" className="text-sm text-emerald-800 underline underline-offset-4">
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
        className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
      >
        Back to policy pages
      </Link>
      <p className="mt-4 text-xs tracking-wideish uppercase text-ink-500">Policy page · /{page.slug}</p>
      <h1 className="mt-2 font-serif text-4xl text-ink-900">Edit {page.title}</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-ink-700">
        The text below is an editable draft outline, not finished legal wording. Check with a lawyer
        before relying on it.
      </p>

      {isDraft && (
        <p className="mt-5 max-w-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="note">
          This page still contains the draft marker {DRAFT_MARKER} and is shown to customers with a
          draft notice until you replace it.
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6 border border-line bg-ivory-100 p-6">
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
            Short description <span className="text-ink-500">(optional)</span>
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
          <p className="mt-2 text-xs text-ink-500">
            Separate paragraphs with a blank line. Lines starting with &ldquo;- &rdquo; become a
            bulleted list. Start the content with [{DRAFT_MARKER}] while it is still a draft.
          </p>
        </div>

        {saveError && (
          <p className="text-sm text-red-800" role="alert">
            {saveError}
          </p>
        )}
        {savedMessage && (
          <p className="text-sm text-emerald-800" role="status">
            {savedMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={saving || !csrfToken}
            className="inline-flex items-center justify-center px-6 py-3 text-sm tracking-wide bg-emerald-800 text-ivory-50 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Saving..." : "Save policy page"}
          </button>
          {page && (
            <span className="text-xs text-ink-500">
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

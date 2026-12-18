import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useAdminAuth } from "../../lib/adminAuth";
import {
  adminCreateReview,
  adminDeleteReview,
  adminDownloadNewsletterCsv,
  adminGetHome,
  adminListNewsletterSubscribers,
  adminListReviews,
  adminUpdateHome,
  adminUpdateReview,
  adminUploadImage,
  adminUploadVideo,
  type AdminHomeSettings,
  type AdminNewsletterSubscriber,
  type AdminReview,
} from "../../lib/adminApi";
import { centsToDollarInput } from "../../lib/format";
import type {
  BudgetTile,
  GalleryTileSetting,
  GiftGuideLink,
  HomeSettings,
  StyleTileSetting,
} from "../../lib/homeApi";

const labelClass = "block text-sm text-ink-900";
const inputClass =
  "mt-2 w-full min-w-0 border border-line bg-ivory-50 px-3 py-2 text-sm text-ink-900";
const sectionClass = "border-t border-line pt-8";
const sectionHeadingClass = "font-serif text-2xl font-medium text-ink-900";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const DOLLAR_DRAFT_PATTERN = /^\d+(?:\.\d{0,2})?$/;
const GIFT_GUIDE_URL_PATTERN = /^(?:\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;
const MAX_PRICE_CENTS = 10_000_000_000;

type BudgetDraft = { min: string; max: string };

function dollarsToCents(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || !DOLLAR_DRAFT_PATTERN.test(trimmed)) return null;
  const [whole, frac = ""] = trimmed.split(".");
  const cents = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  if (!Number.isInteger(cents) || cents < 0 || cents > MAX_PRICE_CENTS) return null;
  return cents;
}

function budgetDraftsFromTiles(tiles: BudgetTile[]): BudgetDraft[] {
  return tiles.map((tile) => ({
    min: tile.minPriceCents === null ? "" : centsToDollarInput(tile.minPriceCents),
    max: tile.maxPriceCents === null ? "" : centsToDollarInput(tile.maxPriceCents),
  }));
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

type FieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  multiline?: boolean;
  rows?: number;
  helperText?: string;
  placeholder?: string;
};

function Field({
  id,
  label,
  value,
  onChange,
  maxLength,
  multiline = false,
  rows = 4,
  helperText,
  placeholder,
}: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {multiline ? (
        <textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          className={inputClass}
        />
      ) : (
        <input
          id={id}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={maxLength}
          placeholder={placeholder}
          className={inputClass}
        />
      )}
      {helperText && <p className="mt-1.5 text-xs text-ink-500">{helperText}</p>}
    </div>
  );
}

type ImageUploadFieldProps = {
  id: string;
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  csrfToken: string | null;
  helperText?: string;
  emptyText?: string;
};

function ImageUploadField({
  id,
  label,
  value,
  onChange,
  csrfToken,
  helperText,
  emptyText,
}: ImageUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !csrfToken) return;
    setError(null);
    if (file.type && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await adminUploadImage(file, csrfToken);
      onChange(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload image.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {value ? (
        <div className="mt-2 flex flex-wrap items-start gap-3">
          <img
            src={value}
            alt=""
            className="h-24 w-32 border border-line bg-ivory-50 object-cover"
          />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex min-h-[44px] items-center border border-line bg-paper px-4 text-xs uppercase tracking-wideish text-ink-900 hover:border-ink-900"
          >
            Remove
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-500">
          {emptyText ?? "No image uploaded — the built-in placeholder will be used."}
        </p>
      )}
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => void handleFile(event)}
        disabled={uploading || !csrfToken}
        className="mt-3 block w-full text-sm text-ink-700 file:mr-4 file:min-h-[44px] file:border file:border-line file:bg-ivory-50 file:px-4 file:text-ink-900"
      />
      <p className="mt-1.5 text-xs text-ink-500">
        {helperText ?? "JPG, PNG or WebP only, up to 5 MB. File contents are verified on the server."}
      </p>
      {uploading && (
        <p className="mt-2 text-sm text-ink-700" role="status">
          Uploading...
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

type VideoUploadFieldProps = {
  id: string;
  label: string;
  value: string | null;
  onChange: (url: string | null) => void;
  csrfToken: string | null;
};

function VideoUploadField({ id, label, value, onChange, csrfToken }: VideoUploadFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !csrfToken) return;
    setError(null);
    if (!file.name.toLowerCase().endsWith(".mp4") && file.type !== "video/mp4") {
      setError("Choose an MP4 video.");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setError("Video must be 15 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await adminUploadVideo(file, csrfToken);
      onChange(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload video.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {value ? (
        <div className="mt-2 space-y-3">
          <video
            src={value}
            controls
            muted
            playsInline
            preload="metadata"
            className="w-full max-w-md border border-line bg-ink-900"
          />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex min-h-[44px] items-center border border-line bg-paper px-4 text-xs uppercase tracking-wideish text-ink-900 hover:border-ink-900"
          >
            Remove video
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-500">
          No video uploaded — the hero image is shown instead.
        </p>
      )}
      <input
        id={id}
        type="file"
        accept="video/mp4,.mp4"
        onChange={(event) => void handleFile(event)}
        disabled={uploading || !csrfToken}
        className="mt-3 block w-full text-sm text-ink-700 file:mr-4 file:min-h-[44px] file:border file:border-line file:bg-ivory-50 file:px-4 file:text-ink-900"
      />
      <p className="mt-1.5 text-xs text-ink-500">
        MP4 only, up to 15 MB. Plays muted on a loop without sound controls; a poster image is
        required and is used for visitors who prefer reduced motion.
      </p>
      {uploading && (
        <p className="mt-2 text-sm text-ink-700" role="status">
          Uploading...
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ReviewRow({
  review,
  csrfToken,
  onSaved,
  onDeleted,
}: {
  review: AdminReview;
  csrfToken: string | null;
  onSaved: (review: AdminReview) => void;
  onDeleted: (id: number) => void;
}) {
  const [name, setName] = useState(review.name);
  const [city, setCity] = useState(review.city ?? "");
  const [rating, setRating] = useState(String(review.rating));
  const [text, setText] = useState(review.text);
  const [approved, setApproved] = useState(review.approved);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    if (!csrfToken) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await adminUpdateReview(
        review.id,
        {
          name: name.trim(),
          city: city.trim() ? city.trim() : null,
          rating: Number(rating),
          text: text.trim(),
          approved,
        },
        csrfToken
      );
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save review.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!csrfToken) return;
    if (!window.confirm("Delete this review permanently?")) return;
    setDeleting(true);
    setError(null);
    try {
      await adminDeleteReview(review.id, csrfToken);
      onDeleted(review.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete review.");
      setDeleting(false);
    }
  }

  return (
    <article className="border border-line bg-paper p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-500">
          Added {formatDateTime(review.createdAt)} · #{review.id}
        </p>
        <span
          className={`px-2.5 py-1 text-[11px] font-medium uppercase tracking-wideish ${
            review.approved ? "bg-ivory-100 text-ink-900" : "bg-ivory-200 text-ink-700"
          }`}
        >
          {review.approved ? "Approved" : "Hidden"}
        </span>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor={`review-${review.id}-name`} className={labelClass}>
            Name
          </label>
          <input
            id={`review-${review.id}-name`}
            type="text"
            value={name}
            maxLength={80}
            onChange={(event) => {
              setName(event.target.value);
              setSaved(false);
            }}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`review-${review.id}-city`} className={labelClass}>
            City
          </label>
          <input
            id={`review-${review.id}-city`}
            type="text"
            value={city}
            maxLength={80}
            onChange={(event) => {
              setCity(event.target.value);
              setSaved(false);
            }}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor={`review-${review.id}-rating`} className={labelClass}>
            Rating
          </label>
          <select
            id={`review-${review.id}-rating`}
            value={rating}
            onChange={(event) => {
              setRating(event.target.value);
              setSaved(false);
            }}
            className={inputClass}
          >
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value} star{value === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <label className="flex min-h-[44px] items-center gap-3 text-sm text-ink-900">
            <input
              type="checkbox"
              checked={approved}
              onChange={(event) => {
                setApproved(event.target.checked);
                setSaved(false);
              }}
              className="h-5 w-5 accent-ink-900"
            />
            Approved (visible on the home page)
          </label>
        </div>
        <div className="md:col-span-2">
          <label htmlFor={`review-${review.id}-text`} className={labelClass}>
            Review
          </label>
          <textarea
            id={`review-${review.id}-text`}
            value={text}
            rows={3}
            maxLength={1000}
            onChange={(event) => {
              setText(event.target.value);
              setSaved(false);
            }}
            className={inputClass}
          />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || deleting || !csrfToken}
          className="btn-primary"
        >
          {saving ? "Saving..." : "Save review"}
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={saving || deleting || !csrfToken}
          className="inline-flex min-h-[44px] items-center border border-line bg-paper px-4 text-xs uppercase tracking-wideish text-red-800 hover:border-red-800 disabled:opacity-40"
        >
          {deleting ? "Deleting..." : "Delete"}
        </button>
        {saved && (
          <p className="text-sm text-emerald-800" role="status">
            Saved.
          </p>
        )}
        {error && (
          <p className="text-sm text-red-800" role="alert">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}

function ReviewsPanel({
  reviews,
  setReviews,
  csrfToken,
}: {
  reviews: AdminReview[];
  setReviews: React.Dispatch<React.SetStateAction<AdminReview[]>>;
  csrfToken: string | null;
}) {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [rating, setRating] = useState("5");
  const [text, setText] = useState("");
  const [approved, setApproved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csrfToken) return;
    setError(null);
    if (!name.trim()) {
      setError("Customer name is required.");
      return;
    }
    if (!text.trim()) {
      setError("Review text is required.");
      return;
    }
    setSaving(true);
    try {
      const created = await adminCreateReview(
        {
          name: name.trim(),
          city: city.trim() ? city.trim() : null,
          rating: Number(rating),
          text: text.trim(),
          approved,
        },
        csrfToken
      );
      setReviews((prev) => [created, ...prev]);
      setName("");
      setCity("");
      setRating("5");
      setText("");
      setApproved(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add review.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <p className="max-w-3xl text-sm leading-6 text-ink-700">
        The reviews section stays hidden on the home page until at least one review is approved.
        Only add reviews collected from real customers — never invent testimonials.
      </p>

      <form onSubmit={(event) => void handleCreate(event)} className="mt-6 border border-line bg-paper p-5">
        <h2 className={sectionHeadingClass}>Add a review</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="new-review-name" className={labelClass}>
              Customer name
            </label>
            <input
              id="new-review-name"
              type="text"
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="new-review-city" className={labelClass}>
              City (optional)
            </label>
            <input
              id="new-review-city"
              type="text"
              value={city}
              maxLength={80}
              onChange={(event) => setCity(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="new-review-rating" className={labelClass}>
              Rating
            </label>
            <select
              id="new-review-rating"
              value={rating}
              onChange={(event) => setRating(event.target.value)}
              className={inputClass}
            >
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value} star{value === 1 ? "" : "s"}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <label className="flex min-h-[44px] items-center gap-3 text-sm text-ink-900">
              <input
                type="checkbox"
                checked={approved}
                onChange={(event) => setApproved(event.target.checked)}
                className="h-5 w-5 accent-ink-900"
              />
              Approved (visible on the home page)
            </label>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="new-review-text" className={labelClass}>
              Review
            </label>
            <textarea
              id="new-review-text"
              value={text}
              rows={3}
              maxLength={1000}
              onChange={(event) => setText(event.target.value)}
              className={inputClass}
            />
          </div>
        </div>
        {error && (
          <p className="mt-4 text-sm text-red-800" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary mt-4" disabled={saving || !csrfToken}>
          {saving ? "Adding..." : "Add review"}
        </button>
      </form>

      <div className="mt-8 space-y-4">
        {reviews.length === 0 ? (
          <p className="text-sm text-ink-600">
            No reviews yet. The reviews section is hidden on the home page until an approved review
            exists.
          </p>
        ) : (
          reviews.map((review) => (
            <ReviewRow
              key={review.id}
              review={review}
              csrfToken={csrfToken}
              onSaved={(updated) =>
                setReviews((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
              }
              onDeleted={(id) => setReviews((prev) => prev.filter((item) => item.id !== id))}
            />
          ))
        )}
      </div>
    </div>
  );
}

function SubscribersPanel({
  subscribers,
  total,
}: {
  subscribers: AdminNewsletterSubscriber[];
  total: number;
}) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleExport() {
    setExporting(true);
    setError(null);
    try {
      await adminDownloadNewsletterCsv();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to export subscribers.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className={sectionHeadingClass}>Newsletter subscribers</h2>
          <p className="mt-1 text-sm text-ink-700">
            {total} subscriber{total === 1 ? "" : "s"}. No emails are sent from here yet.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting || total === 0}
          className="btn-secondary"
        >
          {exporting ? "Exporting..." : "Export CSV"}
        </button>
      </div>

      {error && (
        <p className="mt-4 text-sm text-red-800" role="alert">
          {error}
        </p>
      )}

      {subscribers.length === 0 ? (
        <p className="mt-6 text-sm text-ink-600">No subscribers yet.</p>
      ) : (
        <div className="mt-6 overflow-x-auto border border-line bg-paper">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">Newsletter subscribers</caption>
            <thead className="border-b border-line bg-ivory-50 text-xs uppercase tracking-wideish text-ink-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Email
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Subscribed
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Consent text
                </th>
              </tr>
            </thead>
            <tbody>
              {subscribers.map((subscriber) => (
                <tr key={subscriber.id} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-3 text-ink-900">{subscriber.email}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-700">
                    {formatDateTime(subscriber.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-xs leading-5 text-ink-600">
                    {subscriber.consentText}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

type Tab = "content" | "reviews" | "subscribers";

export function AdminHomePage() {
  useDocumentTitle("Home page | Jerlia Admin", { noindex: true });
  const { csrfToken } = useAdminAuth();

  const [tab, setTab] = useState<Tab>("content");
  const [form, setForm] = useState<AdminHomeSettings | null>(null);
  const [budgetDrafts, setBudgetDrafts] = useState<BudgetDraft[]>([]);
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [subscribers, setSubscribers] = useState<AdminNewsletterSubscriber[]>([]);
  const [subscriberTotal, setSubscriberTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [home, reviewList, newsletter] = await Promise.all([
        adminGetHome(),
        adminListReviews(),
        adminListNewsletterSubscribers(),
      ]);
      setForm(home);
      setBudgetDrafts(budgetDraftsFromTiles(home.budgetTiles));
      setReviews(reviewList);
      setSubscribers(newsletter.subscribers);
      setSubscriberTotal(newsletter.total);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Unable to load home page settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function setField<K extends keyof HomeSettings>(key: K, value: HomeSettings[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSaveSuccess(false);
    setSaveError(null);
  }

  function updateStyleTile(style: StyleTileSetting["style"], patch: Partial<StyleTileSetting>) {
    setForm((prev) =>
      prev
        ? {
            ...prev,
            styleTiles: prev.styleTiles.map((tile) =>
              tile.style === style ? { ...tile, ...patch } : tile
            ),
          }
        : prev
    );
    setSaveSuccess(false);
    setSaveError(null);
  }

  function updateGalleryTile(id: string, patch: Partial<GalleryTileSetting>) {
    setForm((prev) =>
      prev
        ? {
            ...prev,
            galleryTiles: prev.galleryTiles.map((tile) =>
              tile.id === id ? { ...tile, ...patch } : tile
            ),
          }
        : prev
    );
    setSaveSuccess(false);
    setSaveError(null);
  }

  function addGalleryTile() {
    setForm((prev) => {
      if (!prev || prev.galleryTiles.length >= 4) return prev;
      const existingIds = new Set(prev.galleryTiles.map((tile) => tile.id));
      let nextNumber = 1;
      while (existingIds.has(`gallery-${nextNumber}`)) nextNumber += 1;
      return {
        ...prev,
        galleryTiles: [
          ...prev.galleryTiles,
          {
            id: `gallery-${nextNumber}`,
            imageUrl: null,
            linkUrl: null,
            label: null,
            enabled: false,
          },
        ],
      };
    });
    setSaveSuccess(false);
    setSaveError(null);
  }

  function removeGalleryTile(id: string) {
    setForm((prev) =>
      prev ? { ...prev, galleryTiles: prev.galleryTiles.filter((tile) => tile.id !== id) } : prev
    );
    setSaveSuccess(false);
    setSaveError(null);
  }

  function updateBudgetTile(index: number, patch: Partial<BudgetTile>) {
    setForm((prev) =>
      prev
        ? {
            ...prev,
            budgetTiles: prev.budgetTiles.map((tile, i) =>
              i === index ? { ...tile, ...patch } : tile
            ),
          }
        : prev
    );
    setSaveSuccess(false);
    setSaveError(null);
  }

  function updateBudgetDraft(index: number, patch: Partial<BudgetDraft>) {
    setBudgetDrafts((prev) =>
      prev.map((draft, i) => (i === index ? { ...draft, ...patch } : draft))
    );
    setSaveSuccess(false);
    setSaveError(null);
  }

  function updateGiftGuideLink(index: number, patch: Partial<GiftGuideLink>) {
    setForm((prev) =>
      prev
        ? {
            ...prev,
            giftGuideLinks: prev.giftGuideLinks.map((link, i) =>
              i === index ? { ...link, ...patch } : link
            ),
          }
        : prev
    );
    setSaveSuccess(false);
    setSaveError(null);
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !csrfToken) return;
    setSaveError(null);
    setSaveSuccess(false);

    if (form.heroVideoUrl && !form.heroPosterUrl) {
      setSaveError("Upload a hero poster image before saving a hero video.");
      return;
    }

    const incompleteGalleryTile = form.galleryTiles.find(
      (tile) => tile.enabled && (!tile.imageUrl || !tile.linkUrl || !tile.label)
    );
    if (incompleteGalleryTile) {
      setSaveError("Enabled gallery tiles need an image, a link and a label.");
      return;
    }

    if (form.budgetTiles.length !== 3 || budgetDrafts.length !== 3) {
      setSaveError("Budget section must have three tiles.");
      return;
    }
    const budgetTiles: BudgetTile[] = [];
    for (let index = 0; index < form.budgetTiles.length; index += 1) {
      const tile = form.budgetTiles[index];
      const draft = budgetDrafts[index] ?? { min: "", max: "" };
      const label = tile.label.trim();
      if (!label || label.length > 60) {
        setSaveError(`Budget tile ${index + 1} needs a label of 60 characters or fewer.`);
        return;
      }
      const minRaw = draft.min.trim();
      const maxRaw = draft.max.trim();
      if (
        (minRaw && !DOLLAR_DRAFT_PATTERN.test(minRaw)) ||
        (maxRaw && !DOLLAR_DRAFT_PATTERN.test(maxRaw))
      ) {
        setSaveError(
          `Budget tile ${index + 1} amounts must be dollar values with up to 2 decimals, or left blank.`
        );
        return;
      }
      if (!minRaw && !maxRaw) {
        setSaveError(`Budget tile ${index + 1} needs a minimum or upper limit.`);
        return;
      }
      const minPriceCents = minRaw ? dollarsToCents(minRaw) : null;
      const maxPriceCents = maxRaw ? dollarsToCents(maxRaw) : null;
      if ((minRaw && minPriceCents === null) || (maxRaw && maxPriceCents === null)) {
        setSaveError(`Budget tile ${index + 1} amount is too large.`);
        return;
      }
      if (maxPriceCents !== null && maxPriceCents < 1) {
        setSaveError(`Budget tile ${index + 1} upper limit must be greater than $0.`);
        return;
      }
      if (minPriceCents !== null && maxPriceCents !== null && minPriceCents >= maxPriceCents) {
        setSaveError(`Budget tile ${index + 1} minimum must be lower than the upper limit.`);
        return;
      }
      budgetTiles.push({
        id: tile.id,
        label,
        minPriceCents,
        maxPriceCents,
      });
    }

    if (form.giftGuideLinks.length !== 3) {
      setSaveError("Gift guide needs three links.");
      return;
    }
    const giftGuideLinks: GiftGuideLink[] = [];
    for (let index = 0; index < form.giftGuideLinks.length; index += 1) {
      const link = form.giftGuideLinks[index];
      const title = link.title.trim();
      const text = link.text.trim();
      const url = link.url.trim();
      if (!title || title.length > 60) {
        setSaveError(`Gift guide link ${index + 1} needs a title of 60 characters or fewer.`);
        return;
      }
      if (!text || text.length > 160) {
        setSaveError(`Gift guide link ${index + 1} needs a line of 160 characters or fewer.`);
        return;
      }
      if (!url || url.length > 300 || !GIFT_GUIDE_URL_PATTERN.test(url)) {
        setSaveError(`Gift guide link ${index + 1} needs a site path or an https:// URL.`);
        return;
      }
      giftGuideLinks.push({ id: link.id, title, text, url });
    }

    setSaving(true);
    try {
      const { updatedAt: _updatedAt, ...payload } = form;
      void _updatedAt;
      const updated = await adminUpdateHome(
        { ...payload, budgetTiles, giftGuideLinks },
        csrfToken
      );
      setForm(updated);
      setBudgetDrafts(budgetDraftsFromTiles(updated.budgetTiles));
      setSaveSuccess(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to save home page settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-ink-700">Loading home page settings...</p>;
  }

  if (loadError || !form) {
    return (
      <div>
        <p className="text-sm text-red-800" role="alert">
          {loadError ?? "Unable to load home page settings."}
        </p>
        <button type="button" onClick={() => void load()} className="btn-secondary mt-4">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-caps">Storefront</p>
          <h1 className="mt-2 font-serif text-4xl font-medium text-ink-900">Home page</h1>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
        >
          View home page
        </a>
      </div>

      <div
        className="mt-8 flex flex-wrap gap-6 border-b border-line"
        role="tablist"
        aria-label="Home page admin sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "content"}
          onClick={() => setTab("content")}
          className="tab-btn"
        >
          Home content
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "reviews"}
          onClick={() => setTab("reviews")}
          className="tab-btn"
        >
          Reviews ({reviews.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "subscribers"}
          onClick={() => setTab("subscribers")}
          className="tab-btn"
        >
          Subscribers ({subscriberTotal})
        </button>
      </div>

      <div className="mt-8">
        {tab === "content" && (
          <form onSubmit={(event) => void handleSave(event)} className="space-y-10">
            <section>
              <h2 className={sectionHeadingClass}>Announcement bar</h2>
              <div className="mt-4 space-y-4">
                <label className="flex min-h-[44px] items-center gap-3 text-sm text-ink-900">
                  <input
                    type="checkbox"
                    checked={form.announcementEnabled}
                    onChange={(event) => setField("announcementEnabled", event.target.checked)}
                    className="h-5 w-5 accent-ink-900"
                  />
                  Show the announcement bar
                </label>
                <Field
                  id="home-announcement-text"
                  label="Announcement text"
                  value={form.announcementText}
                  onChange={(value) => setField("announcementText", value)}
                  maxLength={160}
                  helperText="One line of text shown above the hero."
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    id="home-announcement-link-label"
                    label="Link label (optional)"
                    value={form.announcementLinkLabel ?? ""}
                    onChange={(value) =>
                      setField("announcementLinkLabel", value.trim() ? value : null)
                    }
                    maxLength={60}
                  />
                  <Field
                    id="home-announcement-link-url"
                    label="Link URL (optional)"
                    value={form.announcementLinkUrl ?? ""}
                    onChange={(value) =>
                      setField("announcementLinkUrl", value.trim() ? value : null)
                    }
                    maxLength={300}
                    placeholder="/shipping or https://..."
                    helperText="Site paths like /shipping or full https:// links."
                  />
                </div>
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Hero</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Field
                  id="home-hero-label"
                  label="Gold label"
                  value={form.heroLabel}
                  onChange={(value) => setField("heroLabel", value)}
                  maxLength={60}
                />
                <Field
                  id="home-hero-headline"
                  label="Headline"
                  value={form.heroHeadline}
                  onChange={(value) => setField("heroHeadline", value)}
                  maxLength={120}
                />
                <div className="md:col-span-2">
                  <Field
                    id="home-hero-line"
                    label="Short line"
                    value={form.heroLine}
                    onChange={(value) => setField("heroLine", value)}
                    maxLength={280}
                    multiline
                    rows={2}
                  />
                </div>
                <Field
                  id="home-hero-primary-cta"
                  label="Primary button label"
                  value={form.heroPrimaryCtaLabel}
                  onChange={(value) => setField("heroPrimaryCtaLabel", value)}
                  maxLength={40}
                  helperText="Links to /rings."
                />
                <Field
                  id="home-hero-secondary-cta"
                  label="Secondary button label"
                  value={form.heroSecondaryCtaLabel}
                  onChange={(value) => setField("heroSecondaryCtaLabel", value)}
                  maxLength={40}
                  helperText="Links to /ring-size-guide."
                />
              </div>
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <ImageUploadField
                  id="home-hero-image"
                  label="Hero background image"
                  value={form.heroImageUrl}
                  onChange={(url) => setField("heroImageUrl", url)}
                  csrfToken={csrfToken}
                  helperText="Used as the hero background. JPG, PNG or WebP up to 5 MB. Until uploaded, the ring SVG placeholder is shown."
                />
                <ImageUploadField
                  id="home-hero-poster"
                  label="Hero video poster image"
                  value={form.heroPosterUrl}
                  onChange={(url) => setField("heroPosterUrl", url)}
                  csrfToken={csrfToken}
                  helperText="Required whenever a hero video is set. Also shown to visitors who prefer reduced motion."
                />
              </div>
              <div className="mt-6">
                <fieldset>
                  <legend className={labelClass}>Hero image focus</legend>
                  <div className="mt-3 grid gap-4 md:grid-cols-2">
                    <div>
                      <label htmlFor="home-hero-focus-x" className="block text-sm text-ink-700">
                        Horizontal
                      </label>
                      <select
                        id="home-hero-focus-x"
                        value={form.heroImageFocusX}
                        onChange={(event) =>
                          setField(
                            "heroImageFocusX",
                            event.target.value as HomeSettings["heroImageFocusX"]
                          )
                        }
                        className={inputClass}
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="home-hero-focus-y" className="block text-sm text-ink-700">
                        Vertical
                      </label>
                      <select
                        id="home-hero-focus-y"
                        value={form.heroImageFocusY}
                        onChange={(event) =>
                          setField(
                            "heroImageFocusY",
                            event.target.value as HomeSettings["heroImageFocusY"]
                          )
                        }
                        className={inputClass}
                      >
                        <option value="top">Top</option>
                        <option value="center">Center</option>
                        <option value="bottom">Bottom</option>
                      </select>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-500">
                    Chooses which part of the photo stays in frame, especially on phones. Default is
                    center / center.
                  </p>
                </fieldset>
              </div>
              <div className="mt-6">
                <VideoUploadField
                  id="home-hero-video"
                  label="Hero video (optional)"
                  value={form.heroVideoUrl}
                  onChange={(url) => setField("heroVideoUrl", url)}
                  csrfToken={csrfToken}
                />
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Brand statement</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Field
                  id="home-statement-lead"
                  label="Sentence (regular text)"
                  value={form.statementLead}
                  onChange={(value) => setField("statementLead", value)}
                  maxLength={120}
                />
                <Field
                  id="home-statement-italic"
                  label="Sentence (italic phrase)"
                  value={form.statementItalic}
                  onChange={(value) => setField("statementItalic", value)}
                  maxLength={80}
                />
                <div className="md:col-span-2">
                  <Field
                    id="home-statement-body"
                    label="Paragraph below"
                    value={form.statementBody}
                    onChange={(value) => setField("statementBody", value)}
                    maxLength={500}
                    multiline
                    rows={3}
                  />
                </div>
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Shop by style</h2>
              <p className="mt-1 text-sm text-ink-700">
                Five portrait tiles linking to the matching style filter. Each tile uses a real
                catalogue style value; upload an image or keep the built-in ring placeholder.
              </p>
              <div className="mt-5 grid gap-6 md:grid-cols-2">
                {form.styleTiles.map((tile) => (
                  <div key={tile.style} className="border border-line bg-paper p-4">
                    <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500">
                      Style: {tile.style} · links to /rings?style={tile.style}
                    </p>
                    <div className="mt-3">
                      <Field
                        id={`home-style-${tile.style}-name`}
                        label="Tile name"
                        value={tile.name}
                        onChange={(value) => updateStyleTile(tile.style, { name: value })}
                        maxLength={40}
                      />
                    </div>
                    <div className="mt-4">
                      <ImageUploadField
                        id={`home-style-${tile.style}-image`}
                        label="Tile image"
                        value={tile.imageUrl}
                        onChange={(url) => updateStyleTile(tile.style, { imageUrl: url })}
                        csrfToken={csrfToken}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className={sectionClass}>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className={sectionHeadingClass}>Gallery tiles</h2>
                  <p className="mt-1 max-w-2xl text-sm text-ink-700">
                    Up to four editorial &ldquo;Shop the look&rdquo; tiles. They appear in the rings
                    grid after every six rings, and the first enabled tile appears on the home page.
                  </p>
                </div>
                <span className="text-xs text-ink-500">{form.galleryTiles.length} of 4</span>
              </div>

              {form.galleryTiles.length === 0 ? (
                <p className="mt-5 border border-line bg-ivory-50 p-4 text-sm text-ink-700">
                  No gallery tiles yet. Add a tile to show a tall lifestyle image linking to a ring
                  or filter.
                </p>
              ) : (
                <div className="mt-5 grid gap-6 md:grid-cols-2">
                  {form.galleryTiles.map((tile, index) => (
                    <div key={tile.id} className="border border-line bg-paper p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex min-h-[44px] items-center gap-3 text-sm text-ink-900">
                          <input
                            type="checkbox"
                            checked={tile.enabled}
                            onChange={(event) =>
                              updateGalleryTile(tile.id, { enabled: event.target.checked })
                            }
                            className="h-5 w-5 accent-ink-900"
                          />
                          Show tile {index + 1} ({tile.enabled ? "On" : "Off"})
                        </label>
                        <button
                          type="button"
                          onClick={() => removeGalleryTile(tile.id)}
                          className="inline-flex min-h-[44px] items-center text-sm text-red-800 underline underline-offset-4"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="mt-3 space-y-4">
                        <ImageUploadField
                          id={`home-gallery-${tile.id}-image`}
                          label="Tile image"
                          value={tile.imageUrl}
                          onChange={(url) => updateGalleryTile(tile.id, { imageUrl: url })}
                          csrfToken={csrfToken}
                          emptyText="No image uploaded yet. Upload a portrait lifestyle image for this tile."
                        />
                        <Field
                          id={`home-gallery-${tile.id}-label`}
                          label="Label"
                          value={tile.label ?? ""}
                          onChange={(value) =>
                            updateGalleryTile(tile.id, { label: value.trim() ? value : null })
                          }
                          maxLength={60}
                          placeholder="e.g. The emerald edit"
                        />
                        <Field
                          id={`home-gallery-${tile.id}-link`}
                          label="Link"
                          value={tile.linkUrl ?? ""}
                          onChange={(value) =>
                            updateGalleryTile(tile.id, { linkUrl: value.trim() ? value : null })
                          }
                          maxLength={300}
                          placeholder="/rings?stone=EMERALD"
                          helperText="A site path (for example /rings?stone=EMERALD or a ring page) or a full https:// URL. Enabled tiles need an image, a link and a label."
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5">
                <button
                  type="button"
                  onClick={addGalleryTile}
                  disabled={form.galleryTiles.length >= 4}
                  className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add tile
                </button>
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Create Your Ring</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
                The three-choice ring builder shown between Shop by style and New arrivals. Shape
                options come from active catalogue rings automatically; the live match count, image
                preview and /rings links use those choices.
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Field
                    id="home-create-ring-heading"
                    label="Heading"
                    value={form.createRingHeading}
                    onChange={(value) => setField("createRingHeading", value)}
                    maxLength={120}
                  />
                </div>
                <Field
                  id="home-create-ring-label"
                  label="Label"
                  value={form.createRingLabel}
                  onChange={(value) => setField("createRingLabel", value)}
                  maxLength={60}
                />
                <Field
                  id="home-create-ring-cta"
                  label="Button label"
                  value={form.createRingCtaLabel}
                  onChange={(value) => setField("createRingCtaLabel", value)}
                  maxLength={40}
                />
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Shop by budget</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
                Three price tiles shown between New arrivals and Craftsmanship. Leave a minimum or
                upper limit blank for an open-ended range. A tile hides automatically when no active
                rings fall in its range.
              </p>
              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                {form.budgetTiles.map((tile, index) => (
                  <div key={tile.id} className="border border-line bg-paper p-4">
                    <Field
                      id={`home-budget-${index}-label`}
                      label={`Tile ${index + 1} label`}
                      value={tile.label}
                      onChange={(value) => updateBudgetTile(index, { label: value })}
                      maxLength={60}
                    />
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor={`home-budget-${index}-min`} className={labelClass}>
                          Minimum (USD)
                        </label>
                        <input
                          id={`home-budget-${index}-min`}
                          type="text"
                          inputMode="decimal"
                          value={budgetDrafts[index]?.min ?? ""}
                          onChange={(event) =>
                            updateBudgetDraft(index, { min: event.target.value })
                          }
                          placeholder="No minimum"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor={`home-budget-${index}-max`} className={labelClass}>
                          Upper limit (USD)
                        </label>
                        <input
                          id={`home-budget-${index}-max`}
                          type="text"
                          inputMode="decimal"
                          value={budgetDrafts[index]?.max ?? ""}
                          onChange={(event) =>
                            updateBudgetDraft(index, { max: event.target.value })
                          }
                          placeholder="No maximum"
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-ink-500">
                      Upper limit is exclusive: $1,500 starts the next tile at $1,500. Links filter
                      /rings with these dollar limits.
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Craftsmanship feature</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Field
                  id="home-craft-label"
                  label="Label"
                  value={form.craftLabel}
                  onChange={(value) => setField("craftLabel", value)}
                  maxLength={60}
                />
                <Field
                  id="home-craft-headline"
                  label="Headline"
                  value={form.craftHeadline}
                  onChange={(value) => setField("craftHeadline", value)}
                  maxLength={120}
                />
                <div className="md:col-span-2">
                  <Field
                    id="home-craft-paragraph-one"
                    label="First paragraph"
                    value={form.craftParagraphOne}
                    onChange={(value) => setField("craftParagraphOne", value)}
                    maxLength={800}
                    multiline
                    rows={3}
                  />
                </div>
                <div className="md:col-span-2">
                  <Field
                    id="home-craft-paragraph-two"
                    label="Second paragraph"
                    value={form.craftParagraphTwo}
                    onChange={(value) => setField("craftParagraphTwo", value)}
                    maxLength={800}
                    multiline
                    rows={3}
                  />
                </div>
                <Field
                  id="home-craft-cta"
                  label="Button label"
                  value={form.craftCtaLabel}
                  onChange={(value) => setField("craftCtaLabel", value)}
                  maxLength={40}
                  helperText="Links to /about."
                />
              </div>
              <div className="mt-6 max-w-xl">
                <ImageUploadField
                  id="home-craft-image"
                  label="Craftsmanship image"
                  value={form.craftImageUrl}
                  onChange={(url) => setField("craftImageUrl", url)}
                  csrfToken={csrfToken}
                />
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Journey + Promise</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
                Reuses the ring page promise and timeline sections from{" "}
                <Link
                  to="/admin/settings"
                  className="text-ink-900 underline underline-offset-4"
                >
                  Store settings
                </Link>
                . The home page uses the made-to-order timeline with the store default dispatch
                days; wording, images and box items stay in one place.
              </p>
              <label className="mt-4 flex min-h-[44px] items-center gap-3 text-sm text-ink-900">
                <input
                  type="checkbox"
                  checked={form.journeyPromiseEnabled}
                  onChange={(event) =>
                    setField("journeyPromiseEnabled", event.target.checked)
                  }
                  className="h-5 w-5 accent-ink-900"
                />
                Show Journey + Promise on the home page
              </label>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Make It Yours (engraving)</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
                Dark engraving preview shown after Journey + Promise. Visitors can type up to 20
                letters, numbers, spaces or basic punctuation; the text is only previewed locally
                and is never saved or sent. The engraving price comes from{" "}
                <Link
                  to="/admin/settings"
                  className="text-ink-900 underline underline-offset-4"
                >
                  Store settings
                </Link>{" "}
                and shows Free when it is 0.
              </p>
              <label className="mt-4 flex min-h-[44px] items-center gap-3 text-sm text-ink-900">
                <input
                  type="checkbox"
                  checked={form.engravingEnabled}
                  onChange={(event) => setField("engravingEnabled", event.target.checked)}
                  className="h-5 w-5 accent-ink-900"
                />
                Show Make It Yours on the home page
              </label>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Field
                    id="home-engraving-heading"
                    label="Heading"
                    value={form.engravingHeading}
                    onChange={(value) => setField("engravingHeading", value)}
                    maxLength={120}
                  />
                </div>
                <Field
                  id="home-engraving-label"
                  label="Label"
                  value={form.engravingLabel}
                  onChange={(value) => setField("engravingLabel", value)}
                  maxLength={60}
                />
                <Field
                  id="home-engraving-cta"
                  label="Button label"
                  value={form.engravingCtaLabel}
                  onChange={(value) => setField("engravingCtaLabel", value)}
                  maxLength={40}
                  helperText="Links to /rings."
                />
                <div className="md:col-span-2">
                  <Field
                    id="home-engraving-line"
                    label="Short line"
                    value={form.engravingLine}
                    onChange={(value) => setField("engravingLine", value)}
                    maxLength={200}
                    multiline
                    rows={2}
                  />
                </div>
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Gift guide</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
                Split section after Shop by shape. The image area is hidden until an image is
                uploaded. Each link needs a title, one short line and a site path or https:// URL.
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <Field
                  id="home-gift-guide-label"
                  label="Label"
                  value={form.giftGuideLabel}
                  onChange={(value) => setField("giftGuideLabel", value)}
                  maxLength={60}
                />
                <Field
                  id="home-gift-guide-heading"
                  label="Heading"
                  value={form.giftGuideHeading}
                  onChange={(value) => setField("giftGuideHeading", value)}
                  maxLength={120}
                />
              </div>
              <div className="mt-6 max-w-xl">
                <ImageUploadField
                  id="home-gift-guide-image"
                  label="Gift guide image"
                  value={form.giftGuideImageUrl}
                  onChange={(url) => setField("giftGuideImageUrl", url)}
                  csrfToken={csrfToken}
                  emptyText="No image uploaded yet — the gift guide links will use the full width."
                />
              </div>
              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                {form.giftGuideLinks.map((link, index) => (
                  <div key={link.id} className="border border-line bg-paper p-4">
                    <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500">
                      Link {index + 1}
                    </p>
                    <div className="mt-3 space-y-3">
                      <Field
                        id={`home-gift-link-${link.id}-title`}
                        label="Title"
                        value={link.title}
                        onChange={(value) => updateGiftGuideLink(index, { title: value })}
                        maxLength={60}
                      />
                      <Field
                        id={`home-gift-link-${link.id}-text`}
                        label="Short line"
                        value={link.text}
                        onChange={(value) => updateGiftGuideLink(index, { text: value })}
                        maxLength={160}
                        multiline
                        rows={2}
                      />
                      <Field
                        id={`home-gift-link-${link.id}-url`}
                        label="Link URL"
                        value={link.url}
                        onChange={(value) => updateGiftGuideLink(index, { url: value })}
                        maxLength={300}
                        placeholder="/rings?style=HALO or https://..."
                        helperText="A site path beginning with / or a full https:// URL."
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Values banner</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Field
                    id="home-values-headline"
                    label="Headline"
                    value={form.valuesHeadline}
                    onChange={(value) => setField("valuesHeadline", value)}
                    maxLength={120}
                  />
                </div>
                <Field
                  id="home-values-item-one"
                  label="Point one"
                  value={form.valuesItemOne}
                  onChange={(value) => setField("valuesItemOne", value)}
                  maxLength={80}
                />
                <Field
                  id="home-values-item-two"
                  label="Point two"
                  value={form.valuesItemTwo}
                  onChange={(value) => setField("valuesItemTwo", value)}
                  maxLength={80}
                />
                <Field
                  id="home-values-item-three"
                  label="Point three"
                  value={form.valuesItemThree}
                  onChange={(value) => setField("valuesItemThree", value)}
                  maxLength={80}
                />
              </div>
              <div className="mt-6 max-w-xl">
                <ImageUploadField
                  id="home-values-image"
                  label="Banner background image"
                  value={form.valuesImageUrl}
                  onChange={(url) => setField("valuesImageUrl", url)}
                  csrfToken={csrfToken}
                  helperText="Full-width background with a dark overlay. Until uploaded, a gold and ink gradient is shown."
                />
              </div>
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>About page</h2>
              <div className="mt-4 space-y-4">
                <Field
                  id="home-about-title"
                  label="About page title"
                  value={form.aboutTitle}
                  onChange={(value) => setField("aboutTitle", value)}
                  maxLength={120}
                />
                <Field
                  id="home-about-draft"
                  label="About page draft text"
                  value={form.aboutDraft}
                  onChange={(value) => setField("aboutDraft", value)}
                  maxLength={4000}
                  multiline
                  rows={12}
                  helperText="Shown on /about. Separate paragraphs with a blank line."
                />
              </div>
            </section>

            <div className="flex flex-wrap items-center gap-4 border-t border-line pt-6">
              <button type="submit" className="btn-primary" disabled={saving || !csrfToken}>
                {saving ? "Saving..." : "Save home page"}
              </button>
              {saveSuccess && (
                <p className="text-sm text-emerald-800" role="status">
                  Saved. Changes are live on the home page.
                </p>
              )}
              {saveError && (
                <p className="text-sm text-red-800" role="alert">
                  {saveError}
                </p>
              )}
            </div>
          </form>
        )}

        {tab === "reviews" && (
          <ReviewsPanel reviews={reviews} setReviews={setReviews} csrfToken={csrfToken} />
        )}

        {tab === "subscribers" && (
          <SubscribersPanel subscribers={subscribers} total={subscriberTotal} />
        )}
      </div>
    </div>
  );
}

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
  adminListPairingOptions,
  adminListReviews,
  adminUpdateHome,
  adminUpdateReview,
  type AdminHomeSettings,
  type AdminNewsletterSubscriber,
  type AdminPairingOption,
  type AdminReview,
} from "../../lib/adminApi";
import { centsToDollarInput } from "../../lib/format";
import type {
  AnnouncementMessage,
  BudgetTile,
  FaqItem,
  GalleryTileSetting,
  GiftGuideLink,
  HeroSlide,
  HomeSettings,
  JerliaWayStep,
  MomentPhoto,
  ProductTabSetting,
  StyleTileSetting,
} from "../../lib/homeApi";
import {
  Field,
  ImageUploadField,
  inputClass,
  labelClass,
} from "./AdminFormFields";
import {
  AnnouncementMessagesEditor,
  FaqEditor,
  HeroSlidesEditor,
  JerliaWayEditor,
  MomentsMosaicEditor,
  ProductTabsEditor,
  SignatureSpotlightEditor,
  TrustItemsEditor,
} from "./AdminHomeEditors";

const sectionClass = "border-t border-line pt-8";
const sectionHeadingClass = "font-serif text-2xl font-medium text-ink-900";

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
  const [ringOptions, setRingOptions] = useState<AdminPairingOption[]>([]);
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
      const [home, reviewList, newsletter, rings] = await Promise.all([
        adminGetHome(),
        adminListReviews(),
        adminListNewsletterSubscribers(),
        adminListPairingOptions(),
      ]);
      setForm(home);
      setBudgetDrafts(budgetDraftsFromTiles(home.budgetTiles));
      setReviews(reviewList);
      setSubscribers(newsletter.subscribers);
      setSubscriberTotal(newsletter.total);
      setRingOptions(rings);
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

    const CONTENT_LINK_PATTERN = /^(?:\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;
    const cleanLink = (value: string | null) => {
      const trimmed = value?.trim() ?? "";
      return trimmed ? trimmed : null;
    };

    if (form.announcementMessages.length < 1 || form.announcementMessages.length > 3) {
      setSaveError("Add between 1 and 3 announcement messages.");
      return;
    }
    const announcementMessages: AnnouncementMessage[] = [];
    for (let index = 0; index < form.announcementMessages.length; index += 1) {
      const message = form.announcementMessages[index];
      const text = message.text.trim();
      const linkLabel = cleanLink(message.linkLabel);
      const linkUrl = cleanLink(message.linkUrl);
      if (!text || text.length > 140) {
        setSaveError(`Announcement message ${index + 1} needs text of 140 characters or fewer.`);
        return;
      }
      if (linkLabel && linkLabel.length > 60) {
        setSaveError(`Announcement message ${index + 1} link label must be 60 characters or fewer.`);
        return;
      }
      if (linkUrl && (linkUrl.length > 300 || !CONTENT_LINK_PATTERN.test(linkUrl))) {
        setSaveError(`Announcement message ${index + 1} link must be a site path or https:// URL.`);
        return;
      }
      announcementMessages.push({ id: message.id, text, linkLabel, linkUrl });
    }

    if (form.heroSlides.length < 1 || form.heroSlides.length > 3) {
      setSaveError("Add between 1 and 3 hero slides.");
      return;
    }
    const heroSlides: HeroSlide[] = [];
    for (let index = 0; index < form.heroSlides.length; index += 1) {
      const slide = form.heroSlides[index];
      const label = slide.label.trim();
      const headline = slide.headline.trim();
      const line = slide.line.trim();
      const primaryCtaLabel = slide.primaryCtaLabel.trim();
      const primaryCtaUrl = cleanLink(slide.primaryCtaUrl);
      const secondaryCtaLabel = slide.secondaryCtaLabel.trim();
      const secondaryCtaUrl = cleanLink(slide.secondaryCtaUrl);
      if (!label || label.length > 60) {
        setSaveError(`Hero slide ${index + 1} needs a gold label of 60 characters or fewer.`);
        return;
      }
      if (!headline || headline.length > 120) {
        setSaveError(`Hero slide ${index + 1} needs a headline of 120 characters or fewer.`);
        return;
      }
      if (!line || line.length > 300) {
        setSaveError(`Hero slide ${index + 1} needs a line of 300 characters or fewer.`);
        return;
      }
      if (!primaryCtaLabel || primaryCtaLabel.length > 40) {
        setSaveError(`Hero slide ${index + 1} needs a primary button label of 40 characters or fewer.`);
        return;
      }
      if (!primaryCtaUrl || primaryCtaUrl.length > 300 || !CONTENT_LINK_PATTERN.test(primaryCtaUrl)) {
        setSaveError(`Hero slide ${index + 1} primary button needs a site path or https:// link.`);
        return;
      }
      if (!secondaryCtaLabel || secondaryCtaLabel.length > 40) {
        setSaveError(`Hero slide ${index + 1} needs a secondary button label of 40 characters or fewer.`);
        return;
      }
      if (
        !secondaryCtaUrl ||
        secondaryCtaUrl.length > 300 ||
        !CONTENT_LINK_PATTERN.test(secondaryCtaUrl)
      ) {
        setSaveError(`Hero slide ${index + 1} secondary button needs a site path or https:// link.`);
        return;
      }
      if (slide.videoUrl && !slide.posterUrl) {
        setSaveError(`Hero slide ${index + 1} has a video, so upload its poster image first.`);
        return;
      }
      heroSlides.push({
        ...slide,
        label,
        headline,
        line,
        primaryCtaLabel,
        primaryCtaUrl,
        secondaryCtaLabel,
        secondaryCtaUrl,
      });
    }

    if (form.trustItems.length < 1 || form.trustItems.length > 6) {
      setSaveError("Add between 1 and 6 trust items.");
      return;
    }
    const trustItems: string[] = [];
    for (let index = 0; index < form.trustItems.length; index += 1) {
      const item = form.trustItems[index].trim();
      if (!item || item.length > 80) {
        setSaveError(`Trust item ${index + 1} needs text of 80 characters or fewer.`);
        return;
      }
      trustItems.push(item);
    }

    const signatureLabel = form.signatureLabel.trim();
    const signatureStory = form.signatureStory.trim();
    const signatureCtaLabel = form.signatureCtaLabel.trim();
    if (!signatureLabel || signatureLabel.length > 60) {
      setSaveError("Signature spotlight needs a gold label of 60 characters or fewer.");
      return;
    }
    if (!signatureStory || signatureStory.length > 300) {
      setSaveError("Signature spotlight needs a story of 300 characters or fewer.");
      return;
    }
    if (!signatureCtaLabel || signatureCtaLabel.length > 40) {
      setSaveError("Signature spotlight button label must be 40 characters or fewer.");
      return;
    }
    if (
      form.signatureProductId !== null &&
      !ringOptions.some((ring) => ring.id === form.signatureProductId)
    ) {
      setSaveError("Choose an active ring for the signature spotlight, or leave it automatic.");
      return;
    }

    if (form.productTabs.length < 1 || form.productTabs.length > 4) {
      setSaveError("Add between 1 and 4 product tabs.");
      return;
    }
    const productTabs: ProductTabSetting[] = [];
    const seenTabIds = new Set<string>();
    for (let index = 0; index < form.productTabs.length; index += 1) {
      const tab = form.productTabs[index];
      const label = tab.label.trim();
      if (seenTabIds.has(tab.id)) {
        setSaveError("Each product tab needs a unique id.");
        return;
      }
      seenTabIds.add(tab.id);
      if (!label || label.length > 40) {
        setSaveError(`Product tab ${index + 1} needs a label of 40 characters or fewer.`);
        return;
      }
      if (tab.source === "STYLE" && !tab.style) {
        setSaveError(`Product tab ${index + 1} needs a style.`);
        return;
      }
      const productIds = Array.from(new Set(tab.productIds));
      if (tab.source === "PICKS" && productIds.length === 0) {
        setSaveError(`Product tab ${index + 1} needs at least one hand-picked ring.`);
        return;
      }
      if (productIds.length > 24) {
        setSaveError(`Product tab ${index + 1} can have at most 24 hand-picked rings.`);
        return;
      }
      if (productIds.some((id) => !ringOptions.some((ring) => ring.id === id))) {
        setSaveError(`Product tab ${index + 1} includes an inactive or unknown ring.`);
        return;
      }
      productTabs.push({
        id: tab.id,
        label,
        source: tab.source,
        style: tab.source === "STYLE" ? tab.style : null,
        productIds,
      });
    }

    if (form.momentsMosaic.length > 5) {
      setSaveError("Up to 5 moment photos are allowed.");
      return;
    }
    const momentsMosaic: MomentPhoto[] = [];
    const seenMomentIds = new Set<string>();
    for (let index = 0; index < form.momentsMosaic.length; index += 1) {
      const photo = form.momentsMosaic[index];
      const linkUrl = cleanLink(photo.linkUrl);
      if (seenMomentIds.has(photo.id)) {
        setSaveError("Each moment photo needs a unique id.");
        return;
      }
      seenMomentIds.add(photo.id);
      if (linkUrl && (linkUrl.length > 300 || !CONTENT_LINK_PATTERN.test(linkUrl))) {
        setSaveError(`Moment photo ${index + 1} link must be a site path or https:// URL.`);
        return;
      }
      momentsMosaic.push({
        id: photo.id,
        imageUrl: photo.imageUrl,
        linkUrl,
        alt: photo.alt.trim().slice(0, 120),
      });
    }

    if (form.jerliaWay.length !== 4) {
      setSaveError("The Jerlia Way must have exactly four steps.");
      return;
    }
    const jerliaWay: JerliaWayStep[] = [];
    for (let index = 0; index < form.jerliaWay.length; index += 1) {
      const step = form.jerliaWay[index];
      const title = step.title.trim();
      const text = step.text.trim();
      if (!title || title.length > 80) {
        setSaveError(`Jerlia Way step ${index + 1} needs a title of 80 characters or fewer.`);
        return;
      }
      if (!text || text.length > 240) {
        setSaveError(`Jerlia Way step ${index + 1} needs text of 240 characters or fewer.`);
        return;
      }
      jerliaWay.push({ ...step, title, text });
    }

    if (form.faqs.length < 1 || form.faqs.length > 8) {
      setSaveError("Add between 1 and 8 FAQ items.");
      return;
    }
    const faqs: FaqItem[] = [];
    const seenFaqIds = new Set<string>();
    for (let index = 0; index < form.faqs.length; index += 1) {
      const faq = form.faqs[index];
      const question = faq.question.trim();
      const answer = faq.answer.trim();
      if (seenFaqIds.has(faq.id)) {
        setSaveError("Each FAQ item needs a unique id.");
        return;
      }
      seenFaqIds.add(faq.id);
      if (!question || question.length > 160) {
        setSaveError(`FAQ ${index + 1} needs a question of 160 characters or fewer.`);
        return;
      }
      if (!answer || answer.length > 600) {
        setSaveError(`FAQ ${index + 1} needs an answer of 600 characters or fewer.`);
        return;
      }
      faqs.push({ id: faq.id, question, answer });
    }

    setSaving(true);
    try {
      const { updatedAt: _updatedAt, ...payload } = form;
      void _updatedAt;
      const updated = await adminUpdateHome(
        {
          ...payload,
          budgetTiles,
          giftGuideLinks,
          announcementMessages,
          heroSlides,
          trustItems,
          signatureLabel,
          signatureStory,
          signatureCtaLabel,
          productTabs,
          momentsMosaic,
          jerliaWay,
          faqs,
        },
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
              <label className="mt-4 flex min-h-[44px] items-center gap-3 text-sm text-ink-900">
                <input
                  type="checkbox"
                  checked={form.announcementEnabled}
                  onChange={(event) => setField("announcementEnabled", event.target.checked)}
                  className="h-5 w-5 accent-sapphire"
                />
                Show the announcement bar
              </label>
              <AnnouncementMessagesEditor
                messages={form.announcementMessages}
                onChange={(next) => setField("announcementMessages", next)}
              />
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Trust marquee</h2>
              <TrustItemsEditor
                items={form.trustItems}
                onChange={(next) => setField("trustItems", next)}
              />
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Hero slider</h2>
              <HeroSlidesEditor
                slides={form.heroSlides}
                onChange={(next) => setField("heroSlides", next)}
                csrfToken={csrfToken}
              />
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
              <h2 className={sectionHeadingClass}>Signature ring spotlight</h2>
              <SignatureSpotlightEditor
                form={form}
                onChange={setField}
                csrfToken={csrfToken}
                rings={ringOptions}
              />
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>Product tabs</h2>
              <ProductTabsEditor
                tabs={form.productTabs}
                onChange={(next) => setField("productTabs", next)}
                rings={ringOptions}
              />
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
              <h2 className={sectionHeadingClass}>Make It Yours (engraving)</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
                Dark engraving preview shown on the home page. Visitors can type up to 20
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
              <h2 className={sectionHeadingClass}>Moments mosaic</h2>
              <MomentsMosaicEditor
                photos={form.momentsMosaic}
                onChange={(next) => setField("momentsMosaic", next)}
                csrfToken={csrfToken}
                rings={ringOptions}
              />
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>The Jerlia Way</h2>
              <JerliaWayEditor
                steps={form.jerliaWay}
                onChange={(next) => setField("jerliaWay", next)}
                csrfToken={csrfToken}
              />
            </section>

            <section className={sectionClass}>
              <h2 className={sectionHeadingClass}>FAQ accordion</h2>
              <FaqEditor faqs={form.faqs} onChange={(next) => setField("faqs", next)} />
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

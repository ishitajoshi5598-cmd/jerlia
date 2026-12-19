import type { AdminPairingOption } from "../../lib/adminApi";
import type {
  AnnouncementMessage,
  FaqItem,
  HeroSlide,
  HomeSettings,
  JerliaWayStep,
  MomentPhoto,
  ProductTabSetting,
  ProductTabSource,
  StyleValue,
} from "../../lib/homeApi";
import { Field, ImageUploadField, VideoUploadField, inputClass, labelClass } from "./AdminFormFields";

const STYLE_VALUES: { value: StyleValue; label: string }[] = [
  { value: "SOLITAIRE", label: "Solitaire" },
  { value: "HALO", label: "Halo" },
  { value: "VINTAGE", label: "Vintage" },
  { value: "BAND", label: "Band" },
  { value: "STACKABLE", label: "Stackable" },
];

const TAB_SOURCES: { value: ProductTabSource; label: string }[] = [
  { value: "NEWEST", label: "Newest active rings" },
  { value: "BEST_SELLERS", label: "Best sellers (badge, then featured)" },
  { value: "STYLE", label: "One style" },
  { value: "PICKS", label: "Hand-picked rings" },
  { value: "READY_TO_SHIP", label: "Ready to ship (in stock, not made to order)" },
];

function nextId(prefix: string, existing: string[]): string {
  const used = new Set(existing);
  let number = 1;
  while (used.has(`${prefix}-${number}`)) number += 1;
  return `${prefix}-${number}`;
}

function SmallButton({
  children,
  onClick,
  disabled = false,
  tone = "neutral",
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "neutral" | "danger";
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`inline-flex min-h-[44px] items-center border px-3 text-xs font-medium uppercase tracking-wideish transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        tone === "danger"
          ? "border-line bg-paper text-red-800 hover:border-red-800"
          : "border-line bg-paper text-ink-900 hover:border-gold"
      }`}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Announcement messages (1-3)                                         */
/* ------------------------------------------------------------------ */

export function AnnouncementMessagesEditor({
  messages,
  onChange,
}: {
  messages: AnnouncementMessage[];
  onChange: (next: AnnouncementMessage[]) => void;
}) {
  function update(id: string, patch: Partial<AnnouncementMessage>) {
    onChange(messages.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }
  function add() {
    if (messages.length >= 3) return;
    onChange([
      ...messages,
      { id: nextId("announcement", messages.map((item) => item.id)), text: "", linkLabel: null, linkUrl: null },
    ]);
  }
  function remove(id: string) {
    if (messages.length <= 1) return;
    onChange(messages.filter((item) => item.id !== id));
  }

  return (
    <div>
      <p className="mt-1 text-sm leading-6 text-ink-700">
        One to three messages rotate in the brass announcement bar above the hero, in linen text.
        Each message can link to a site page or an https:// URL.
      </p>
      <div className="mt-4 space-y-4">
        {messages.map((message, index) => (
          <div key={message.id} className="border border-line bg-paper p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500">
                Message {index + 1}
              </p>
              <SmallButton
                tone="danger"
                onClick={() => remove(message.id)}
                disabled={messages.length <= 1}
                ariaLabel={`Remove announcement message ${index + 1}`}
              >
                Remove
              </SmallButton>
            </div>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Field
                  id={`home-announcement-${message.id}-text`}
                  label="Message text"
                  value={message.text}
                  onChange={(value) => update(message.id, { text: value })}
                  maxLength={140}
                />
              </div>
              <Field
                id={`home-announcement-${message.id}-link-label`}
                label="Link label (optional)"
                value={message.linkLabel ?? ""}
                onChange={(value) => update(message.id, { linkLabel: value.trim() ? value : null })}
                maxLength={60}
              />
              <Field
                id={`home-announcement-${message.id}-link-url`}
                label="Link URL (optional)"
                value={message.linkUrl ?? ""}
                onChange={(value) => update(message.id, { linkUrl: value.trim() ? value : null })}
                maxLength={300}
                placeholder="/rings or https://..."
                helperText="Site paths starting with / or a full https:// URL."
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <SmallButton onClick={add} disabled={messages.length >= 3}>
          Add message ({messages.length}/3)
        </SmallButton>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero slides (1-3)                                                   */
/* ------------------------------------------------------------------ */

const focusXOptions = ["left", "center", "right"] as const;
const focusYOptions = ["top", "center", "bottom"] as const;

export function HeroSlidesEditor({
  slides,
  onChange,
  csrfToken,
}: {
  slides: HeroSlide[];
  onChange: (next: HeroSlide[]) => void;
  csrfToken: string | null;
}) {
  function update(id: string, patch: Partial<HeroSlide>) {
    onChange(slides.map((slide) => (slide.id === id ? { ...slide, ...patch } : slide)));
  }
  function add() {
    if (slides.length >= 3) return;
    onChange([
      ...slides,
      {
        id: nextId("hero", slides.map((slide) => slide.id)),
        imageUrl: null,
        videoUrl: null,
        posterUrl: null,
        focusX: "center",
        focusY: "center",
        label: "",
        headline: "",
        line: "",
        primaryCtaLabel: "Shop rings",
        primaryCtaUrl: "/rings",
        secondaryCtaLabel: "Size guide",
        secondaryCtaUrl: "/ring-size-guide",
      },
    ]);
  }
  function remove(id: string) {
    if (slides.length <= 1) return;
    onChange(slides.filter((slide) => slide.id !== id));
  }

  return (
    <div>
      <p className="mt-1 text-sm leading-6 text-ink-700">
        One to three arch-framed slides crossfade slowly with a gentle zoom. Each slide can use a
        photo or an MP4 video with a required poster image. The headline and short line are shown
        on the left beside the image. Visitors who prefer reduced motion see the first slide as a
        still image.
      </p>
      <div className="mt-4 space-y-6">
        {slides.map((slide, index) => (
          <div key={slide.id} className="border border-line bg-paper p-4 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500">
                Slide {index + 1}
              </p>
              <SmallButton
                tone="danger"
                onClick={() => remove(slide.id)}
                disabled={slides.length <= 1}
                ariaLabel={`Remove hero slide ${index + 1}`}
              >
                Remove slide
              </SmallButton>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Field
                id={`home-hero-slide-${slide.id}-label`}
                label="Eyebrow label"
                value={slide.label}
                onChange={(value) => update(slide.id, { label: value })}
                maxLength={60}
              />
              <Field
                id={`home-hero-slide-${slide.id}-headline`}
                label="Headline"
                value={slide.headline}
                onChange={(value) => update(slide.id, { headline: value })}
                maxLength={120}
              />
              <div className="md:col-span-2">
                <Field
                  id={`home-hero-slide-${slide.id}-line`}
                  label="Short line"
                  value={slide.line}
                  onChange={(value) => update(slide.id, { line: value })}
                  maxLength={300}
                  multiline
                  rows={2}
                />
              </div>
              <Field
                id={`home-hero-slide-${slide.id}-primary-label`}
                label="Primary button label"
                value={slide.primaryCtaLabel}
                onChange={(value) => update(slide.id, { primaryCtaLabel: value })}
                maxLength={40}
              />
              <Field
                id={`home-hero-slide-${slide.id}-primary-url`}
                label="Primary button link"
                value={slide.primaryCtaUrl ?? ""}
                onChange={(value) => update(slide.id, { primaryCtaUrl: value })}
                maxLength={300}
                placeholder="/rings"
              />
              <Field
                id={`home-hero-slide-${slide.id}-secondary-label`}
                label="Secondary button label"
                value={slide.secondaryCtaLabel}
                onChange={(value) => update(slide.id, { secondaryCtaLabel: value })}
                maxLength={40}
              />
              <Field
                id={`home-hero-slide-${slide.id}-secondary-url`}
                label="Secondary button link"
                value={slide.secondaryCtaUrl ?? ""}
                onChange={(value) => update(slide.id, { secondaryCtaUrl: value })}
                maxLength={300}
                placeholder="/ring-size-guide"
              />
            </div>
            <div className="mt-5 grid gap-6 md:grid-cols-2">
              <ImageUploadField
                id={`home-hero-slide-${slide.id}-image`}
                label="Slide image"
                value={slide.imageUrl}
                onChange={(url) => update(slide.id, { imageUrl: url })}
                csrfToken={csrfToken}
                helperText="Used when there is no video, and for reduced-motion visitors. JPG, PNG or WebP up to 5 MB."
              />
              <div className="space-y-5">
                <ImageUploadField
                  id={`home-hero-slide-${slide.id}-poster`}
                  label="Video poster image"
                  value={slide.posterUrl}
                  onChange={(url) => update(slide.id, { posterUrl: url })}
                  csrfToken={csrfToken}
                  helperText="Required whenever this slide has a video. Also shown to reduced-motion visitors."
                />
                <VideoUploadField
                  id={`home-hero-slide-${slide.id}-video`}
                  label="Slide video (optional)"
                  value={slide.videoUrl}
                  onChange={(url) => update(slide.id, { videoUrl: url })}
                  csrfToken={csrfToken}
                />
              </div>
            </div>
            <fieldset className="mt-5">
              <legend className={labelClass}>Image focus</legend>
              <div className="mt-2 grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor={`home-hero-slide-${slide.id}-focus-x`} className="block text-sm text-ink-700">
                    Horizontal
                  </label>
                  <select
                    id={`home-hero-slide-${slide.id}-focus-x`}
                    value={slide.focusX}
                    onChange={(event) =>
                      update(slide.id, { focusX: event.target.value as HeroSlide["focusX"] })
                    }
                    className={inputClass}
                  >
                    {focusXOptions.map((value) => (
                      <option key={value} value={value}>
                        {value[0].toUpperCase() + value.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={`home-hero-slide-${slide.id}-focus-y`} className="block text-sm text-ink-700">
                    Vertical
                  </label>
                  <select
                    id={`home-hero-slide-${slide.id}-focus-y`}
                    value={slide.focusY}
                    onChange={(event) =>
                      update(slide.id, { focusY: event.target.value as HeroSlide["focusY"] })
                    }
                    className={inputClass}
                  >
                    {focusYOptions.map((value) => (
                      <option key={value} value={value}>
                        {value[0].toUpperCase() + value.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </fieldset>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <SmallButton onClick={add} disabled={slides.length >= 3}>
          Add slide ({slides.length}/3)
        </SmallButton>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trust marquee (1-6)                                                 */
/* ------------------------------------------------------------------ */

export function TrustItemsEditor({
  items,
  onChange,
}: {
  items: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div>
      <p className="mt-1 text-sm leading-6 text-ink-700">
        Short statements shown in the olive-night trust ribbon marquee below the hero, in
        lime-gold text. Use one to six items; keep them factual and specific to Jerlia.
      </p>
      <div className="mt-4 space-y-3">
        {items.map((item, index) => (
          <div key={index} className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <Field
                id={`home-trust-item-${index}`}
                label={`Trust item ${index + 1}`}
                value={item}
                onChange={(value) => onChange(items.map((entry, i) => (i === index ? value : entry)))}
                maxLength={80}
              />
            </div>
            <SmallButton
              tone="danger"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
              disabled={items.length <= 1}
              ariaLabel={`Remove trust item ${index + 1}`}
            >
              Remove
            </SmallButton>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <SmallButton onClick={() => onChange([...items, ""])} disabled={items.length >= 6}>
          Add trust item ({items.length}/6)
        </SmallButton>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Signature ring spotlight                                            */
/* ------------------------------------------------------------------ */

export function SignatureSpotlightEditor({
  form,
  onChange,
  csrfToken,
  rings,
}: {
  form: HomeSettings;
  onChange: <K extends keyof HomeSettings>(key: K, value: HomeSettings[K]) => void;
  csrfToken: string | null;
  rings: AdminPairingOption[];
}) {
  return (
    <div>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
        The sapphire spotlight shown after Shop by style. Choose an active ring (or leave
        automatic to use the featured or newest active ring), then upload an optional portrait
        photo. The price is always calculated from the ring&apos;s own price.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="home-signature-product" className={labelClass}>
            Signature ring
          </label>
          <select
            id="home-signature-product"
            value={form.signatureProductId === null ? "" : String(form.signatureProductId)}
            onChange={(event) =>
              onChange(
                "signatureProductId",
                event.target.value ? Number(event.target.value) : null
              )
            }
            className={inputClass}
          >
            <option value="">Automatic (featured, then newest active ring)</option>
            {rings.map((ring) => (
              <option key={ring.id} value={ring.id}>
                {ring.name}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-ink-500">
            Only active rings can be chosen. Inactive rings are rejected on save.
          </p>
        </div>
        <Field
          id="home-signature-label"
          label="Gold label"
          value={form.signatureLabel}
          onChange={(value) => onChange("signatureLabel", value)}
          maxLength={60}
        />
        <div className="md:col-span-2">
          <Field
            id="home-signature-story"
            label="Two-line story"
            value={form.signatureStory}
            onChange={(value) => onChange("signatureStory", value)}
            maxLength={300}
            multiline
            rows={3}
            helperText="Around two short lines (up to 300 characters). Shown in italic serif."
          />
        </div>
        <Field
          id="home-signature-cta"
          label="Button label"
          value={form.signatureCtaLabel}
          onChange={(value) => onChange("signatureCtaLabel", value)}
          maxLength={40}
        />
      </div>
      <div className="mt-5 max-w-xl">
        <ImageUploadField
          id="home-signature-image"
          label="Spotlight photo (optional)"
          value={form.signatureImageUrl}
          onChange={(url) => onChange("signatureImageUrl", url)}
          csrfToken={csrfToken}
          emptyText="No photo uploaded yet - the ring's own photo is used."
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Product tabs (1-4)                                                  */
/* ------------------------------------------------------------------ */

export function ProductTabsEditor({
  tabs,
  onChange,
  rings,
}: {
  tabs: ProductTabSetting[];
  onChange: (next: ProductTabSetting[]) => void;
  rings: AdminPairingOption[];
}) {
  function update(id: string, patch: Partial<ProductTabSetting>) {
    onChange(tabs.map((tab) => (tab.id === id ? { ...tab, ...patch } : tab)));
  }
  function add() {
    if (tabs.length >= 4) return;
    onChange([
      ...tabs,
      {
        id: nextId("tab", tabs.map((tab) => tab.id)),
        label: "",
        source: "NEWEST",
        style: null,
        productIds: [],
      },
    ]);
  }
  function remove(id: string) {
    if (tabs.length <= 1) return;
    onChange(tabs.filter((tab) => tab.id !== id));
  }
  function togglePick(tab: ProductTabSetting, productId: number, checked: boolean) {
    const next = checked
      ? Array.from(new Set([...tab.productIds, productId]))
      : tab.productIds.filter((id) => id !== productId);
    update(tab.id, { productIds: next });
  }

  return (
    <div>
      <p className="mt-1 text-sm leading-6 text-ink-700">
        One to four labelled tabs in the &ldquo;The collection&rdquo; product row. Each tab shows up
        to eight active rings: newest, best sellers, a style filter, hand-picked rings, or ready
        to ship rings.
      </p>
      <div className="mt-4 space-y-5">
        {tabs.map((tab, index) => (
          <div key={tab.id} className="border border-line bg-paper p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-[220px] flex-1">
                <Field
                  id={`home-tab-${tab.id}-label`}
                  label={`Tab ${index + 1} label`}
                  value={tab.label}
                  onChange={(value) => update(tab.id, { label: value })}
                  maxLength={40}
                  placeholder="e.g. New in"
                />
              </div>
              <SmallButton
                tone="danger"
                onClick={() => remove(tab.id)}
                disabled={tabs.length <= 1}
                ariaLabel={`Remove product tab ${index + 1}`}
              >
                Remove tab
              </SmallButton>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor={`home-tab-${tab.id}-source`} className={labelClass}>
                  Products come from
                </label>
                <select
                  id={`home-tab-${tab.id}-source`}
                  value={tab.source}
                  onChange={(event) => {
                    const source = event.target.value as ProductTabSource;
                    update(tab.id, {
                      source,
                      style: source === "STYLE" ? (tab.style ?? "SOLITAIRE") : null,
                    });
                  }}
                  className={inputClass}
                >
                  {TAB_SOURCES.map((source) => (
                    <option key={source.value} value={source.value}>
                      {source.label}
                    </option>
                  ))}
                </select>
              </div>
              {tab.source === "STYLE" ? (
                <div>
                  <label htmlFor={`home-tab-${tab.id}-style`} className={labelClass}>
                    Style
                  </label>
                  <select
                    id={`home-tab-${tab.id}-style`}
                    value={tab.style ?? "SOLITAIRE"}
                    onChange={(event) =>
                      update(tab.id, { style: event.target.value as StyleValue })
                    }
                    className={inputClass}
                  >
                    {STYLE_VALUES.map((style) => (
                      <option key={style.value} value={style.value}>
                        {style.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
            {tab.source === "PICKS" ? (
              <fieldset className="mt-4">
                <legend className={labelClass}>
                  Hand-picked rings ({tab.productIds.length} chosen, up to 24)
                </legend>
                <div className="mt-2 max-h-64 overflow-y-auto border border-line bg-ivory-50 p-2">
                  {rings.map((ring) => {
                    const checked = tab.productIds.includes(ring.id);
                    return (
                      <label
                        key={ring.id}
                        className="flex min-h-[44px] cursor-pointer items-center gap-3 px-2 text-sm text-ink-900"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!checked && tab.productIds.length >= 24}
                          onChange={(event) => togglePick(tab, ring.id, event.target.checked)}
                          className="h-4 w-4 accent-sapphire"
                        />
                        <span>{ring.name}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs text-ink-500">
                  Hand-picked tabs need at least one ring. Inactive rings are rejected on save.
                </p>
              </fieldset>
            ) : null}
          </div>
        ))}
      </div>
      <div className="mt-4">
        <SmallButton onClick={add} disabled={tabs.length >= 4}>
          Add tab ({tabs.length}/4)
        </SmallButton>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Moments mosaic (up to 5 photos)                                     */
/* ------------------------------------------------------------------ */

export function MomentsMosaicEditor({
  photos,
  onChange,
  csrfToken,
  rings,
}: {
  photos: MomentPhoto[];
  onChange: (next: MomentPhoto[]) => void;
  csrfToken: string | null;
  rings: AdminPairingOption[];
}) {
  const ringLinks = new Map(rings.map((ring) => [`/rings/${ring.slug}`, ring.name]));
  function update(id: string, patch: Partial<MomentPhoto>) {
    onChange(photos.map((photo) => (photo.id === id ? { ...photo, ...patch } : photo)));
  }
  function add() {
    if (photos.length >= 5) return;
    onChange([
      ...photos,
      { id: nextId("moment", photos.map((photo) => photo.id)), imageUrl: null, linkUrl: null, alt: "" },
    ]);
  }
  function remove(id: string) {
    onChange(photos.filter((photo) => photo.id !== id));
  }

  return (
    <div>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
        Up to five lifestyle photos in the asymmetric &ldquo;Moments worth keeping&rdquo; mosaic. The
        section stays hidden until at least three photos have images. Link any photo to a ring
        page (optional).
      </p>
      <div className="mt-4 space-y-4">
        {photos.map((photo, index) => {
          const linkValue = photo.linkUrl ?? "";
          const hasCustomLink = linkValue !== "" && !ringLinks.has(linkValue);
          return (
            <div key={photo.id} className="border border-line bg-paper p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500">
                  Photo {index + 1}
                </p>
                <SmallButton
                  tone="danger"
                  onClick={() => remove(photo.id)}
                  ariaLabel={`Remove moment photo ${index + 1}`}
                >
                  Remove
                </SmallButton>
              </div>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <ImageUploadField
                  id={`home-moment-${photo.id}-image`}
                  label="Photo"
                  value={photo.imageUrl}
                  onChange={(url) => update(photo.id, { imageUrl: url })}
                  csrfToken={csrfToken}
                />
                <div className="space-y-4">
                  <div>
                    <label htmlFor={`home-moment-${photo.id}-link`} className={labelClass}>
                      Product link (optional)
                    </label>
                    <select
                      id={`home-moment-${photo.id}-link`}
                      value={linkValue}
                      onChange={(event) =>
                        update(photo.id, { linkUrl: event.target.value || null })
                      }
                      className={inputClass}
                    >
                      <option value="">No link</option>
                      {hasCustomLink ? (
                        <option value={linkValue}>Custom: {linkValue}</option>
                      ) : null}
                      {rings.map((ring) => (
                        <option key={ring.id} value={`/rings/${ring.slug}`}>
                          {ring.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Field
                    id={`home-moment-${photo.id}-alt`}
                    label="Alt text (optional)"
                    value={photo.alt}
                    onChange={(value) => update(photo.id, { alt: value })}
                    maxLength={120}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {photos.length === 0 ? (
        <p className="mt-4 border border-line bg-ivory-50 p-4 text-sm text-ink-700">
          No photos added yet. Upload at least three to show the mosaic on the home page.
        </p>
      ) : null}
      <div className="mt-4">
        <SmallButton onClick={add} disabled={photos.length >= 5}>
          Add photo ({photos.length}/5)
        </SmallButton>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The Jerlia Way (exactly 4 steps)                                    */
/* ------------------------------------------------------------------ */

export function JerliaWayEditor({
  steps,
  onChange,
  csrfToken,
}: {
  steps: JerliaWayStep[];
  onChange: (next: JerliaWayStep[]) => void;
  csrfToken: string | null;
}) {
  function update(id: string, patch: Partial<JerliaWayStep>) {
    onChange(steps.map((step) => (step.id === id ? { ...step, ...patch } : step)));
  }
  return (
    <div>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
        Exactly four numbered steps shown in the atelier story row after Shop by style. Use{" "}
        {"{dispatchDays}"} in the step text if you want the ring&apos;s dispatch days substituted
        automatically. Step photos are optional and fall back to a parchment arch placeholder.
      </p>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        {steps.map((step, index) => (
          <div key={step.id} className="border border-line bg-paper p-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500">
              Step {index + 1}
            </p>
            <div className="mt-3 space-y-4">
              <Field
                id={`home-jerlia-step-${step.id}-title`}
                label="Title"
                value={step.title}
                onChange={(value) => update(step.id, { title: value })}
                maxLength={80}
              />
              <Field
                id={`home-jerlia-step-${step.id}-text`}
                label="Text"
                value={step.text}
                onChange={(value) => update(step.id, { text: value })}
                maxLength={240}
                multiline
                rows={3}
              />
              <ImageUploadField
                id={`home-jerlia-step-${step.id}-image`}
                label="Step photo (optional)"
                value={step.imageUrl}
                onChange={(url) => update(step.id, { imageUrl: url })}
                csrfToken={csrfToken}
                emptyText="No photo uploaded yet - a parchment arch placeholder is shown."
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ items (1-8)                                                     */
/* ------------------------------------------------------------------ */

export function FaqEditor({
  faqs,
  onChange,
}: {
  faqs: FaqItem[];
  onChange: (next: FaqItem[]) => void;
}) {
  function update(id: string, patch: Partial<FaqItem>) {
    onChange(faqs.map((faq) => (faq.id === id ? { ...faq, ...patch } : faq)));
  }
  function add() {
    if (faqs.length >= 8) return;
    onChange([...faqs, { id: nextId("faq", faqs.map((faq) => faq.id)), question: "", answer: "" }]);
  }
  function remove(id: string) {
    if (faqs.length <= 1) return;
    onChange(faqs.filter((faq) => faq.id !== id));
  }

  return (
    <div>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-700">
        One to eight questions in the accordion beside the ring education cards under &ldquo;Know
        before you say yes&rdquo;. Use {"{dispatchDays}"} in an answer to insert the lead time. Keep
        answers factual and specific to Jerlia; do not invent warranties or return promises.
      </p>
      <div className="mt-4 space-y-4">
        {faqs.map((faq, index) => (
          <div key={faq.id} className="border border-line bg-paper p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500">
                Question {index + 1}
              </p>
              <SmallButton
                tone="danger"
                onClick={() => remove(faq.id)}
                disabled={faqs.length <= 1}
                ariaLabel={`Remove FAQ item ${index + 1}`}
              >
                Remove
              </SmallButton>
            </div>
            <div className="mt-3 space-y-4">
              <Field
                id={`home-faq-${faq.id}-question`}
                label="Question"
                value={faq.question}
                onChange={(value) => update(faq.id, { question: value })}
                maxLength={160}
              />
              <Field
                id={`home-faq-${faq.id}-answer`}
                label="Answer"
                value={faq.answer}
                onChange={(value) => update(faq.id, { answer: value })}
                maxLength={600}
                multiline
                rows={4}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <SmallButton onClick={add} disabled={faqs.length >= 8}>
          Add question ({faqs.length}/8)
        </SmallButton>
      </div>
    </div>
  );
}

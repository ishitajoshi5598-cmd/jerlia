import { useEffect, useState } from "react";
import { Link } from "react-router";
import { API_BASE } from "../lib/apiBase";
import {
  CARAT_OPTIONS,
  labelForMetal,
  labelForShape,
  metalSwatchBackground,
  type CaratValue,
} from "../lib/catalog";
import { ENGRAVING_MAX_LENGTH, validateEngravingInput } from "../lib/engraving";
import { formatPriceCents } from "../lib/format";
import type { HomeSettings, PublicBudgetTile } from "../lib/homeApi";
import type { PublicRingPageSections } from "../lib/ringPageTypes";
import type { Product } from "../lib/types";
import { useReveal } from "../lib/useReveal";
import { PromiseSection, TimelineSection } from "./RingPageSections";
import { ShapeIcon } from "./ShapeIcon";

const DEFAULT_PREVIEW_IMAGE = "/images/rings/aurora-solitaire-diamond-ring-1.svg";
const BUILDER_METALS = ["YELLOW_GOLD", "WHITE_GOLD", "ROSE_GOLD"] as const;
type BuilderMetal = (typeof BUILDER_METALS)[number];

type ProductsResponse = {
  items?: Product[];
  total?: number;
};

type PreviewState = {
  url: string;
  alt: string;
  previousUrl: string | null;
  key: number;
};

/**
 * Home page ring builder: choose shape, metal and carat, then see the live
 * match count and a preview of the first matching active ring.
 */
export function CreateYourRingSection({
  settings,
  shapes,
}: {
  settings: HomeSettings;
  shapes: string[];
}) {
  const reveal = useReveal<HTMLDivElement>();
  const [shape, setShape] = useState(() => shapes[0] ?? "");
  const [metal, setMetal] = useState<BuilderMetal>("YELLOW_GOLD");
  const [carat, setCarat] = useState<CaratValue>("1ct");
  const [count, setCount] = useState<number | null>(null);
  const [countLoading, setCountLoading] = useState(true);
  const [preview, setPreview] = useState<PreviewState>({
    url: DEFAULT_PREVIEW_IMAGE,
    alt: "Jerlia ring preview",
    previousUrl: null,
    key: 0,
  });

  const activeShape = shape && shapes.includes(shape) ? shape : shapes[0] ?? "";

  useEffect(() => {
    if (!activeShape) return;
    const controller = new AbortController();
    setCountLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const query = new URLSearchParams({
          shape: activeShape,
          metal,
          limit: "1",
        });
        const res = await fetch(`${API_BASE}/api/products?${query.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Unable to check ring availability.");
        const json = (await res.json()) as ProductsResponse;
        if (controller.signal.aborted) return;
        const items = Array.isArray(json.items) ? json.items : [];
        const total = typeof json.total === "number" ? json.total : items.length;
        const first = items[0];
        const mainImage = first?.images?.length
          ? [...first.images].sort((a, b) => a.sortOrder - b.sortOrder)[0]
          : null;
        const url = mainImage?.url || DEFAULT_PREVIEW_IMAGE;
        const alt = first?.name || "Jerlia ring preview";
        setCount(total);
        setCountLoading(false);
        setPreview((prev) =>
          prev.url === url
            ? prev.alt === alt
              ? prev
              : { ...prev, alt }
            : { url, alt, previousUrl: prev.url, key: prev.key + 1 }
        );
      } catch {
        if (controller.signal.aborted) return;
        setCount(null);
        setCountLoading(false);
        setPreview((prev) =>
          prev.url === DEFAULT_PREVIEW_IMAGE
            ? prev
            : {
                url: DEFAULT_PREVIEW_IMAGE,
                alt: "Jerlia ring preview",
                previousUrl: prev.url,
                key: prev.key + 1,
              }
        );
      }
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [activeShape, metal]);

  if (shapes.length === 0) return null;

  const builderHref = `/rings?${new URLSearchParams({
    shape: activeShape,
    metal,
    carat,
  }).toString()}`;

  const countText = countLoading
    ? "Checking rings..."
    : count === null
      ? "Ring availability is temporarily unavailable."
      : `${count} ${count === 1 ? "ring matches" : "rings match"} your choices`;

  return (
    <section className="bg-paper py-16 md:py-24" aria-labelledby="create-ring-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="max-w-3xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-gold">
            {settings.createRingLabel}
          </p>
          <h2
            id="create-ring-heading"
            className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
          >
            {settings.createRingHeading}
          </h2>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start lg:gap-14">
          <div className="min-w-0">
            <ol className="grid gap-8 md:grid-cols-3 md:gap-6">
              <li className="min-w-0">
                <p className="flex items-baseline gap-2">
                  <span className="text-[11px] tabular-nums text-ink-500">01</span>
                  <span className="font-serif text-2xl font-medium leading-tight text-ink-900">
                    Shape
                  </span>
                </p>
                <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Choose a shape">
                  {shapes.map((shapeValue) => {
                    const selected = activeShape === shapeValue;
                    return (
                      <button
                        key={shapeValue}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setShape(shapeValue)}
                        className={`inline-flex min-h-[48px] items-center gap-2 border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          selected
                            ? "border-ink-900 bg-ink-900 text-white"
                            : "border-line bg-paper text-ink-700 hover:border-ink-900 hover:text-ink-900"
                        }`}
                      >
                        <ShapeIcon shape={shapeValue} className="h-5 w-5 shrink-0" />
                        <span>{labelForShape(shapeValue)}</span>
                      </button>
                    );
                  })}
                </div>
              </li>

              <li className="min-w-0">
                <p className="flex items-baseline gap-2">
                  <span className="text-[11px] tabular-nums text-ink-500">02</span>
                  <span className="font-serif text-2xl font-medium leading-tight text-ink-900">
                    Metal
                  </span>
                </p>
                <div className="mt-4 grid gap-2" role="group" aria-label="Choose a metal">
                  {BUILDER_METALS.map((metalValue) => {
                    const selected = metal === metalValue;
                    return (
                      <button
                        key={metalValue}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setMetal(metalValue)}
                        className={`flex min-h-[48px] w-full items-center gap-3 border px-3 py-2 text-left text-sm transition-colors ${
                          selected
                            ? "border-ink-900 bg-ivory-50 font-medium text-ink-900"
                            : "border-line bg-paper text-ink-700 hover:border-ink-900"
                        }`}
                      >
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line p-[3px]"
                          aria-hidden="true"
                        >
                          <span
                            className="block h-full w-full rounded-full"
                            style={{ background: metalSwatchBackground(metalValue) }}
                          />
                        </span>
                        <span>{labelForMetal(metalValue)}</span>
                      </button>
                    );
                  })}
                </div>
              </li>

              <li className="min-w-0">
                <p className="flex items-baseline gap-2">
                  <span className="text-[11px] tabular-nums text-ink-500">03</span>
                  <span className="font-serif text-2xl font-medium leading-tight text-ink-900">
                    Carat
                  </span>
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Choose a carat">
                  {CARAT_OPTIONS.map((caratValue) => {
                    const selected = carat === caratValue;
                    return (
                      <button
                        key={caratValue}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setCarat(caratValue)}
                        className={`min-h-[48px] border px-3 py-2 text-sm font-medium transition-colors ${
                          selected
                            ? "border-ink-900 bg-ink-900 text-white"
                            : "border-line bg-paper text-ink-700 hover:border-ink-900"
                        }`}
                      >
                        {caratValue}
                      </button>
                    );
                  })}
                </div>
              </li>
            </ol>

            <div className="mt-9 border-t border-line pt-6">
              <p
                className="min-h-[1.5rem] text-sm leading-6 text-ink-700"
                role="status"
                aria-live="polite"
              >
                {countText}
              </p>
              <div className="mt-5">
                <Link
                  to={builderHref}
                  className="btn-primary w-full sm:w-auto"
                >
                  {settings.createRingCtaLabel}
                </Link>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="relative aspect-square w-full overflow-hidden border border-line bg-ivory-50">
              {preview.previousUrl && preview.previousUrl !== preview.url ? (
                <img
                  src={preview.previousUrl}
                  alt=""
                  width={900}
                  height={900}
                  loading="lazy"
                  decoding="async"
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : null}
              <img
                key={preview.key}
                src={preview.url}
                alt={preview.alt}
                width={900}
                height={900}
                loading="lazy"
                decoding="async"
                className="home-preview-fade relative h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Shop by budget tiles computed on the server from active ring prices. */
export function BudgetSection({ tiles }: { tiles: PublicBudgetTile[] }) {
  const reveal = useReveal<HTMLDivElement>();
  if (tiles.length === 0) return null;
  const gridColsClass =
    tiles.length === 1 ? "sm:grid-cols-1" : tiles.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3";

  return (
    <section className="bg-ivory-50 py-16 md:py-24" aria-labelledby="budget-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-gold">By budget</p>
          <h2
            id="budget-heading"
            className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
          >
            Find your ring by budget
          </h2>
        </div>

        <ul className={`mt-10 grid gap-px border-y border-line bg-line ${gridColsClass}`}>
          {tiles.map((tile) => (
            <li key={tile.id} className="min-w-0 bg-paper">
              <Link
                to={tile.href}
                className="group flex h-full min-h-[148px] flex-col justify-between gap-6 p-6 transition-colors hover:bg-ivory-50 sm:p-7"
              >
                <span className="block">
                  <span className="block font-serif text-2xl font-medium leading-tight text-ink-900 md:text-3xl">
                    {tile.label}
                  </span>
                  <span className="mt-2 block text-sm text-ink-600">
                    {tile.count} {tile.count === 1 ? "ring" : "rings"}
                  </span>
                </span>
                <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-ink-900">
                  Shop now
                  <span
                    aria-hidden="true"
                    className="transition-transform group-hover:translate-x-1"
                  >
                    &rarr;
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Home page Journey + Promise block. Reuses the ring page sections and the
 * same StoreSettings.ringPageSections payload (made-to-order timeline).
 */
export function JourneyPromiseSection({ sections }: { sections: PublicRingPageSections }) {
  return (
    <>
      {sections.promise ? (
        <section className="bg-ivory-50 py-16 md:py-24" aria-label="The Jerlia promise">
          <div className="container-page">
            <PromiseSection promise={sections.promise} embedded />
          </div>
        </section>
      ) : null}
      <section className="bg-paper py-16 md:py-24" aria-label="How your ring reaches you">
        <div className="container-page">
          <TimelineSection
            timeline={sections.timeline}
            madeToOrder={true}
            dispatchDays={sections.timeline.defaultDispatchDays}
            embedded
          />
        </div>
      </section>
    </>
  );
}

/** Home page live engraving preview. Typed text stays local and is never sent or saved. */
export function EngravingSection({
  settings,
  engravingPriceCents,
}: {
  settings: HomeSettings;
  engravingPriceCents: number | null;
}) {
  const reveal = useReveal<HTMLDivElement>();
  const [text, setText] = useState("");
  const validation = validateEngravingInput(text);
  const trimmed = text.trim();
  const previewText = trimmed.length > 0 ? trimmed : "J & A 2027";
  const placeholderPreview = trimmed.length === 0;
  const previewFontSize =
    previewText.length > 16 ? 22 : previewText.length > 12 ? 25 : previewText.length > 8 ? 29 : 34;
  const priceLabel =
    engravingPriceCents === null
      ? "..."
      : engravingPriceCents > 0
        ? formatPriceCents(engravingPriceCents)
        : "Free";

  return (
    <section className="bg-ink-900 py-16 text-white md:py-24" aria-labelledby="engraving-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-16">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-gold">
              {settings.engravingLabel}
            </p>
            <h2
              id="engraving-heading"
              className="mt-3 max-w-xl font-serif text-4xl font-medium leading-[1.05] text-white md:text-5xl"
            >
              {settings.engravingHeading}
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-7 text-white/75">
              {settings.engravingLine}
            </p>

            <div className="mt-8 max-w-md">
              <label
                htmlFor="home-engraving-input"
                className="block text-[11px] font-medium uppercase tracking-[0.16em] text-white/70"
              >
                Your engraving
              </label>
              <input
                id="home-engraving-input"
                type="text"
                value={text}
                maxLength={ENGRAVING_MAX_LENGTH}
                onChange={(event) => setText(event.target.value)}
                placeholder="J & A 2027"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={validation.invalid}
                aria-describedby={`home-engraving-guidance home-engraving-count${
                  validation.invalid ? " home-engraving-error" : ""
                }`}
                className={`mt-2 min-h-[48px] w-full border bg-transparent px-4 py-3 font-serif text-xl text-white placeholder:text-white/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ivory-50 ${
                  validation.invalid ? "border-red-300" : "border-white/30"
                }`}
              />
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-white/65">
                <span id="home-engraving-guidance">
                  Letters, numbers, spaces and basic punctuation.
                </span>
                <span
                  id="home-engraving-count"
                  className="tabular-nums"
                  aria-live="polite"
                >
                  {text.length}/{ENGRAVING_MAX_LENGTH}
                </span>
              </div>
              <div className="min-h-[1.75rem]">
                {validation.invalid ? (
                  <p id="home-engraving-error" className="mt-1.5 text-sm text-red-200" role="alert">
                    Use letters, numbers, spaces and basic punctuation only.
                  </p>
                ) : null}
              </div>
            </div>

            <p className="mt-3 text-sm text-white/80">
              Engraving: <span className="font-semibold text-white">{priceLabel}</span>
            </p>

            <div className="mt-6">
              <Link
                to="/rings"
                className="inline-flex min-h-[48px] items-center justify-center bg-white px-7 py-3 text-xs font-medium uppercase tracking-[0.16em] text-ink-900 transition-colors hover:bg-ivory-50 focus-visible:outline-white"
              >
                {settings.engravingCtaLabel}
              </Link>
            </div>
          </div>

          <div className="min-w-0">
            <svg
              viewBox="0 0 520 300"
              role="img"
              aria-label={
                placeholderPreview
                  ? "Ring engraving preview showing the placeholder J & A 2027"
                  : `Ring engraving preview: ${previewText}`
              }
              className="mx-auto h-auto w-full max-w-[560px]"
            >
              <defs>
                <linearGradient id="home-engraving-band" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f8e8c4" />
                  <stop offset="35%" stopColor="#d9b677" />
                  <stop offset="70%" stopColor="#b8955a" />
                  <stop offset="100%" stopColor="#8d6b3c" />
                </linearGradient>
                <linearGradient id="home-engraving-gold" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#f7e7c1" />
                  <stop offset="55%" stopColor="#d8b577" />
                  <stop offset="100%" stopColor="#b08c52" />
                </linearGradient>
                <path id="home-engraving-arc" d="M 118 168 Q 260 66 402 168" fill="none" />
              </defs>
              <ellipse
                cx="260"
                cy="160"
                rx="208"
                ry="116"
                fill="none"
                stroke="url(#home-engraving-band)"
                strokeWidth="36"
              />
              <ellipse
                cx="260"
                cy="160"
                rx="225"
                ry="133"
                fill="none"
                stroke="rgba(255,255,255,0.35)"
                strokeWidth="1"
              />
              <ellipse
                cx="260"
                cy="160"
                rx="191"
                ry="99"
                fill="none"
                stroke="rgba(0,0,0,0.4)"
                strokeWidth="1.2"
              />
              <text
                fill="url(#home-engraving-gold)"
                fontFamily="'Cormorant Garamond', Georgia, serif"
                fontSize={previewFontSize}
                fontWeight="500"
                letterSpacing="1.2"
                textAnchor="middle"
                opacity={placeholderPreview ? 0.72 : 1}
              >
                <textPath href="#home-engraving-arc" startOffset="50%">
                  {previewText}
                </textPath>
              </text>
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Gift guide split: image left when uploaded, links right. */
export function GiftGuideSection({ settings }: { settings: HomeSettings }) {
  const reveal = useReveal<HTMLDivElement>();
  const hasImage = Boolean(settings.giftGuideImageUrl);
  const links = settings.giftGuideLinks.slice(0, 3);

  return (
    <section className="bg-paper py-16 md:py-24" aria-labelledby="gift-guide-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div
          className={`grid items-center gap-10 md:gap-14 ${
            hasImage ? "md:grid-cols-12" : ""
          }`}
        >
          {hasImage ? (
            <div className="min-w-0 md:col-span-6">
              <div className="aspect-[4/5] overflow-hidden bg-ivory-100">
                <img
                  src={settings.giftGuideImageUrl ?? ""}
                  alt={settings.giftGuideHeading}
                  width={1000}
                  height={1250}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          ) : null}

          <div className={`min-w-0 ${hasImage ? "md:col-span-6" : "max-w-3xl"}`}>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-gold">
              {settings.giftGuideLabel}
            </p>
            <h2
              id="gift-guide-heading"
              className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
            >
              {settings.giftGuideHeading}
            </h2>

            <ul className="mt-8 border-y border-line">
              {links.map((link) => {
                const rowClass =
                  "group flex min-h-[72px] items-start justify-between gap-6 border-b border-line py-5 last:border-b-0 transition-colors hover:bg-ivory-50 focus-visible:outline-offset-[-2px]";
                const inner = (
                  <>
                    <span className="min-w-0">
                      <span className="block font-serif text-2xl font-medium leading-tight text-ink-900">
                        {link.title}
                      </span>
                      <span className="mt-1.5 block text-sm leading-6 text-ink-600">
                        {link.text}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="mt-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center text-lg text-gold transition-transform group-hover:translate-x-1"
                    >
                      &rarr;
                    </span>
                  </>
                );
                return (
                  <li key={link.id}>
                    {link.url.startsWith("/") ? (
                      <Link to={link.url} className={rowClass}>
                        {inner}
                      </Link>
                    ) : (
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={rowClass}
                      >
                        {inner}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

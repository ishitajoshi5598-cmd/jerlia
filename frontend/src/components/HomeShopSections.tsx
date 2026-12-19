import { useState } from "react";
import { Link } from "react-router";
import { ENGRAVING_MAX_LENGTH, validateEngravingInput } from "../lib/engraving";
import { formatPriceCents } from "../lib/format";
import type { HomeSettings, PublicBudgetTile } from "../lib/homeApi";
import { useReveal } from "../lib/useReveal";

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
          <p className="label-gold">By budget</p>
          <h2
            id="budget-heading"
            className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ink-900 md:text-5xl"
          >
            Find your ring by <em className="font-accent italic">budget</em>
          </h2>
        </div>

        <ul className={`mt-10 grid gap-4 border-y border-line py-6 ${gridColsClass}`}>
          {tiles.map((tile) => (
            <li key={tile.id} className="min-w-0">
              <Link
                to={tile.href}
                className="group flex h-full min-h-[148px] flex-col justify-between gap-6 border border-gold/30 bg-pearl p-6 transition-colors hover:border-gold sm:p-7"
              >
                <span className="block">
                  <span className="block font-display text-2xl font-medium leading-tight text-ink-900 md:text-3xl">
                    {tile.label}
                  </span>
                  <span className="mt-2 block text-sm text-ink-600">
                    {tile.count} {tile.count === 1 ? "ring" : "rings"}
                  </span>
                </span>
                <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-gold-ink">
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

/** 10. Home page live engraving preview on sapphire with a gold band.
 * Typed text stays local and is never sent or saved. */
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
    <section
      id="engraving"
      className="grain-sapphire relative isolate scroll-mt-[116px] overflow-hidden bg-sapphire py-16 text-pearl md:scroll-mt-[132px] md:py-24 lg:scroll-mt-24"
      aria-labelledby="engraving-heading"
    >
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-16">
          <div className="min-w-0">
            <p className="label-gold text-gold-soft">{settings.engravingLabel}</p>
            <h2
              id="engraving-heading"
              className="mt-3 max-w-xl font-display text-4xl font-medium leading-[1.04] text-ivory-50 md:text-5xl"
            >
              {settings.engravingHeading}
            </h2>
            <p className="mt-4 max-w-lg font-accent text-xl italic leading-8 text-pearl/80">
              {settings.engravingLine}
            </p>

            <div className="mt-8 max-w-md">
              <label
                htmlFor="home-engraving-input"
                className="block text-[11px] font-medium uppercase tracking-[0.2em] text-gold-soft"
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
                className={`mt-2 min-h-[48px] w-full border bg-sapphire-deep/50 px-4 py-3 font-display text-xl text-ivory-50 placeholder:text-pearl/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                  validation.invalid ? "border-red-300" : "border-gold/40"
                }`}
              />
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-pearl/65">
                <span id="home-engraving-guidance">
                  Letters, numbers, spaces and basic punctuation.
                </span>
                <span id="home-engraving-count" className="tabular-nums" aria-live="polite">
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

            <p className="mt-3 text-sm text-pearl/80">
              Engraving: <span className="font-medium text-gold-soft">{priceLabel}</span>
            </p>

            <div className="mt-6">
              <Link to="/rings" className="btn-primary btn-on-dark border-gold-soft/60">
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
              className="mx-auto h-auto w-full max-w-[560px] drop-shadow-[0_18px_40px_rgba(8,17,42,0.55)]"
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
                stroke="rgba(228,211,168,0.35)"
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

/** 11. Gift guide split: image left when uploaded, links right. */
export function GiftGuideSection({ settings }: { settings: HomeSettings }) {
  const reveal = useReveal<HTMLDivElement>();
  const hasImage = Boolean(settings.giftGuideImageUrl);
  const links = settings.giftGuideLinks.slice(0, 3);

  return (
    <section
      id="gift-guide"
      className="scroll-mt-[116px] bg-ivory-50 py-16 md:scroll-mt-[132px] md:py-24 lg:scroll-mt-24"
      aria-labelledby="gift-guide-heading"
    >
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div
          className={`grid items-center gap-10 md:gap-14 ${hasImage ? "md:grid-cols-12" : ""}`}
        >
          {hasImage ? (
            <div className="min-w-0 md:col-span-6">
              <div className="relative aspect-[4/5] overflow-hidden border border-gold/25 bg-pearl">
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
            <p className="label-gold">{settings.giftGuideLabel}</p>
            <h2
              id="gift-guide-heading"
              className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ink-900 md:text-5xl"
            >
              {settings.giftGuideHeading}
            </h2>
            <div className="mt-5 h-px w-14 bg-gold" aria-hidden="true" />

            <ul className="mt-8 border-t border-gold/30">
              {links.map((link) => {
                const rowClass =
                  "group flex min-h-[72px] items-start justify-between gap-6 border-b border-gold/25 py-5 transition-colors hover:bg-pearl focus-visible:outline-offset-[-2px]";
                const inner = (
                  <>
                    <span className="min-w-0">
                      <span className="block font-display text-2xl font-medium leading-tight text-ink-900">
                        {link.title}
                      </span>
                      <span className="mt-1.5 block text-sm leading-6 text-ink-600">
                        {link.text}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="mt-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center text-lg text-gold-ink transition-transform group-hover:translate-x-1"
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

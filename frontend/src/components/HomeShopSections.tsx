import { useState } from "react";
import { Link } from "react-router";
import { ENGRAVING_MAX_LENGTH, validateEngravingInput } from "../lib/engraving";
import { formatPriceCents } from "../lib/format";
import type { HomeSettings } from "../lib/homeApi";
import { useReveal } from "../lib/useReveal";
import { ArchFrame, ArchPlaceholder, Ornament } from "./Atelier";

/** 9. Home page live engraving preview on olive-night with a lime/champagne
 * band. Typed text stays local and is never sent or saved. */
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
      className="grain-olive on-dark relative isolate scroll-mt-[116px] overflow-hidden bg-olive py-16 text-linen md:scroll-mt-[132px] md:py-24 lg:scroll-mt-24"
      aria-labelledby="engraving-heading"
    >
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-16">
          <div className="min-w-0">
            <p className="label-caps text-lime">{settings.engravingLabel}</p>
            <h2
              id="engraving-heading"
              className="mt-4 max-w-xl font-display text-4xl leading-[1.05] text-lime md:text-5xl"
            >
              {settings.engravingHeading}
            </h2>
            <p className="mt-4 max-w-lg font-accent text-xl italic leading-8 text-linen/85">
              {settings.engravingLine}
            </p>

            <div className="mt-8 max-w-md">
              <label
                htmlFor="home-engraving-input"
                className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-lime"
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
                className={`engraving-input mt-2 min-h-[48px] w-full border px-4 py-3 font-display text-xl placeholder:text-linen/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime ${
                  validation.invalid ? "border-red-300" : ""
                }`}
              />
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-linen/75">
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

            <p className="mt-3 text-sm text-linen/85">
              Engraving: <span className="font-semibold text-lime">{priceLabel}</span>
            </p>

            <div className="mt-6">
              <Link to="/rings" className="btn-on-dark">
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
              className="mx-auto h-auto w-full max-w-[560px] drop-shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
            >
              <defs>
                <linearGradient id="home-engraving-band" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f1efc8" />
                  <stop offset="35%" stopColor="#d4d08a" />
                  <stop offset="70%" stopColor="#cdbb85" />
                  <stop offset="100%" stopColor="#9c8f5c" />
                </linearGradient>
                <linearGradient id="home-engraving-edge" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#f3eee3" />
                  <stop offset="55%" stopColor="#d9c9a0" />
                  <stop offset="100%" stopColor="#b3a273" />
                </linearGradient>
                {/* Outer and inner edges of the engraved band as an annulus. */}
                <clipPath id="home-engraving-band-clip">
                  <path
                    clipRule="evenodd"
                    d="M 486 160 A 226 134 0 1 0 34 160 A 226 134 0 1 0 486 160 Z M 450 160 A 190 98 0 1 0 70 160 A 190 98 0 1 0 450 160 Z"
                  />
                </clipPath>
                <path id="home-engraving-arc" d="M 52 160 A 208 106 0 0 1 468 160" fill="none" />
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
                stroke="rgba(243,238,227,0.35)"
                strokeWidth="1"
              />
              <ellipse
                cx="260"
                cy="160"
                rx="191"
                ry="99"
                fill="none"
                stroke="rgba(0,0,0,0.35)"
                strokeWidth="1.2"
              />
              <g
                className="engraving-preview-text"
                opacity={placeholderPreview ? 0.6 : 1}
                data-engraving-state={placeholderPreview ? "placeholder" : "value"}
              >
                {/* Lime-gold fallback keeps any glyph outside the band legible. */}
                <text
                  fill="#D4D08A"
                  fontFamily="'Cormorant Garamond', Georgia, serif"
                  fontSize={previewFontSize}
                  fontWeight="600"
                  letterSpacing="1.2"
                  textAnchor="middle"
                >
                  <textPath href="#home-engraving-arc" startOffset="50%">
                    {previewText}
                  </textPath>
                </text>
                {/* Olive-night lettering sits on the band itself. */}
                <text
                  fill="#3D320A"
                  clipPath="url(#home-engraving-band-clip)"
                  fontFamily="'Cormorant Garamond', Georgia, serif"
                  fontSize={previewFontSize}
                  fontWeight="600"
                  letterSpacing="1.2"
                  textAnchor="middle"
                >
                  <textPath href="#home-engraving-arc" startOffset="50%">
                    {previewText}
                  </textPath>
                </text>
              </g>
              <ellipse
                cx="260"
                cy="160"
                rx="208"
                ry="116"
                fill="none"
                stroke="url(#home-engraving-edge)"
                strokeWidth="1.5"
                opacity="0.5"
              />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}

/** 10. Gift guide split: arch-framed photo left, three editable links right. */
export function GiftGuideSection({ settings }: { settings: HomeSettings }) {
  const reveal = useReveal<HTMLDivElement>();
  const hasImage = Boolean(settings.giftGuideImageUrl);
  const links = settings.giftGuideLinks.slice(0, 3);

  return (
    <section
      id="gift-guide"
      className="scroll-mt-[116px] bg-linen py-16 md:scroll-mt-[132px] md:py-24 lg:scroll-mt-24"
      aria-labelledby="gift-guide-heading"
    >
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="grid items-center gap-10 md:grid-cols-12 md:gap-14">
          <div className="min-w-0 md:col-span-6">
            <ArchFrame className="mx-auto aspect-[4/5] w-full max-w-[460px] md:max-w-none">
              {hasImage ? (
                <img
                  src={settings.giftGuideImageUrl ?? ""}
                  alt={settings.giftGuideHeading}
                  width={1000}
                  height={1250}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ArchPlaceholder label="Gift guide" />
              )}
            </ArchFrame>
          </div>

          <div className="min-w-0 md:col-span-6">
            <p className="label-caps">{settings.giftGuideLabel}</p>
            <h2
              id="gift-guide-heading"
              className="mt-4 font-display text-4xl leading-[1.05] text-olive md:text-5xl"
            >
              {settings.giftGuideHeading}
            </h2>
            <div className="mt-5">
              <Ornament />
            </div>

            <ul className="mt-8 border-t border-hairline">
              {links.map((link) => {
                const rowClass =
                  "group flex min-h-[72px] items-start justify-between gap-6 border-b border-hairline py-5 transition-colors hover:bg-parchment focus-visible:outline-offset-[-2px]";
                const inner = (
                  <>
                    <span className="min-w-0">
                      <span className="block font-display text-2xl leading-tight text-olive">
                        {link.title}
                      </span>
                      <span className="mt-1.5 block text-sm leading-6 text-stone">
                        {link.text}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="mt-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center text-lg text-brass transition-transform group-hover:translate-x-1"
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

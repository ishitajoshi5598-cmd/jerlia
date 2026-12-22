import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import type { Product } from "../lib/types";
import { labelForShape } from "../lib/catalog";
import {
  DEFAULT_BADGE_TEXT,
  type AnnouncementMessage,
  type HeroSlide,
  type HomeSettings,
  type JerliaWayStep,
  type PublicProductTab,
  type PublicShapeCount,
  type StyleTileSetting,
} from "../lib/homeApi";
import { useParallax } from "../lib/useReveal";
import { ArchFrame, ArchPlaceholder, ChapterLabel, HeroHeadline, Ornament } from "./Atelier";
import { GalleryProductCard } from "./GalleryProductCard";
import { ShapeIcon } from "./ShapeIcon";

const ROMAN_NUMERALS = ["I", "II", "III", "IV"];

/** Replace the editable {dispatchDays} token with the configured lead time. */
export function formatLeadTime(text: string, dispatchDays: number): string {
  const days = Number.isFinite(dispatchDays) && dispatchDays > 0 ? Math.round(dispatchDays) : 15;
  return text.replace(/\{dispatchDays\}/g, String(days));
}

function SmartLink({
  to,
  className,
  children,
  ariaLabel,
  tabIndex,
}: {
  to: string;
  className?: string;
  children: React.ReactNode;
  ariaLabel?: string;
  tabIndex?: number;
}) {
  if (to.startsWith("/")) {
    return (
      <Link to={to} className={className} aria-label={ariaLabel} tabIndex={tabIndex}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={to}
      className={className}
      aria-label={ariaLabel}
      tabIndex={tabIndex}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  );
}

/* 1. Announcement bar: brass, linen text, rotating editable messages. */
export function AnnouncementBar({
  messages,
  reducedMotion,
}: {
  messages: AnnouncementMessage[];
  reducedMotion: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = messages.length;

  useEffect(() => {
    if (reducedMotion || count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  if (count === 0) return null;
  const message = messages[Math.min(index, count - 1)];

  return (
    <section
      className="bg-brass text-linen"
      aria-label="Announcements"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-page flex min-h-[44px] items-center justify-center gap-3 py-1.5 text-center">
        <p
          key={message.id}
          className={`flex flex-wrap items-center justify-center gap-x-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-linen sm:text-[11px] ${
            reducedMotion ? "" : "home-preview-fade"
          }`}
          aria-live="polite"
        >
          <span>{message.text}</span>
          {message.linkUrl && message.linkLabel ? (
            <SmartLink
              to={message.linkUrl}
              className="inline-flex min-h-[44px] items-center text-linen underline decoration-linen/60 underline-offset-4 transition-colors hover:decoration-linen"
            >
              {message.linkLabel}
            </SmartLink>
          ) : null}
        </p>
      </div>
    </section>
  );
}

/* 2. Arch hero on linen: Marcellus headline left, tall arch slider right with
   a rotating lime-gold badge overlapping its lower corner. */
export function HeroSlider({
  slides,
  reducedMotion,
  settings,
}: {
  slides: HeroSlide[];
  reducedMotion: boolean;
  settings: HomeSettings;
}) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  useEffect(() => {
    if (reducedMotion || count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % count);
    }, 6800);
    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion]);

  useEffect(() => {
    if (active >= count) setActive(0);
  }, [active, count]);

  const slide: HeroSlide | null = slides.length > 0 ? slides[Math.min(active, count - 1)] : null;
  const headline = slide?.headline ?? settings.heroHeadline;
  const line = slide?.line ?? settings.heroLine;
  const primaryLabel = slide?.primaryCtaLabel ?? settings.heroPrimaryCtaLabel;
  const primaryUrl = slide?.primaryCtaUrl ?? "/rings";
  const secondaryLabel = slide?.secondaryCtaLabel ?? settings.heroSecondaryCtaLabel;
  const secondaryUrl = slide?.secondaryCtaUrl ?? "/shapes";
  const label = slide?.label ?? settings.heroLabel;
  const badge = settings.badgeText.trim() || DEFAULT_BADGE_TEXT;

  return (
    <section
      className="relative overflow-hidden bg-linen"
      aria-label="Featured rings"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="container-page grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-16 lg:py-20">
        <div className="order-2 min-w-0 lg:order-1">
          <div key={slide?.id ?? "hero"} className={reducedMotion ? "" : "hero-rise"}>
            <p className="label-caps">{label}</p>
            <h1 className="mt-4 max-w-xl font-display text-[2.6rem] leading-[1.02] text-olive sm:text-6xl lg:text-[4.35rem]">
              <HeroHeadline text={headline} />
            </h1>
          </div>
          <p
            key={`${slide?.id ?? "hero"}-line`}
            className={`mt-5 max-w-md text-sm leading-7 text-stone sm:text-base ${
              reducedMotion ? "" : "hero-rise hero-rise-delay-1"
            }`}
          >
            {line}
          </p>
          <div
            className={`mt-8 flex flex-wrap gap-3 ${
              reducedMotion ? "" : "hero-rise hero-rise-delay-2"
            }`}
          >
            <SmartLink to={primaryUrl} className="btn-primary">
              {primaryLabel}
            </SmartLink>
            <SmartLink to={secondaryUrl} className="btn-secondary">
              {secondaryLabel}
            </SmartLink>
          </div>

          {count > 1 ? (
            <div className="mt-8 flex items-center gap-2" role="group" aria-label="Hero slides">
              {slides.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Show slide ${index + 1} of ${count}`}
                  aria-current={index === active}
                  onClick={() => setActive(index)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-offset-2"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-[3px] rounded-full transition-all duration-300 ${
                      index === active ? "w-7 bg-brass" : "w-4 bg-hairline"
                    }`}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="order-1 min-w-0 lg:order-2">
          <div className="relative mx-auto w-full max-w-none sm:max-w-[400px] lg:max-w-[460px]">
            <ArchFrame className="aspect-[4/5] w-full shadow-[0_24px_60px_-32px_rgba(61,50,10,0.45)]">
              {slides.length === 0 ? (
                <ArchPlaceholder label={label} />
              ) : (
                slides.map((item, index) => {
                  const isActive = index === active;
                  const focusStyle: CSSProperties = {
                    objectPosition: `${item.focusX} ${item.focusY}`,
                  };
                  return (
                    <div
                      key={item.id}
                      className={`hero-slide absolute inset-0 bg-parchment ${
                        isActive ? "is-active" : ""
                      }`}
                      aria-hidden={!isActive}
                    >
                      {item.videoUrl ? (
                        <video
                          className="hero-slide-img h-full w-full object-cover"
                          poster={item.posterUrl ?? item.imageUrl ?? undefined}
                          width={1200}
                          height={1500}
                          autoPlay
                          muted
                          loop
                          playsInline
                          preload={index === 0 ? "auto" : "metadata"}
                          style={focusStyle}
                        >
                          <source src={item.videoUrl} type="video/mp4" />
                        </video>
                      ) : item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={
                            index === 0
                              ? `${item.headline} — Jerlia fine rings`
                              : ""
                          }
                          width={1200}
                          height={1500}
                          loading={index === 0 ? "eager" : "lazy"}
                          decoding="async"
                          {...(index === 0 ? { fetchpriority: "high" } : {})}
                          className="hero-slide-img h-full w-full object-cover"
                          style={focusStyle}
                        />
                      ) : (
                        <ArchPlaceholder label={item.label} />
                      )}
                    </div>
                  );
                })
              )}
            </ArchFrame>

            <div className="absolute -bottom-8 -left-5 flex h-28 w-28 items-center justify-center rounded-full bg-lime text-olive shadow-[0_12px_30px_-12px_rgba(61,50,10,0.55)] sm:-left-9 sm:h-32 sm:w-32">
              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <defs>
                  <path
                    id="hero-badge-circle"
                    d="M 60,60 m -44,0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
                  />
                </defs>
                <text
                  fill="currentColor"
                  fontSize="6.7"
                  fontWeight="700"
                  letterSpacing="1.25"
                  fontFamily="Manrope, ui-sans-serif, sans-serif"
                >
                  <textPath href="#hero-badge-circle" startOffset="0">
                    {badge}
                  </textPath>
                </text>
              </svg>
              <span aria-hidden="true" className="font-display text-2xl leading-none">
                &#9670;
              </span>
              <span className="sr-only">{badge}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* 3. Olive-night trust ribbon with lime text, held still. */
export function TrustMarquee({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="bg-olive py-4 text-lime" aria-label="Why shop with Jerlia">
      <div className="container-page flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
        {items.map((item, index) => (
          <span
            key={`${item}-${index}`}
            className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-lime"
          >
            <span>{item}</span>
            <span aria-hidden="true" className="text-[8px] text-lime/80">
              &#9670;
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}

/* 4. Chapter I: Choose your silhouette, shapes orbiting a central arch. */
function ShapeCentre({
  product,
  shapeLabel,
  shapeValue,
  className = "",
}: {
  product: Product | undefined;
  shapeLabel: string;
  shapeValue: string;
  className?: string;
}) {
  const productImageUrl = product
    ? product.images[0]?.url ?? product.onHandImageUrl ?? null
    : null;
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <ArchFrame className="aspect-[4/5] w-full bg-linen shadow-[0_18px_44px_-28px_rgba(61,50,10,0.5)]">
        {product && productImageUrl ? (
          <img
            src={productImageUrl}
            alt={product.name}
            width={600}
            height={750}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : (
          <ArchPlaceholder label={product?.name ?? shapeLabel} />
        )}
      </ArchFrame>
      <p className="mt-3 line-clamp-2 text-center font-display text-base leading-tight text-olive sm:text-lg">
        {product?.name ?? `${shapeLabel} rings`}
      </p>
      <Link
        to={`/rings?shape=${encodeURIComponent(shapeValue)}`}
        className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-brass underline underline-offset-4 transition-colors hover:text-olive"
      >
        Shop {shapeLabel.toLowerCase()} rings <span aria-hidden="true">&rarr;</span>
      </Link>
    </div>
  );
}

export function ShapesSection({
  shapes,
  shapeProducts,
}: {
  shapes: PublicShapeCount[];
  shapeProducts: Record<string, Product>;
}) {
  const [selected, setSelected] = useState(shapes[0]?.value ?? "");
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    if (!shapes.some((shape) => shape.value === selected)) {
      setSelected(shapes[0]?.value ?? "");
    }
  }, [selected, shapes]);

  if (shapes.length === 0) return null;
  const activeValue = hovered && shapes.some((s) => s.value === hovered) ? hovered : selected;
  const activeShape = shapes.find((shape) => shape.value === activeValue) ?? shapes[0];
  const activeLabel = labelForShape(activeShape.value);
  const activeProduct = shapeProducts[activeShape.value];

  return (
    <section className="bg-parchment py-12 sm:py-16 md:py-24" aria-labelledby="silhouette-heading">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-left sm:text-center">
          <div className="flex justify-start sm:justify-center">
            <ChapterLabel>CHAPTER I</ChapterLabel>
          </div>
          <h2
            id="silhouette-heading"
            className="mt-3 font-display text-[22px] leading-[1.2] text-olive sm:mt-4 sm:text-3xl sm:leading-[1.05] md:text-5xl"
          >
            Choose your silhouette
          </h2>
          <div className="mt-4 flex justify-start sm:mt-5 sm:justify-center">
            <Ornament />
          </div>
          <p className="mt-3 max-w-lg text-sm leading-7 text-stone sm:mx-auto sm:mt-4">
            Choose a shape to see rings made to order in your metal and size.
          </p>
        </div>

        {/* Phone: compact shape grid */}
        <ul className="mt-6 grid grid-cols-3 gap-2 px-3 sm:hidden">
          {shapes.map((shape) => (
            <li key={shape.value} className="min-w-0">
              <Link
                to={`/rings?shape=${encodeURIComponent(shape.value)}`}
                className="flex h-24 flex-col items-center justify-center gap-1 border border-hairline px-1 text-center transition-colors hover:border-brass focus-visible:outline-offset-2"
              >
                <ShapeIcon shape={shape.value} className="h-6 w-6 text-olive" />
                <span className="font-display text-[13px] leading-tight text-olive">
                  {labelForShape(shape.value)}
                </span>
                <span className="text-xs text-stone">
                  {shape.count} {shape.count === 1 ? "ring" : "rings"}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {/* Phone (640px+): horizontal chips above the centre arch */}
        <div
          className="no-scrollbar -mx-5 mt-7 hidden gap-2 overflow-x-auto px-5 pb-2 sm:flex md:hidden"
          role="group"
          aria-label="Ring shapes"
        >
          {shapes.map((shape) => {
            const isSelected = shape.value === selected;
            return (
              <button
                key={shape.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelected(shape.value);
                  setHovered(null);
                }}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
                  isSelected
                    ? "border-brass bg-brass text-linen"
                    : "border-hairline bg-linen text-olive"
                }`}
              >
                <ShapeIcon shape={shape.value} className="h-4 w-4" />
                {labelForShape(shape.value)}
              </button>
            );
          })}
        </div>

        <div className="hidden sm:block">
          <ShapeCentre
            product={activeProduct}
            shapeLabel={activeLabel}
            shapeValue={activeShape.value}
            className="mx-auto mt-6 w-[72%] max-w-[280px] md:hidden"
          />
        </div>

        {/* Tablet and desktop: shapes around a drawn brass circle */}
        <div className="relative mx-auto mt-10 hidden aspect-square w-full max-w-[580px] md:block lg:max-w-[640px]">
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <circle
              cx="50"
              cy="50"
              r="43"
              fill="none"
              stroke="rgb(var(--color-brass))"
              strokeWidth="0.28"
              pathLength={1}
            />
            <circle
              cx="50"
              cy="50"
              r="38.5"
              fill="none"
              stroke="rgb(var(--color-brass) / 0.28)"
              strokeWidth="0.18"
              strokeDasharray="0.6 1.4"
            />
          </svg>

          {shapes.map((shape, index) => {
            const angle = ((-90 + (index * 360) / shapes.length) * Math.PI) / 180;
            const x = 50 + 43 * Math.cos(angle);
            const y = 50 + 43 * Math.sin(angle);
            const isSelected = shape.value === selected;
            const shapeLabel = labelForShape(shape.value);
            return (
              <button
                key={shape.value}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${shapeLabel} rings, ${shape.count} ${shape.count === 1 ? "ring" : "rings"}`}
                onClick={() => setSelected(shape.value)}
                onMouseEnter={() => setHovered(shape.value)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(shape.value)}
                onBlur={() => setHovered(null)}
                style={{ left: `${x}%`, top: `${y}%` }}
                className="group absolute flex min-h-[64px] w-[84px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-sm focus-visible:outline-offset-4"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-full border bg-linen transition-all duration-300 lg:h-12 lg:w-12 ${
                    isSelected
                      ? "border-brass text-brass ring-2 ring-brass ring-offset-2 ring-offset-parchment"
                      : "border-hairline text-olive group-hover:border-brass"
                  }`}
                >
                  <ShapeIcon shape={shape.value} className="h-6 w-6" />
                </span>
                <span
                  className={`text-center text-[10px] font-semibold uppercase leading-3 tracking-[0.12em] ${
                    isSelected ? "text-olive" : "text-stone"
                  }`}
                >
                  {shapeLabel}
                </span>
              </button>
            );
          })}

          <ShapeCentre
            product={activeProduct}
            shapeLabel={activeLabel}
            shapeValue={activeShape.value}
            className="absolute left-1/2 top-1/2 w-[32%] -translate-x-1/2 -translate-y-1/2"
          />
        </div>

        <div className="mt-10 flex justify-center md:mt-12">
          <Link to="/shapes" className="btn-secondary">
            View all shapes
          </Link>
        </div>
      </div>
    </section>
  );
}

/* 5. Chapter II: The collection with editable tabs and swipeable cards. */
export function ProductTabsSection({ tabs }: { tabs: PublicProductTab[] }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? "");
  useEffect(() => {
    if (!tabs.some((tab) => tab.id === activeId)) setActiveId(tabs[0]?.id ?? "");
  }, [activeId, tabs]);

  if (tabs.length === 0) return null;
  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0];

  return (
    <section className="bg-linen py-12 sm:py-16 md:py-24" aria-labelledby="product-tabs-heading">
      <div className="container-page">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <ChapterLabel>CHAPTER II</ChapterLabel>
            <h2
              id="product-tabs-heading"
              className="mt-4 font-display text-3xl leading-[1.05] text-olive sm:text-4xl md:text-5xl"
            >
              The collection
            </h2>
          </div>
          <Link
            to="/rings"
            className="inline-flex min-h-[44px] items-center gap-2 self-start text-[11px] font-semibold uppercase tracking-[0.18em] text-brass underline underline-offset-4 transition-colors hover:text-olive md:self-auto"
          >
            View all rings <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>

        <div
          className="no-scrollbar tabs-lime mt-7 flex gap-2 overflow-x-auto border-b border-hairline"
          role="tablist"
          aria-label="Ring collections"
        >
          {tabs.map((tab) => {
            const selected = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`home-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`home-tab-panel-${tab.id}`}
                onClick={() => setActiveId(tab.id)}
                className={`tab-btn shrink-0 px-4 ${
                  selected ? "text-olive" : "text-stone hover:text-olive"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          key={activeTab.id}
          id={`home-tab-panel-${activeTab.id}`}
          role="tabpanel"
          aria-labelledby={`home-tab-${activeTab.id}`}
          className="mt-8"
        >
          <ul className="grid grid-cols-2 gap-3 sm:-mx-5 sm:flex sm:snap-x sm:snap-mandatory sm:gap-4 sm:overflow-x-auto sm:px-5 sm:pb-3 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
            {activeTab.products.slice(0, 8).map((product) => (
              <li
                key={product.id}
                className="min-w-0 sm:w-[76vw] sm:max-w-[310px] sm:shrink-0 sm:snap-start md:w-auto md:max-w-none"
              >
                <GalleryProductCard product={product} className="h-full" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* 6. Quote band: full-width photo under a 55% olive overlay with slow
   transform-only parallax and a large italic lime line. */
export function QuoteBand({
  imageUrl,
  text,
}: {
  imageUrl: string | null;
  text: string;
}) {
  const parallaxRef = useParallax<HTMLImageElement>(28);
  const quote = text.trim() || "Some things are meant to be kept.";

  return (
    <section
      className="grain-olive relative isolate flex h-[70vh] min-h-[420px] max-h-[760px] items-center overflow-hidden bg-olive-deep text-lime"
      aria-label="From the atelier"
    >
      {imageUrl ? (
        <img
          ref={parallaxRef}
          src={imageUrl}
          alt=""
          aria-hidden="true"
          width={2400}
          height={1350}
          loading="lazy"
          decoding="async"
          className="quote-parallax-img absolute left-0 top-[-8%] -z-10 h-[116%] w-full max-w-none object-cover"
        />
      ) : null}
      <div className="absolute inset-0 -z-10 bg-olive/[0.55]" aria-hidden="true" />
      <div className="container-page relative text-center">
        <span aria-hidden="true" className="font-display text-2xl text-lime">
          &#9670;
        </span>
        <figure className="mx-auto mt-5 w-full max-w-[900px]">
          <blockquote>
            <p className="font-accent text-3xl italic leading-[1.2] text-lime sm:text-4xl md:text-5xl lg:text-[3.6rem]">
              &ldquo;{quote}&rdquo;
            </p>
          </blockquote>
        </figure>
        <div className="mt-7 flex justify-center">
          <Ornament tone="lime" />
        </div>
      </div>
    </section>
  );
}

/* 7. Chapter III: Shop by style, staggered arch tiles. */
export function ShopByStyle({ tiles }: { tiles: StyleTileSetting[] }) {
  if (tiles.length === 0) return null;

  return (
    <section className="bg-linen py-12 sm:py-16 md:py-24" aria-labelledby="shop-by-style-heading">
      <div className="container-page">
        <div className="max-w-2xl">
          <ChapterLabel>CHAPTER III</ChapterLabel>
          <h2
            id="shop-by-style-heading"
            className="mt-4 font-display text-3xl leading-[1.05] text-olive sm:text-4xl md:text-5xl"
          >
            Shop by style
          </h2>
        </div>

        <ul className="style-stagger mt-6 grid grid-cols-2 gap-3 sm:-mx-5 sm:mt-9 sm:flex sm:snap-x sm:snap-mandatory sm:gap-5 sm:overflow-x-auto sm:px-5 sm:pb-4 md:mx-0 md:grid md:grid-cols-5 md:gap-5 md:overflow-visible md:px-0 md:pb-0">
          {tiles.map((tile, index) => (
            <li
              key={tile.style}
              className="min-w-0 sm:w-[64vw] sm:max-w-[270px] sm:shrink-0 sm:snap-start md:w-auto md:max-w-none"
            >
              <Link
                to={`/rings?style=${encodeURIComponent(tile.style)}`}
                className="editorial-tile group flex h-full flex-col focus-visible:outline-offset-4"
              >
                <ArchFrame
                  className={`w-full max-h-[320px] sm:max-h-none ${index % 2 === 0 ? "aspect-[3/4]" : "aspect-[4/5]"}`}
                >
                  {tile.imageUrl ? (
                    <img
                      src={tile.imageUrl}
                      alt={`${tile.name} rings`}
                      width={640}
                      height={800}
                      loading="lazy"
                      decoding="async"
                      className="editorial-tile-img h-full w-full object-cover"
                    />
                  ) : (
                    <ArchPlaceholder label={tile.name} />
                  )}
                </ArchFrame>
                <span className="mt-4 flex items-center justify-between gap-3">
                  <span className="font-display text-xl leading-tight text-olive transition-colors group-hover:text-brass">
                    {tile.name}
                  </span>
                  <span
                    aria-hidden="true"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brass/40 text-base text-brass transition-transform duration-300 group-hover:translate-x-1"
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

/* 8. Chapter IV: From our atelier, four numbered steps with photos. */
export function JerliaWaySection({
  steps,
  dispatchDays = 15,
}: {
  steps: JerliaWayStep[];
  dispatchDays?: number;
}) {
  if (steps.length === 0) return null;

  return (
    <section className="bg-parchment py-12 sm:py-16 md:py-24" aria-labelledby="atelier-steps-heading">
      <div className="container-page">
        <div className="max-w-2xl">
          <ChapterLabel>CHAPTER IV</ChapterLabel>
          <h2
            id="atelier-steps-heading"
            className="mt-4 font-display text-3xl leading-[1.05] text-olive sm:text-4xl md:text-5xl"
          >
            From our atelier
          </h2>
        </div>

        <ol className="mt-6 grid grid-cols-2 gap-3 sm:-mx-5 sm:mt-9 sm:flex sm:snap-x sm:snap-mandatory sm:gap-5 sm:overflow-x-auto sm:px-5 sm:pb-4 md:mx-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible md:px-0 md:pb-0">
          {steps.map((step, index) => (
            <li
              key={step.id}
              className="min-w-0 sm:w-[74vw] sm:max-w-[300px] sm:shrink-0 sm:snap-start md:w-auto md:max-w-none"
            >
              <ArchFrame className="aspect-[4/5] w-full max-h-[320px] sm:max-h-none">
                {step.imageUrl ? (
                  <img
                    src={step.imageUrl}
                    alt=""
                    width={640}
                    height={800}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ArchPlaceholder label={`Step ${ROMAN_NUMERALS[index] ?? index + 1}`} />
                )}
              </ArchFrame>
              <p className="mt-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-brass">
                <span className="font-display text-base tracking-normal text-olive">
                  {ROMAN_NUMERALS[index] ?? index + 1}
                </span>
                <span className="block h-px w-6 bg-brass/40" aria-hidden="true" />
              </p>
              <h3 className="mt-2 font-display text-xl leading-snug text-olive">
                {formatLeadTime(step.title, dispatchDays)}
              </h3>
              <p className="mt-2 text-sm leading-6 text-stone">
                {formatLeadTime(step.text, dispatchDays)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* 11. Know Before You Say Yes: three education cards + editable FAQ. */
export function KnowBeforeYouSay({
  faqs,
  dispatchDays = 15,
}: {
  faqs: { id: string; question: string; answer: string }[];
  dispatchDays?: number;
}) {
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  useEffect(() => {
    if (openId && !faqs.some((faq) => faq.id === openId)) {
      setOpenId(faqs[0]?.id ?? null);
    }
  }, [faqs, openId]);

  const educationCards = [
    {
      title: "Ring size guide",
      text: "Measure at home or compare a ring you already love, with our printable US size chart.",
      href: "/ring-size-guide",
      cta: "Open the size guide",
      icon: (
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="17" cy="18" r="10" />
          <circle cx="17" cy="18" r="6.4" />
          <path d="M17 4.5 20 8l-3 3.5L14 8l3-3.5Z" />
        </svg>
      ),
    },
    {
      title: "Diamond shapes",
      text: "From the soft curve of an oval to the clean lines of an emerald cut, see every shape we make.",
      href: "/shapes",
      cta: "Explore shapes",
      icon: (
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 7h16l4 7-12 14L5 14l4-7Z" />
          <path d="M5 14h24M13 14l4 14 4-14M13 14l4-7 4 7" />
        </svg>
      ),
    },
    {
      title: "Ring care",
      text: "Warm water, a soft cloth and a little care. Keep rings away from harsh chemicals and store them separately.",
      href: "/contact",
      cta: "Ask our care team",
      icon: (
        <svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M17 5c4 5.5 7 9.4 7 13.5a7 7 0 0 1-14 0C10 14.4 13 10.5 17 5Z" />
          <path d="M14 21.2c1.7 1.2 4.3 1.2 6 0" />
        </svg>
      ),
    },
  ];

  return (
    <section className="bg-parchment py-12 sm:py-16 md:py-24" aria-labelledby="know-before-heading">
      <div className="container-page">
        <div className="max-w-2xl">
          <h2
            id="know-before-heading"
            className="font-display text-3xl leading-[1.05] text-olive sm:text-4xl md:text-5xl"
          >
            Know before you say yes
          </h2>
        </div>

        <ul className="mt-10 grid gap-4 md:mt-12 md:grid-cols-3 md:gap-6">
          {educationCards.map((card) => (
            <li key={card.title} className="min-w-0">
              <Link
                to={card.href}
                className="group flex h-full flex-col border border-hairline bg-linen p-6 transition-colors hover:border-brass md:p-8"
              >
                <span className="text-brass" aria-hidden="true">
                  {card.icon}
                </span>
                <h3 className="mt-5 font-display text-2xl leading-tight text-olive">
                  {card.title}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-stone">{card.text}</p>
                <span className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-brass">
                  {card.cta}
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">&rarr;</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-14 grid gap-8 border-t border-hairline pt-10 md:mt-20 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-16">
          <div>
            <h3 className="font-display text-3xl leading-[1.08] text-olive md:text-4xl">
              A few things to know
            </h3>
            <p className="mt-4 max-w-sm text-sm leading-7 text-stone">
              Still unsure about something? Our team is happy to help before you order.
            </p>
          </div>

          {faqs.length > 0 ? (
            <ul className="border-t border-hairline">
              {faqs.map((faq) => {
                const open = openId === faq.id;
                const answer = formatLeadTime(faq.answer, dispatchDays);
                return (
                  <li key={faq.id} className="border-b border-hairline">
                    <h4>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`faq-panel-${faq.id}`}
                        id={`faq-button-${faq.id}`}
                        onClick={() => setOpenId(open ? null : faq.id)}
                        className="flex min-h-[56px] w-full items-center justify-between gap-4 py-3 text-left font-display text-lg leading-snug text-olive transition-colors hover:text-brass md:text-xl"
                      >
                        <span>{faq.question}</span>
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center border border-brass/50 text-brass transition-transform duration-300 ${
                            open ? "rotate-45" : ""
                          }`}
                        >
                          +
                        </span>
                      </button>
                    </h4>
                    <div
                      id={`faq-panel-${faq.id}`}
                      role="region"
                      aria-labelledby={`faq-button-${faq.id}`}
                      hidden={!open}
                      className="pb-5 pr-10 text-sm leading-7 text-stone"
                    >
                      {answer}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}

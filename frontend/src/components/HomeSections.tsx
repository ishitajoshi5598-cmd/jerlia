import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import type { Product } from "../lib/types";
import { labelForMetal, metalSwatchBackground } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import { fromPriceCents } from "../lib/productPrice";
import { buildRingDetailHref } from "../lib/productFilterRules";
import { useReveal } from "../lib/useReveal";
import type {
  AnnouncementMessage,
  HeroSlide,
  HomeSettings,
  JerliaWayStep,
  MomentPhoto,
  PublicProductTab,
  PublicShapeCount,
  StyleTileSetting,
} from "../lib/homeApi";
import { GalleryProductCard } from "./GalleryProductCard";
import { ShapeIcon } from "./ShapeIcon";

const FALLBACK_HERO_IMAGE = "/images/rings/aurora-solitaire-diamond-ring-1.svg";
const STYLE_TILE_PLACEHOLDERS: Record<string, string> = {
  SOLITAIRE: "/images/rings/aurora-solitaire-diamond-ring-1.svg",
  HALO: "/images/rings/dawn-diamond-halo-ring-1.svg",
  VINTAGE: "/images/rings/opalina-vintage-diamond-ring-1.svg",
  BAND: "/images/rings/aria-classic-band-ring-1.svg",
  STACKABLE: "/images/rings/nova-stackable-diamond-ring-1.svg",
};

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

/* 1. Announcement bar: sapphire, rotating editable messages. */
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
    }, 4200);
    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  if (count === 0) return null;
  const message = messages[Math.min(index, count - 1)];

  return (
    <section
      className="border-b border-gold/25 bg-sapphire text-pearl"
      aria-label="Announcements"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-page flex min-h-[44px] items-center justify-center gap-3 py-1.5 text-center">
        <p
          key={message.id}
          className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-0 text-[10px] font-medium uppercase tracking-[0.2em] text-pearl/95 sm:text-[11px] ${
            reducedMotion ? "" : "home-preview-fade"
          }`}
          aria-live="polite"
        >
          <span>{message.text}</span>
          {message.linkUrl && message.linkLabel ? (
            <SmartLink
              to={message.linkUrl}
              className="inline-flex min-h-[44px] items-center text-gold underline decoration-gold/50 underline-offset-4 transition-colors hover:text-gold-soft"
            >
              {message.linkLabel}
            </SmartLink>
          ) : null}
        </p>
      </div>
    </section>
  );
}

/* 2. Hero slider: full-bleed photo or MP4 slides, Ken Burns, crossfade,
   paused on hover, static first slide under reduced motion. */
export function HeroSlider({
  slides,
  reducedMotion,
}: {
  slides: HeroSlide[];
  reducedMotion: boolean;
}) {
  const usableSlides = useMemo(() => slides.slice(0, 3), [slides]);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);

  const count = usableSlides.length;
  const shownCount = reducedMotion ? 1 : count;
  const activeIndex = reducedMotion ? 0 : Math.min(active, Math.max(0, count - 1));

  useEffect(() => {
    if (count <= 1 || reducedMotion || paused) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % count);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [count, paused, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) setActive(0);
  }, [reducedMotion]);

  if (count === 0) return null;
  const slide = usableSlides[activeIndex];
  const objectPosition = `${slide.focusX} ${slide.focusY}`;

  return (
    <section
      ref={heroRef}
      className="relative isolate h-[80vh] min-h-[540px] w-full overflow-hidden bg-sapphire md:h-screen md:min-h-[640px]"
      aria-label="Featured rings"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {usableSlides.slice(0, Math.max(1, shownCount)).map((item, index) => {
        const isActive = index === activeIndex;
        const isVideo = Boolean(item.videoUrl) && isActive && !reducedMotion;
        const imageSrc = item.videoUrl
          ? item.posterUrl ?? item.imageUrl
          : item.imageUrl ?? item.posterUrl ?? FALLBACK_HERO_IMAGE;
        return (
          <div
            key={item.id}
            className={`hero-slide absolute inset-0 bg-sapphire ${isActive ? "is-active" : ""}`}
            aria-hidden="true"
          >
            {isVideo ? (
              <video
                className="hero-slide-img h-full w-full object-cover"
                style={{ objectPosition }}
                autoPlay
                muted
                loop
                playsInline
                poster={item.posterUrl ?? item.imageUrl ?? FALLBACK_HERO_IMAGE}
              >
                <source src={item.videoUrl ?? undefined} type="video/mp4" />
              </video>
            ) : imageSrc ? (
              <img
                src={imageSrc}
                alt=""
                width={1920}
                height={1280}
                loading={index === 0 ? "eager" : "lazy"}
                decoding={index === 0 ? "sync" : "async"}
                {...(index === 0 ? { fetchpriority: "high" } : {})}
                style={{ objectPosition }}
                className="hero-slide-img h-full w-full object-cover"
              />
            ) : (
              <div className="hero-slide-img h-full w-full bg-sapphire-deep" />
            )}
          </div>
        );
      })}

      <div
        className="absolute inset-0 z-[2] bg-[linear-gradient(to_top,rgba(8,17,42,0.92)_0%,rgba(8,17,42,0.62)_42%,rgba(8,17,42,0.18)_78%,rgba(8,17,42,0.32)_100%)]"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 z-[2] hidden bg-[linear-gradient(to_right,rgba(8,17,42,0.78)_0%,rgba(8,17,42,0.32)_48%,rgba(8,17,42,0.06)_100%)] md:block"
        aria-hidden="true"
      />

      <div className="container-page pointer-events-none absolute inset-x-0 bottom-0 z-10 pb-16 md:pb-24">
        <div key={slide.id}>
          <p className="label-gold flex items-center gap-3 text-gold-soft">
            <span className="h-px w-8 shrink-0 bg-gold" aria-hidden="true" />
            {slide.label}
          </p>
          <h1 className="mt-4 max-w-4xl font-display text-[2.75rem] font-medium leading-[0.96] tracking-[-0.02em] text-ivory-50 sm:text-6xl lg:text-7xl xl:text-[5.4rem]">
            {slide.headline}
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-7 text-pearl/90 md:text-lg md:leading-8">
            {slide.line}
          </p>
          <div className="pointer-events-auto mt-7 flex flex-col gap-3 sm:flex-row">
            <SmartLink
              to={slide.primaryCtaUrl}
              className="btn-primary border-gold-soft/60 shadow-[0_10px_30px_rgba(8,17,42,0.35)]"
            >
              {slide.primaryCtaLabel}
            </SmartLink>
            <SmartLink
              to={slide.secondaryCtaUrl}
              className="btn-secondary btn-outline-dark"
            >
              {slide.secondaryCtaLabel}
            </SmartLink>
          </div>
        </div>
      </div>

      {count > 1 && !reducedMotion ? (
        <div className="container-page pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-end md:bottom-5">
          <div className="pointer-events-auto flex items-center" role="tablist" aria-label="Hero slides">
            {usableSlides.map((item, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Show slide ${index + 1}: ${item.headline}`}
                  onClick={() => setActive(index)}
                  className="inline-flex h-11 w-11 items-center justify-center"
                >
                  <span
                    className={`block h-2 w-2 rounded-full border transition-all ${
                      selected
                        ? "scale-125 border-gold-soft bg-gold-soft"
                        : "border-pearl/70 bg-transparent hover:bg-pearl/40"
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* 3. Trust marquee: pearl strip, slow scroll, editable items. */
export function TrustMarquee({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  const group = (hidden: boolean) => (
    <div className="marquee-group" aria-hidden={hidden ? "true" : undefined}>
      {items.map((item, index) => (
        <span
          key={`${item}-${index}`}
          className="inline-flex shrink-0 items-center gap-8 px-8 py-4 text-[11px] font-medium uppercase tracking-[0.2em] text-ink-700"
        >
          <span>{item}</span>
          <span className="text-gold" aria-hidden="true">
            &#10022;
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <section
      className="marquee border-y border-gold/25 bg-pearl py-1"
      aria-label="Store promises"
    >
      <div className="marquee-track">
        {group(false)}
        {group(true)}
      </div>
    </section>
  );
}

/* 4. Shop by style: portrait tiles with labels underneath. */
export function ShopByStyle({ tiles }: { tiles: StyleTileSetting[] }) {
  const reveal = useReveal<HTMLDivElement>();
  if (tiles.length === 0) return null;

  return (
    <section className="bg-paper py-16 md:py-24" aria-labelledby="shop-by-style-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="max-w-2xl">
          <p className="label-gold">Shop by style</p>
          <h2
            id="shop-by-style-heading"
            className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ink-900 md:text-5xl"
          >
            A silhouette for <em className="font-accent italic">every hand</em>
          </h2>
        </div>

        <div
          className={`-mx-5 mt-9 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:mt-12 md:grid md:gap-6 md:overflow-visible md:px-0 md:pb-0 ${
            tiles.length === 4 ? "md:grid-cols-4" : "md:grid-cols-5"
          }`}
        >
          {tiles.map((tile) => (
            <Link
              key={tile.style}
              to={`/rings?style=${tile.style}`}
              className="style-tile group block w-[70vw] max-w-[280px] shrink-0 snap-start focus-visible:outline-offset-4 md:w-auto md:max-w-none"
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-pearl">
                <img
                  src={tile.imageUrl ?? STYLE_TILE_PLACEHOLDERS[tile.style]}
                  alt={`${tile.name} rings`}
                  width={600}
                  height={800}
                  loading="lazy"
                  decoding="async"
                  className="style-tile-img h-full w-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-sapphire-deep/55 via-transparent to-transparent opacity-70 transition-opacity duration-320 group-hover:opacity-100"
                  aria-hidden="true"
                />
              </div>
              <div className="flex min-h-[44px] items-center justify-between gap-2 pt-3">
                <h3 className="font-display text-xl font-medium leading-tight text-ink-900 md:text-2xl">
                  {tile.name}
                </h3>
                <span
                  aria-hidden="true"
                  className="text-lg text-gold transition-transform duration-320 group-hover:translate-x-1"
                >
                  &rarr;
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* 5. Signature ring spotlight: sapphire split layout. */
export function SignatureSpotlight({
  settings,
  product,
}: {
  settings: HomeSettings;
  product: Product | null;
}) {
  const reveal = useReveal<HTMLDivElement>();
  if (!product) return null;
  const imageUrl =
    settings.signatureImageUrl ?? product.images[0]?.url ?? FALLBACK_HERO_IMAGE;
  const price = fromPriceCents(product);
  const metalGroup = product.optionGroups.find((group) => group.kind === "METAL_COLOUR");
  const metals =
    metalGroup && metalGroup.options.length > 0
      ? metalGroup.options.map((option) => ({ value: option.value, label: option.label }))
      : [{ value: product.metal, label: labelForMetal(product.metal) }];

  return (
    <section
      className="grain-sapphire relative isolate overflow-hidden bg-sapphire py-16 text-pearl md:py-24"
      aria-labelledby="signature-heading"
    >
      <div
        ref={reveal.ref}
        className={`container-page grid items-center gap-10 md:grid-cols-2 md:gap-16 ${reveal.className}`}
        style={reveal.style}
      >
        <div className="min-w-0">
          <div className="relative aspect-[4/5] overflow-hidden border border-gold/25 bg-sapphire-deep">
            <img
              src={imageUrl}
              alt={product.name}
              width={1000}
              height={1250}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="min-w-0">
          <p className="label-gold text-gold-soft">{settings.signatureLabel}</p>
          <h2
            id="signature-heading"
            className="mt-4 font-display text-4xl font-medium leading-[1.02] text-ivory-50 md:text-5xl lg:text-6xl"
          >
            {product.name}
          </h2>
          <p className="mt-5 max-w-lg font-accent text-2xl italic leading-snug text-pearl/90 md:text-[1.7rem]">
            {settings.signatureStory}
          </p>
          <p className="mt-5 text-sm uppercase tracking-[0.18em] text-gold-soft">
            from {formatPriceCents(price)}
          </p>

          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-4" aria-label="Available metals">
            {metals.map((metal) => (
              <li key={metal.value}>
                <Link
                  to={buildRingDetailHref(product.slug, { metal: metal.value })}
                  className="group inline-flex min-h-[44px] items-center gap-2.5 text-[11px] uppercase tracking-[0.14em] text-pearl/80 transition-colors hover:text-gold-soft"
                  aria-label={`View ${product.name} in ${metal.label}`}
                >
                  <span
                    className="block h-7 w-7 rounded-full border border-pearl/40 shadow-[0_0_0_2px_transparent] transition-shadow group-hover:shadow-[0_0_0_2px_rgba(228,211,168,0.55)]"
                    style={{ background: metalSwatchBackground(metal.value) }}
                    aria-hidden="true"
                  />
                  <span>{metal.label}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <Link
              to={buildRingDetailHref(product.slug, {})}
              className="btn-primary border-gold-soft/60"
            >
              {settings.signatureCtaLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* 6. Product tabs: editable labels and filters or hand-picked rings. */
export function ProductTabsSection({ tabs }: { tabs: PublicProductTab[] }) {
  const reveal = useReveal<HTMLDivElement>();
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? "");
  useEffect(() => {
    if (!tabs.some((tab) => tab.id === activeId)) setActiveId(tabs[0]?.id ?? "");
  }, [activeId, tabs]);

  if (tabs.length === 0) return null;
  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0];

  return (
    <section className="bg-pearl py-16 md:py-24" aria-labelledby="product-tabs-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="label-gold">Curated for you</p>
            <h2
              id="product-tabs-heading"
              className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ink-900 md:text-5xl"
            >
              The ring <em className="font-accent italic">edit</em>
            </h2>
          </div>
          <Link
            to="/rings"
            className="inline-flex min-h-[44px] items-center gap-2 self-start text-[11px] font-medium uppercase tracking-[0.18em] text-ink-900 underline decoration-gold underline-offset-4 transition-colors hover:text-gold-ink md:self-auto"
          >
            View all rings <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>

        <div
          className="no-scrollbar mt-7 flex gap-2 overflow-x-auto border-b border-line"
          role="tablist"
          aria-label="Ring edits"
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
                  selected ? "text-sapphire" : "text-ink-600 hover:text-ink-900"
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
          className={`mt-8 ${reveal.className ? "" : ""}`}
        >
          <ul className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
            {activeTab.products.slice(0, 8).map((product) => (
              <li
                key={product.id}
                className="w-[76vw] max-w-[310px] shrink-0 snap-start md:w-auto md:max-w-none"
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

/* 7. Shapes on sapphire: glowing pearl line icons. */
export function ShapesSection({ shapes }: { shapes: PublicShapeCount[] }) {
  const reveal = useReveal<HTMLDivElement>();
  if (shapes.length === 0) return null;

  return (
    <section
      className="grain-sapphire relative isolate overflow-hidden bg-sapphire py-16 text-pearl md:py-24"
      aria-labelledby="find-your-shape-heading"
    >
      <div ref={reveal.ref} className={`container-page text-center ${reveal.className}`} style={reveal.style}>
        <p className="label-gold text-gold-soft">Shapes</p>
        <h2
          id="find-your-shape-heading"
          className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ivory-50 md:text-5xl"
        >
          Find your <em className="font-accent italic">shape</em>
        </h2>

        <ul className="mx-auto mt-10 grid max-w-5xl grid-cols-3 gap-x-3 gap-y-8 sm:grid-cols-4 md:mt-12 md:gap-x-6 md:gap-y-10 lg:grid-cols-6">
          {shapes.map((shape) => (
            <li key={shape.value} className="flex justify-center">
              <Link
                to={`/rings?shape=${encodeURIComponent(shape.value)}`}
                className="shape-tile group relative flex min-h-[44px] min-w-[44px] flex-col items-center gap-3 text-center focus-visible:outline-offset-4"
                aria-label={`Shop ${shape.value.toLowerCase()} shape rings (${shape.count})`}
              >
                <span className="flex h-[74px] w-[74px] items-center justify-center rounded-full border border-pearl/25 bg-white/[0.04] transition-colors group-hover:border-gold-soft/80 md:h-[92px] md:w-[92px]">
                  <ShapeIcon
                    shape={shape.value}
                    className="shape-glow h-9 w-9 text-pearl md:h-11 md:w-11"
                  />
                </span>
                <span className="text-[10px] font-medium uppercase leading-4 tracking-[0.16em] text-pearl/85 md:text-[11px]">
                  {shape.value
                    .toLowerCase()
                    .split("_")
                    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
                    .join(" ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex justify-center md:mt-12">
          <Link to="/shapes" className="btn-secondary btn-outline-dark">
            View all shapes
          </Link>
        </div>
      </div>
    </section>
  );
}

/* 8. Moments mosaic: asymmetric 5-photo grid, hidden below 3 photos. */
export function MomentsMosaic({ photos }: { photos: MomentPhoto[] }) {
  const reveal = useReveal<HTMLDivElement>();
  const withImages = photos.filter((photo) => Boolean(photo.imageUrl)).slice(0, 5);
  if (withImages.length < 3) return null;
  const count = withImages.length;

  return (
    <section className="bg-paper py-16 md:py-24" aria-labelledby="moments-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="max-w-2xl">
          <p className="label-gold">Moments</p>
          <h2
            id="moments-heading"
            className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ink-900 md:text-5xl"
          >
            Moments worth <em className="font-accent italic">keeping</em>
          </h2>
        </div>

        <div
          className={`mt-9 grid grid-cols-1 gap-3 md:mt-12 md:auto-rows-[210px] ${
            count === 3
              ? "md:grid-cols-3"
              : count === 4
                ? "md:grid-cols-3"
                : "md:grid-cols-4"
          }`}
        >
          {withImages.map((photo, index) => {
            const extra =
              index === 0
                ? "md:col-span-2 md:row-span-2"
                : count === 4 && index === 3
                  ? "md:col-span-2"
                  : "";
            const media = (
              <img
                src={photo.imageUrl ?? ""}
                alt={photo.alt}
                width={800}
                height={1000}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-700 ease-soft group-hover:scale-[1.04]"
              />
            );
            return (
              <div
                key={photo.id}
                className={`group relative aspect-[4/5] min-w-0 overflow-hidden bg-pearl md:aspect-auto ${extra}`}
              >
                {photo.linkUrl ? (
                  <SmartLink
                    to={photo.linkUrl}
                    className="block h-full w-full focus-visible:outline-offset-[-2px]"
                    ariaLabel={photo.alt}
                  >
                    {media}
                  </SmartLink>
                ) : (
                  media
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* 9. The Jerlia Way: four numbered steps with optional small photos. */
export function JerliaWaySection({ steps }: { steps: JerliaWayStep[] }) {
  const reveal = useReveal<HTMLDivElement>();
  if (steps.length !== 4) return null;

  return (
    <section className="bg-pearl py-16 md:py-24" aria-labelledby="jerlia-way-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="max-w-2xl">
          <p className="label-gold">Our process</p>
          <h2
            id="jerlia-way-heading"
            className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ink-900 md:text-5xl"
          >
            The Jerlia <em className="font-accent italic">Way</em>
          </h2>
        </div>

        <ol className="mt-10 grid gap-8 sm:grid-cols-2 md:mt-12 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.id} className="min-w-0">
              <div className="relative aspect-[4/3] overflow-hidden border border-gold/25 bg-sapphire-deep">
                {step.imageUrl ? (
                  <img
                    src={step.imageUrl}
                    alt={step.title}
                    width={640}
                    height={480}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="grain-sapphire flex h-full w-full items-center justify-center bg-sapphire">
                    <svg
                      width="72"
                      height="72"
                      viewBox="0 0 72 72"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1"
                      aria-hidden="true"
                      className="text-gold-soft"
                    >
                      <circle cx="36" cy="38" r="22" />
                      <circle cx="36" cy="38" r="17" opacity="0.5" />
                      <path d="M36 8l3.5 6.5L36 21l-3.5-6.5L36 8Z" fill="currentColor" stroke="none" />
                    </svg>
                  </div>
                )}
                <span className="absolute left-3 top-3 inline-flex h-8 min-w-8 items-center justify-center border border-gold-soft/60 bg-sapphire-deep/85 px-2 font-accent text-base italic text-gold-soft">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mt-4 font-display text-xl font-medium leading-snug text-ink-900 md:text-2xl">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-ink-700">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* 12. Know Before You Say Yes: three education cards + editable FAQ accordion. */
export function KnowBeforeYouSay({ faqs }: { faqs: { id: string; question: string; answer: string }[] }) {
  const reveal = useReveal<HTMLDivElement>();
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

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
      text: "From the soft curve of an oval to the clean lines of an emerald cut, find the silhouette that suits you.",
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
    <section className="bg-ivory-50 py-16 md:py-24" aria-labelledby="know-before-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="max-w-2xl">
          <p className="label-gold">Good to know</p>
          <h2
            id="know-before-heading"
            className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ink-900 md:text-5xl"
          >
            Know before you <em className="font-accent italic">say yes</em>
          </h2>
        </div>

        <ul className="mt-10 grid gap-4 md:mt-12 md:grid-cols-3 md:gap-6">
          {educationCards.map((card) => (
            <li key={card.title} className="min-w-0">
              <Link
                to={card.href}
                className="group flex h-full flex-col border border-gold/30 bg-pearl p-6 transition-colors hover:border-gold md:p-8"
              >
                <span className="text-gold-ink" aria-hidden="true">
                  {card.icon}
                </span>
                <h3 className="mt-5 font-display text-2xl font-medium leading-tight text-ink-900">
                  {card.title}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-ink-700">{card.text}</p>
                <span className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-gold-ink">
                  {card.cta}
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">&rarr;</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-14 grid gap-8 border-t border-line pt-10 md:mt-20 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-16">
          <div>
            <p className="label-gold">Questions, answered</p>
            <h3 className="mt-3 font-display text-3xl font-medium leading-[1.08] text-ink-900 md:text-4xl">
              A few things to <em className="font-accent italic">know</em>
            </h3>
            <p className="mt-4 max-w-sm text-sm leading-7 text-ink-700">
              Still unsure about something? Our team is happy to help before you order.
            </p>
          </div>

          {faqs.length > 0 ? (
            <ul className="border-t border-line">
              {faqs.map((faq) => {
                const open = openId === faq.id;
                return (
                  <li key={faq.id} className="border-b border-line">
                    <h4>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`faq-panel-${faq.id}`}
                        id={`faq-button-${faq.id}`}
                        onClick={() => setOpenId(open ? null : faq.id)}
                        className="flex min-h-[56px] w-full items-center justify-between gap-4 py-3 text-left font-display text-lg font-medium leading-snug text-ink-900 transition-colors hover:text-gold-ink md:text-xl"
                      >
                        <span>{faq.question}</span>
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center border border-gold/50 text-gold-ink transition-transform duration-300 ${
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
                      className="pb-5 pr-10 text-sm leading-7 text-ink-700"
                    >
                      {faq.answer}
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

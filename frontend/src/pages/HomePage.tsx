import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Layout } from "../components/Layout";
import { LinkButton } from "../components/LinkButton";
import { GalleryProductCard } from "../components/GalleryProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { EditorialTile, isRenderableGalleryTile } from "../components/EditorialTile";
import { ShapeIcon } from "../components/ShapeIcon";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { NewsletterSignup } from "../components/NewsletterSignup";
import {
  BudgetSection,
  CreateYourRingSection,
  EngravingSection,
  GiftGuideSection,
  JourneyPromiseSection,
} from "../components/HomeShopSections";
import type { Product } from "../lib/types";
import { API_BASE } from "../lib/apiBase";
import { fetchStoreSettings, type StoreSettings } from "../lib/checkoutApi";
import { SHAPE_OPTIONS } from "../lib/catalog";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useReveal } from "../lib/useReveal";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";
import {
  DEFAULT_HOME_CONTENT,
  fetchHomeContent,
  type HomeSettings,
  type PublicReview,
  type StyleValue,
} from "../lib/homeApi";

type ProductsResponse = { items: Product[] };

const DEFAULT_HERO_IMAGE = "/images/rings/aurora-solitaire-diamond-ring-1.svg";
const DEFAULT_CRAFT_IMAGE = "/images/rings/evelyn-vintage-emerald-ring-1.svg";
const HERO_PRELOAD_ATTR = "data-hero-preload";

const STYLE_TILE_PLACEHOLDERS: Record<StyleValue, string> = {
  SOLITAIRE: "/images/rings/aurora-solitaire-diamond-ring-1.svg",
  HALO: "/images/rings/dawn-diamond-halo-ring-1.svg",
  VINTAGE: "/images/rings/opalina-vintage-diamond-ring-1.svg",
  BAND: "/images/rings/aria-classic-band-ring-1.svg",
  STACKABLE: "/images/rings/nova-stackable-diamond-ring-1.svg",
};

function applyHeroPreload(href: string) {
  document.head.querySelectorAll(`link[${HERO_PRELOAD_ATTR}]`).forEach((el) => el.remove());
  const staticPreload = document.getElementById("hero-default-preload");
  if (staticPreload) {
    // The bundled preload in index.html already covers this exact image.
    if (staticPreload.getAttribute("href") === href) return;
    staticPreload.remove();
  }
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.href = href;
  link.setAttribute("fetchpriority", "high");
  link.setAttribute(HERO_PRELOAD_ATTR, "true");
  document.head.appendChild(link);
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.16em] text-ink-600">
      <span className="h-px w-7 shrink-0 bg-gold" aria-hidden="true" />
      {children}
    </p>
  );
}

function AnnouncementLink({ url, label }: { url: string; label: string }) {
  const className =
    "inline-flex min-h-[44px] items-center text-gold underline decoration-gold/60 underline-offset-4 transition-colors hover:text-white focus-visible:outline-white";
  if (url.startsWith("/")) {
    return (
      <Link to={url} className={className}>
        {label}
      </Link>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={className}>
      {label}
    </a>
  );
}

function StarRating({ rating }: { rating: number }) {
  const rounded = Math.max(1, Math.min(5, Math.round(rating)));
  return (
    <div
      className="flex items-center gap-1 text-gold"
      role="img"
      aria-label={`${rounded} out of 5 stars`}
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <svg
          key={index}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill={index < rounded ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.2"
          aria-hidden="true"
        >
          <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8L12 3.6Z" />
        </svg>
      ))}
    </div>
  );
}

function ReviewsSection({ reviews }: { reviews: PublicReview[] }) {
  const reveal = useReveal<HTMLDivElement>();
  return (
    <section className="bg-paper py-16 md:py-24" aria-labelledby="reviews-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="mx-auto max-w-2xl text-center">
          <p className="label-caps">In their words</p>
          <h2
            id="reviews-heading"
            className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
          >
            Loved &amp; <em className="font-normal italic">worn</em>
          </h2>
        </div>
        <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reviews.slice(0, 6).map((review) => (
            <li
              key={review.id}
              className="flex h-full flex-col border border-line bg-ivory-50 p-6"
            >
              <StarRating rating={review.rating} />
              <blockquote className="mt-4 flex-1 text-sm leading-7 text-ink-700">
                &ldquo;{review.text}&rdquo;
              </blockquote>
              <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.16em] text-ink-900">
                {review.name}
                {review.city ? ` · ${review.city}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Hero({ settings, reducedMotion }: { settings: HomeSettings; reducedMotion: boolean }) {
  const heroPoster = settings.heroPosterUrl ?? settings.heroImageUrl ?? DEFAULT_HERO_IMAGE;
  const heroStill = settings.heroImageUrl ?? settings.heroPosterUrl ?? DEFAULT_HERO_IMAGE;
  const showVideo = Boolean(settings.heroVideoUrl) && !reducedMotion;
  const heroObjectPosition = `${settings.heroImageFocusX} ${settings.heroImageFocusY}`;

  return (
    <section
      className="relative isolate flex min-h-[70vh] items-center overflow-hidden bg-ink-900 md:min-h-[85vh]"
      aria-labelledby="hero-heading"
    >
      {showVideo ? (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: heroObjectPosition }}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={heroPoster}
          aria-hidden="true"
        >
          <source src={settings.heroVideoUrl ?? undefined} type="video/mp4" />
        </video>
      ) : (
        <img
          src={settings.heroVideoUrl ? heroPoster : heroStill}
          alt=""
          width={1920}
          height={1080}
          {...{ fetchpriority: "high" }}
          decoding="async"
          style={{ objectPosition: heroObjectPosition }}
          className="absolute inset-0 h-full w-full object-cover"
          aria-hidden="true"
        />
      )}

      {/* Desktop: dark on the text side, fading to a light right edge. */}
      <div
        className="absolute inset-0 hidden bg-gradient-to-r from-ink-900/65 from-0% via-ink-900/65 via-55% to-ink-900/10 to-100% md:block"
        aria-hidden="true"
      />
      {/* Phone: dark from the bottom through the copy, light at the top. */}
      <div
        className="absolute inset-0 bg-[linear-gradient(to_top,rgb(var(--color-ink)/0.76)_0%,rgb(var(--color-ink)/0.70)_55%,rgb(var(--color-ink)/0.66)_82%,rgb(var(--color-ink)/0.04)_100%)] md:hidden"
        aria-hidden="true"
      />

      <div className="container-page relative z-10 py-16 md:py-24">
        <p className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.2em] text-ivory-50">
          <span className="h-px w-7 shrink-0 bg-gold" aria-hidden="true" />
          {settings.heroLabel}
        </p>
        <h1
          id="hero-heading"
          className="mt-5 max-w-3xl font-serif text-5xl font-medium leading-[0.98] tracking-[-0.01em] text-white sm:text-6xl lg:text-7xl"
        >
          {settings.heroHeadline}
        </h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-white/90 md:text-lg">
          {settings.heroLine}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            to="/rings"
            className="inline-flex min-h-[48px] items-center justify-center bg-white px-7 py-3 text-xs font-medium uppercase tracking-[0.16em] text-ink-900 transition-colors hover:bg-ivory-50 focus-visible:outline-white"
          >
            {settings.heroPrimaryCtaLabel}
          </Link>
          <Link
            to="/ring-size-guide"
            className="inline-flex min-h-[48px] items-center justify-center border border-white/80 px-7 py-3 text-xs font-medium uppercase tracking-[0.16em] text-white transition-colors hover:bg-white/10 focus-visible:outline-white"
          >
            {settings.heroSecondaryCtaLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  useDocumentTitle("Jerlia | Fine rings", { canonicalPath: "/" });
  const reducedMotion = usePrefersReducedMotion();

  const [content, setContent] = useState(DEFAULT_HOME_CONTENT);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);

  const statementReveal = useReveal<HTMLDivElement>();
  const styleReveal = useReveal<HTMLDivElement>();
  const newArrivalsReveal = useReveal<HTMLDivElement>();
  const craftReveal = useReveal<HTMLDivElement>();
  const valuesReveal = useReveal<HTMLDivElement>();
  const shapesReveal = useReveal<HTMLDivElement>();

  const loadContent = useCallback(async () => {
    try {
      const data = await fetchHomeContent();
      const preloadHref = data.settings.heroVideoUrl
        ? data.settings.heroPosterUrl ?? data.settings.heroImageUrl
        : data.settings.heroImageUrl ?? data.settings.heroPosterUrl;
      if (preloadHref) applyHeroPreload(preloadHref);
      setContent(data);
    } catch {
      // Keep the built-in defaults so the page still renders.
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const res = await fetch(`${API_BASE}/api/products?limit=8&sort=newest`);
      if (!res.ok) throw new Error("Unable to load new rings.");
      const data = (await res.json()) as ProductsResponse;
      let items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        const fallback = await fetch(`${API_BASE}/api/products/featured`);
        if (!fallback.ok) throw new Error("Unable to load rings.");
        const fallbackData = (await fallback.json()) as ProductsResponse;
        items = Array.isArray(fallbackData.items) ? fallbackData.items : [];
      }
      setProducts(items);
    } catch {
      setProductsError("We couldn't load our rings right now. Please try again.");
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContent();
    void loadProducts();
  }, [loadContent, loadProducts]);

  useEffect(() => {
    let cancelled = false;
    fetchStoreSettings()
      .then((settings) => {
        if (!cancelled) setStoreSettings(settings);
      })
      .catch(() => {
        // The journey/promise block and engraving price stay hidden until settings load.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      document.head.querySelectorAll(`link[${HERO_PRELOAD_ATTR}]`).forEach((el) => el.remove());
    };
  }, []);

  const { settings, reviews, budgetTiles, builderShapes } = content;
  const tileColsClass = settings.styleTiles.length === 4 ? "md:grid-cols-4" : "md:grid-cols-5";
  const homeGalleryTile = settings.galleryTiles.find(isRenderableGalleryTile) ?? null;

  return (
    <Layout>
      <main>
        {/* 1. Announcement bar */}
        {settings.announcementEnabled && settings.announcementText.trim().length > 0 && (
          <section className="border-b border-white/10 bg-ink-900 text-white" aria-label="Announcement">
            <div className="container-page flex min-h-[44px] flex-wrap items-center justify-center gap-x-3 gap-y-0.5 py-1 text-center text-[11px] font-medium uppercase tracking-[0.16em]">
              <span>{settings.announcementText}</span>
              {settings.announcementLinkUrl && settings.announcementLinkLabel && (
                <AnnouncementLink
                  url={settings.announcementLinkUrl}
                  label={settings.announcementLinkLabel}
                />
              )}
            </div>
          </section>
        )}

        {/* 2. Hero */}
        <Hero settings={settings} reducedMotion={reducedMotion} />

        {/* 3. Brand statement */}
        <section className="bg-paper py-20 md:py-28" aria-labelledby="brand-statement-heading">
          <div
            ref={statementReveal.ref}
            className={`container-page ${statementReveal.className}`}
            style={statementReveal.style}
          >
            <div className="mx-auto max-w-4xl text-center">
              <div className="mx-auto h-px w-16 bg-gold" aria-hidden="true" />
              <h2
                id="brand-statement-heading"
                className="mt-8 font-serif text-3xl font-medium leading-[1.12] tracking-[-0.01em] text-ink-900 sm:text-4xl md:text-5xl"
              >
                {settings.statementLead}{" "}
                <em className="font-normal italic">{settings.statementItalic}</em>
              </h2>
              <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-ink-700">
                {settings.statementBody}
              </p>
            </div>
          </div>
        </section>

        {/* 4. Shop by style */}
        <section className="bg-ivory-50 py-16 md:py-24" aria-labelledby="shop-by-style-heading">
          <div ref={styleReveal.ref} className={styleReveal.className} style={styleReveal.style}>
            <div className="container-page">
              <div className="max-w-2xl">
                <Eyebrow>Find your shape</Eyebrow>
                <h2
                  id="shop-by-style-heading"
                  className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
                >
                  Shop by <em className="font-normal italic">style</em>
                </h2>
              </div>

              <div
                className={`-mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:mt-10 md:grid md:gap-5 md:overflow-visible md:px-0 md:pb-0 ${tileColsClass}`}
              >
                {settings.styleTiles.map((tile) => (
                  <Link
                    key={tile.style}
                    to={`/rings?style=${tile.style}`}
                    className="style-tile group relative block w-[72vw] max-w-[280px] shrink-0 snap-start overflow-hidden bg-ivory-100 focus-visible:outline-offset-4 md:w-auto md:max-w-none"
                  >
                    <div className="relative aspect-[3/4] overflow-hidden">
                      {tile.imageUrl ? (
                        <img
                          src={tile.imageUrl}
                          alt={`${tile.name} rings`}
                          width={600}
                          height={800}
                          loading="lazy"
                          decoding="async"
                          className="style-tile-img h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={STYLE_TILE_PLACEHOLDERS[tile.style]}
                          alt={`${tile.name} rings`}
                          width={600}
                          height={800}
                          loading="lazy"
                          decoding="async"
                          className="style-tile-img h-full w-full object-cover"
                        />
                      )}
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-ink-900/85 via-ink-900/20 to-transparent"
                        aria-hidden="true"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-4 text-white md:p-5">
                        <h3 className="font-serif text-2xl font-medium leading-tight md:text-[1.7rem]">
                          {tile.name}
                        </h3>
                        <span className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-white/95">
                          Shop now <span aria-hidden="true">&rarr;</span>
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Create Your Ring builder */}
        <CreateYourRingSection settings={settings} shapes={builderShapes} />

        {/* 5. New arrivals gallery */}
        <section
          id="new-rings"
          className="scroll-mt-24 bg-paper py-16 md:py-24"
          aria-labelledby="new-rings-heading"
        >
          <div
            ref={newArrivalsReveal.ref}
            className={`container-page ${newArrivalsReveal.className}`}
            style={newArrivalsReveal.style}
          >
            <div className="border-b border-line pb-4">
              <Eyebrow>The latest pieces</Eyebrow>
              <h2
                id="new-rings-heading"
                className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
              >
                New <em className="font-normal italic">arrivals</em>
              </h2>
            </div>

            <div className="mt-8 md:mt-10">
              {productsLoading && (
                <div
                  className={`-mx-5 grid grid-cols-2 gap-px border-y border-line bg-line sm:mx-0 ${
                    homeGalleryTile ? "lg:grid-cols-4" : "lg:grid-cols-3"
                  }`}
                  aria-label="Loading new rings"
                >
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className={index >= 4 ? "hidden lg:block" : ""}>
                      <ProductCardSkeleton />
                    </div>
                  ))}
                </div>
              )}

              {!productsLoading && productsError && (
                <ErrorState message={productsError} onRetry={loadProducts} />
              )}

              {!productsLoading && !productsError && products.length === 0 && (
                <EmptyState
                  title="No rings yet"
                  message="Our collection is being prepared. Please check back soon."
                />
              )}

              {!productsLoading && !productsError && products.length > 0 && (
                <div
                  className={`-mx-5 grid grid-cols-2 gap-px border-y border-line bg-line sm:mx-0 ${
                    homeGalleryTile ? "lg:grid-cols-4" : "lg:grid-cols-3"
                  }`}
                >
                  {homeGalleryTile ? (
                    <div className="order-last col-span-2 aspect-[4/5] bg-paper lg:order-first lg:col-span-1 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:aspect-auto">
                      <EditorialTile tile={homeGalleryTile} className="h-full w-full" />
                    </div>
                  ) : null}
                  {products.slice(0, 6).map((product, index) => (
                    <div
                      key={product.id}
                      className={`min-w-0 ${index >= 4 ? "hidden lg:block" : ""}`}
                    >
                      <GalleryProductCard product={product} className="h-full" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-10 flex justify-center">
              <LinkButton to="/rings">View all rings</LinkButton>
            </div>
          </div>
        </section>

        {/* Shop by budget */}
        <BudgetSection tiles={budgetTiles} />

        {/* 6. Craftsmanship split */}
        <section className="bg-ivory-50 py-16 md:py-24" aria-labelledby="craft-heading">
          <div className="container-page grid items-center gap-10 md:grid-cols-12 md:gap-14">
            <div className="md:col-span-6">
              <div className="relative aspect-[4/5] overflow-hidden bg-ivory-100">
                {settings.craftImageUrl ? (
                  <img
                    src={settings.craftImageUrl}
                    alt={settings.craftHeadline}
                    width={1000}
                    height={1250}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={DEFAULT_CRAFT_IMAGE}
                    alt={settings.craftHeadline}
                    width={1000}
                    height={1250}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
            </div>
            <div
              ref={craftReveal.ref}
              className={`md:col-span-6 ${craftReveal.className}`}
              style={craftReveal.style}
            >
              <Eyebrow>{settings.craftLabel}</Eyebrow>
              <h2
                id="craft-heading"
                className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
              >
                {settings.craftHeadline}
              </h2>
              <p className="mt-5 text-base leading-7 text-ink-700">{settings.craftParagraphOne}</p>
              <p className="mt-4 text-base leading-7 text-ink-700">{settings.craftParagraphTwo}</p>
              <div className="mt-8">
                <LinkButton to="/about">{settings.craftCtaLabel}</LinkButton>
              </div>
            </div>
          </div>
        </section>

        {/* Journey + Promise: reuses ring page sections and settings */}
        {settings.journeyPromiseEnabled && storeSettings?.ringPageSections ? (
          <JourneyPromiseSection sections={storeSettings.ringPageSections} />
        ) : null}

        {/* Make It Yours engraving */}
        {settings.engravingEnabled ? (
          <EngravingSection
            settings={settings}
            engravingPriceCents={storeSettings ? storeSettings.engravingPriceCents : null}
          />
        ) : null}

        {/* 7. Values banner */}
        <section
          className="relative isolate overflow-hidden bg-ink-900 text-white"
          aria-labelledby="values-heading"
        >
          {settings.valuesImageUrl ? (
            <img
              src={settings.valuesImageUrl}
              alt=""
              width={1600}
              height={900}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              aria-hidden="true"
            />
          ) : (
            <div className="values-banner-fallback absolute inset-0" aria-hidden="true" />
          )}
          <div className="absolute inset-0 bg-ink-900/70" aria-hidden="true" />
          <div
            ref={valuesReveal.ref}
            className={`container-page relative z-10 py-20 text-center md:py-28 ${valuesReveal.className}`}
            style={valuesReveal.style}
          >
            <h2
              id="values-heading"
              className="mx-auto max-w-3xl font-serif text-4xl font-medium leading-[1.05] text-white md:text-5xl"
            >
              {settings.valuesHeadline}
            </h2>
            <ul className="mx-auto mt-8 flex max-w-4xl flex-col items-center justify-center gap-3 text-sm leading-6 text-white/95 sm:flex-row sm:flex-wrap sm:gap-x-8 sm:gap-y-3">
              {[settings.valuesItemOne, settings.valuesItemTwo, settings.valuesItemThree].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                    {item}
                  </li>
                )
              )}
            </ul>
          </div>
        </section>

        {/* 8. Shop by shape */}
        <section className="bg-paper py-16 md:py-24" aria-labelledby="shop-by-shape-heading">
          <div
            ref={shapesReveal.ref}
            className={`container-page ${shapesReveal.className}`}
            style={shapesReveal.style}
          >
            <div className="max-w-2xl">
              <Eyebrow>Choose the cut</Eyebrow>
              <h2
                id="shop-by-shape-heading"
                className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
              >
                Shop by <em className="font-normal italic">shape</em>
              </h2>
              <p className="mt-4 text-base leading-7 text-ink-700">
                From the soft curve of an oval to the clean lines of an emerald cut — find the
                silhouette that feels like yours.
              </p>
            </div>

            <ul className="carousel-row -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-x-6 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:pb-0 md:grid-cols-6">
              {SHAPE_OPTIONS.map((shape) => (
                <li
                  key={shape.value}
                  className="flex w-[28vw] min-w-[92px] max-w-[124px] shrink-0 snap-start justify-center sm:w-auto sm:max-w-none sm:justify-start"
                >
                  <Link
                    to={`/rings?shape=${shape.value}`}
                    className="group flex min-h-[44px] flex-col items-center gap-3 text-center"
                    aria-label={`Shop ${shape.label} shape rings`}
                  >
                    <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full border border-line bg-ivory-50 p-2 text-ink-900 group-hover:border-gold md:h-[88px] md:w-[88px]">
                      <span className="gem-swatch flex h-full w-full items-center justify-center rounded-full">
                        <ShapeIcon shape={shape.value} className="h-10 w-10 md:h-11 md:w-11" />
                      </span>
                    </span>
                    <span className="max-w-[120px] text-xs font-medium uppercase leading-4 tracking-[0.12em] text-ink-900">
                      {shape.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Gift guide */}
        <GiftGuideSection settings={settings} />

        {/* 9. Reviews — only rendered once approved reviews exist */}
        {reviews.length > 0 && <ReviewsSection reviews={reviews} />}

        {/* 10. Newsletter above the footer */}
        <NewsletterSignup />
      </main>
    </Layout>
  );
}

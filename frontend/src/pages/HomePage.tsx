import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Layout } from "../components/Layout";
import { LinkButton } from "../components/LinkButton";
import { ProductCard } from "../components/ProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { NewsletterSignup } from "../components/NewsletterSignup";
import type { Product } from "../lib/types";
import { API_BASE } from "../lib/apiBase";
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

const STONES = [
  {
    value: "DIAMOND",
    label: "Diamond",
    background: "radial-gradient(circle at 32% 28%, #ffffff 0%, #e8eef5 36%, #b9c6d4 100%)",
  },
  {
    value: "SAPPHIRE",
    label: "Sapphire",
    background: "radial-gradient(circle at 32% 28%, #a9c7f2 0%, #2f5daa 46%, #142d5e 100%)",
  },
  {
    value: "EMERALD",
    label: "Emerald",
    background: "radial-gradient(circle at 32% 28%, #9be0b8 0%, #2e8b57 46%, #10442a 100%)",
  },
  {
    value: "RUBY",
    label: "Ruby",
    background: "radial-gradient(circle at 32% 28%, #ffb3ad 0%, #b22222 46%, #5a0d0d 100%)",
  },
  {
    value: "NONE",
    label: "None",
    background: "radial-gradient(circle at 32% 28%, #ffffff 0%, #ebe5db 55%, #c9c2b6 100%)",
  },
];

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

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const statementReveal = useReveal<HTMLDivElement>();
  const styleReveal = useReveal<HTMLDivElement>();
  const newArrivalsReveal = useReveal<HTMLDivElement>();
  const craftReveal = useReveal<HTMLDivElement>();
  const valuesReveal = useReveal<HTMLDivElement>();
  const stonesReveal = useReveal<HTMLDivElement>();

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
    return () => {
      document.head.querySelectorAll(`link[${HERO_PRELOAD_ATTR}]`).forEach((el) => el.remove());
    };
  }, []);

  const updateCarouselButtons = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateCarouselButtons();
    window.addEventListener("resize", updateCarouselButtons);
    return () => window.removeEventListener("resize", updateCarouselButtons);
  }, [updateCarouselButtons, products.length]);

  function scrollCarousel(direction: -1 | 1) {
    const el = carouselRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.8, 280);
    el.scrollBy({
      left: direction * distance,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }

  const { settings, reviews } = content;
  const tileColsClass = settings.styleTiles.length === 4 ? "md:grid-cols-4" : "md:grid-cols-5";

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

        {/* 5. New arrivals carousel */}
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
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
              <div>
                <Eyebrow>The latest pieces</Eyebrow>
                <h2
                  id="new-rings-heading"
                  className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
                >
                  New <em className="font-normal italic">arrivals</em>
                </h2>
              </div>
              <div className="flex items-center gap-4">
                <div className="hidden items-center gap-2 md:flex">
                  <button
                    type="button"
                    onClick={() => scrollCarousel(-1)}
                    disabled={!canScrollLeft}
                    aria-label="Scroll new arrivals left"
                    aria-controls="new-arrivals-carousel"
                    className="inline-flex h-11 w-11 items-center justify-center border border-line text-ink-900 transition-colors hover:border-ink-900 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <span aria-hidden="true">&larr;</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCarousel(1)}
                    disabled={!canScrollRight}
                    aria-label="Scroll new arrivals right"
                    aria-controls="new-arrivals-carousel"
                    className="inline-flex h-11 w-11 items-center justify-center border border-line text-ink-900 transition-colors hover:border-ink-900 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
                <Link
                  to="/rings"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-[11px] font-medium uppercase tracking-wideish text-ink-900 hover:underline hover:decoration-gold hover:underline-offset-4"
                >
                  View all <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </div>

            <div className="mt-8 md:mt-10">
              {productsLoading && (
                <div
                  className="flex gap-4 overflow-hidden md:gap-6"
                  aria-label="Loading new rings"
                >
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={index}
                      className="w-[68vw] max-w-[260px] shrink-0 sm:w-[44vw] md:w-[300px]"
                    >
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
                  ref={carouselRef}
                  id="new-arrivals-carousel"
                  onScroll={updateCarouselButtons}
                  className="carousel-row -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:mx-0 md:gap-6 md:px-0"
                >
                  {products.slice(0, 8).map((product) => (
                    <div
                      key={product.id}
                      className="w-[68vw] max-w-[260px] shrink-0 snap-start sm:w-[44vw] md:w-[300px]"
                    >
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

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

        {/* 8. Shop by stone */}
        <section className="bg-paper py-16 md:py-24" aria-labelledby="shop-by-stone-heading">
          <div
            ref={stonesReveal.ref}
            className={`container-page ${stonesReveal.className}`}
            style={stonesReveal.style}
          >
            <div className="max-w-2xl">
              <Eyebrow>Find your stone</Eyebrow>
              <h2
                id="shop-by-stone-heading"
                className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
              >
                Shop by <em className="font-normal italic">stone</em>
              </h2>
              <p className="mt-4 text-base leading-7 text-ink-700">
                From the quiet brilliance of a diamond to the deep colour of a sapphire — choose
                the stone that feels like yours.
              </p>
            </div>

            <ul className="carousel-row -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-x-6 sm:gap-y-8 sm:overflow-visible sm:px-0 sm:pb-0 md:grid-cols-5">
              {STONES.map((stone) => (
                <li
                  key={stone.value}
                  className="flex w-[30vw] min-w-[104px] max-w-[130px] shrink-0 snap-start justify-center sm:w-auto sm:max-w-none sm:justify-start"
                >
                  <Link
                    to={`/rings?stone=${stone.value}`}
                    className="group flex min-h-[44px] flex-col items-center gap-3 text-center"
                    aria-label={`Shop ${stone.label} rings`}
                  >
                    <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full border border-line p-1.5 group-hover:border-gold md:h-[88px] md:w-[88px]">
                      <span
                        className="gem-swatch block h-full w-full rounded-full"
                        style={{ background: stone.background }}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="text-xs font-medium uppercase tracking-[0.16em] text-ink-900">
                      {stone.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 9. Reviews — only rendered once approved reviews exist */}
        {reviews.length > 0 && <ReviewsSection reviews={reviews} />}

        {/* 10. Newsletter above the footer */}
        <NewsletterSignup />
      </main>
    </Layout>
  );
}

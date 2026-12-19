import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { Layout } from "../components/Layout";
import { NewsletterSignup } from "../components/NewsletterSignup";
import { EngravingSection, GiftGuideSection } from "../components/HomeShopSections";
import {
  AnnouncementBar,
  HeroSlider,
  JerliaWaySection,
  KnowBeforeYouSay,
  ProductTabsSection,
  QuoteBand,
  ShapesSection,
  ShopByStyle,
  TrustMarquee,
} from "../components/HomeSections";
import { fetchStoreSettings, type StoreSettings } from "../lib/checkoutApi";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useReveal } from "../lib/useReveal";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";
import {
  DEFAULT_HOME_CONTENT,
  fetchHomeContent,
  type HeroSlide,
  type HomeContent,
  type PublicReview,
} from "../lib/homeApi";

const HERO_PRELOAD_ATTR = "data-hero-preload";

function heroPreloadHref(slide: HeroSlide | undefined): string | null {
  if (!slide) return null;
  if (slide.videoUrl) return slide.posterUrl ?? slide.imageUrl ?? null;
  return slide.imageUrl ?? slide.posterUrl ?? null;
}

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

function StarRating({ rating }: { rating: number }) {
  const rounded = Math.max(1, Math.min(5, Math.round(rating)));
  return (
    <div
      className="flex items-center gap-1 text-brass"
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

/** Reviews only ever render once at least one is approved. */
function ReviewsSection({ reviews }: { reviews: PublicReview[] }) {
  const reveal = useReveal<HTMLDivElement>();
  if (reviews.length === 0) return null;
  return (
    <section className="bg-parchment py-16 md:py-24" aria-labelledby="reviews-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="mx-auto max-w-2xl text-center">
          <p className="label-caps">In their words</p>
          <h2
            id="reviews-heading"
            className="mt-4 font-display text-4xl leading-[1.05] text-olive md:text-5xl"
          >
            Loved &amp; <em className="font-accent text-brass">worn</em>
          </h2>
        </div>
        <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reviews.slice(0, 6).map((review) => (
            <li key={review.id} className="flex h-full flex-col border border-hairline bg-linen p-6">
              <StarRating rating={review.rating} />
              <blockquote className="mt-4 flex-1 text-sm leading-7 text-stone">
                &ldquo;{review.text}&rdquo;
              </blockquote>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-olive">
                {review.name}
                {review.city ? ` \u00b7 ${review.city}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HomePage() {
  useDocumentTitle("Jerlia | Heirloom Rings, Made to Order", { canonicalPath: "/" });
  const reducedMotion = usePrefersReducedMotion();
  const location = useLocation();
  const deepLinkHandledRef = useRef(false);

  const [content, setContent] = useState<HomeContent>(DEFAULT_HOME_CONTENT);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  // The hero paints immediately from defaults; the below-the-fold sections
  // mount once the editable home content has loaded (or failed to load).
  const [belowFoldReady, setBelowFoldReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchHomeContent()
      .then((data) => {
        if (cancelled) return;
        const href = heroPreloadHref(data.settings.heroSlides[0]);
        if (href) applyHeroPreload(href);
        setContent(data);
        setBelowFoldReady(true);
      })
      .catch(() => {
        // Keep built-in defaults so the page still renders.
        if (!cancelled) setBelowFoldReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchStoreSettings()
      .then((settings) => {
        if (!cancelled) setStoreSettings(settings);
      })
      .catch(() => {
        // Lead time falls back to the default 15 days until settings load.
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

  // Deep links such as /#gift-guide and /#engraving arrive before the editable
  // sections below the fold have mounted, so ScrollToTop cannot find them yet.
  // Once the content is ready, scroll to the linked section on first load.
  // Later hash changes on this page are scrolled by Header's own handler.
  useEffect(() => {
    if (!belowFoldReady || deepLinkHandledRef.current) return;
    deepLinkHandledRef.current = true;
    if (!location.hash) return;
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (target) target.scrollIntoView({ behavior: "instant", block: "start" });
  }, [belowFoldReady, location.hash]);

  const { settings, reviews, productTabs } = content;
  const dispatchDays = storeSettings?.ringPageSections.timeline.defaultDispatchDays ?? 15;

  return (
    <Layout>
      <main>
        {/* 1. Announcement bar: rotating messages on brass */}
        {settings.announcementEnabled ? (
          <AnnouncementBar
            messages={settings.announcementMessages}
            reducedMotion={reducedMotion}
          />
        ) : null}

        {/* 2. Arch hero on linen with rotating badge */}
        <HeroSlider slides={settings.heroSlides} reducedMotion={reducedMotion} settings={settings} />

        {/* 3. Trust ribbon on olive-night */}
        <TrustMarquee items={settings.trustItems} />

        {belowFoldReady ? (
          <>
            {/* 4. Chapter I: Choose your silhouette */}
            <ShapesSection shapes={content.shapes} shapeProducts={content.shapeProducts} />

            {/* 5. Chapter II: The collection */}
            <ProductTabsSection tabs={productTabs} />

            {/* 6. Quote band with slow parallax */}
            <QuoteBand imageUrl={settings.quoteImageUrl} text={settings.quoteText} />

            {/* 7. Chapter III: Shop by style */}
            <ShopByStyle tiles={settings.styleTiles} />

            {/* 8. Chapter IV: From our atelier */}
            <JerliaWaySection steps={settings.jerliaWay} dispatchDays={dispatchDays} />

            {/* 9. Engraving on olive-night */}
            {settings.engravingEnabled ? (
              <EngravingSection
                settings={settings}
                engravingPriceCents={storeSettings ? storeSettings.engravingPriceCents : null}
              />
            ) : null}

            {/* 10. Gift guide */}
            <GiftGuideSection settings={settings} />

            {/* 11. Know before you say yes: education cards + FAQ */}
            <KnowBeforeYouSay faqs={settings.faqs} dispatchDays={dispatchDays} />

            {/* 12. Reviews: only once approved reviews exist */}
            {reviews.length > 0 ? <ReviewsSection reviews={reviews} /> : null}

            {/* 13. Newsletter on brass */}
            <NewsletterSignup imageUrl={settings.newsletterImageUrl} />
          </>
        ) : null}
      </main>
    </Layout>
  );
}

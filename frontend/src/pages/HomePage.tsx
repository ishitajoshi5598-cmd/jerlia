import { useEffect, useState } from "react";
import { Layout } from "../components/Layout";
import { NewsletterSignup } from "../components/NewsletterSignup";
import { EngravingSection, GiftGuideSection } from "../components/HomeShopSections";
import {
  AnnouncementBar,
  HeroSlider,
  JerliaWaySection,
  KnowBeforeYouSay,
  MomentsMosaic,
  ProductTabsSection,
  ShapesSection,
  ShopByStyle,
  SignatureSpotlight,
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

/** Reviews only ever render once at least one is approved. */
function ReviewsSection({ reviews }: { reviews: PublicReview[] }) {
  const reveal = useReveal<HTMLDivElement>();
  if (reviews.length === 0) return null;
  return (
    <section className="bg-paper py-16 md:py-24" aria-labelledby="reviews-heading">
      <div ref={reveal.ref} className={`container-page ${reveal.className}`} style={reveal.style}>
        <div className="mx-auto max-w-2xl text-center">
          <p className="label-gold">In their words</p>
          <h2
            id="reviews-heading"
            className="mt-3 font-display text-4xl font-medium leading-[1.04] text-ink-900 md:text-5xl"
          >
            Loved &amp; <em className="font-accent italic">worn</em>
          </h2>
        </div>
        <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reviews.slice(0, 6).map((review) => (
            <li key={review.id} className="flex h-full flex-col border border-line bg-ivory-50 p-6">
              <StarRating rating={review.rating} />
              <blockquote className="mt-4 flex-1 text-sm leading-7 text-ink-700">
                &ldquo;{review.text}&rdquo;
              </blockquote>
              <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.16em] text-ink-900">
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
  useDocumentTitle("Jerlia | Fine rings", { canonicalPath: "/" });
  const reducedMotion = usePrefersReducedMotion();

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
        // The engraving price stays hidden until settings load.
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

  const { settings, reviews, productTabs, signatureProduct } = content;

  return (
    <Layout>
      <main>
        {/* 1. Announcement bar: rotating messages on sapphire */}
        {settings.announcementEnabled ? (
          <AnnouncementBar
            messages={settings.announcementMessages}
            reducedMotion={reducedMotion}
          />
        ) : null}

        {/* 2. Full-bleed hero slider */}
        <HeroSlider slides={settings.heroSlides} reducedMotion={reducedMotion} />

        {/* 3. Trust marquee on pearl */}
        <TrustMarquee items={settings.trustItems} />

        {belowFoldReady ? (
          <>
            {/* 4. Shop by style */}
            <ShopByStyle tiles={settings.styleTiles} />

            {/* 5. Signature ring spotlight on sapphire */}
            <SignatureSpotlight settings={settings} product={signatureProduct} />

            {/* 6. Product tabs: New in / Best sellers / Engagement / Bands */}
            <ProductTabsSection tabs={productTabs} />

            {/* 7. Shapes on sapphire */}
            <ShapesSection shapes={content.shapes} />

            {/* 8. Moments mosaic (hidden until at least three photos have images) */}
            <MomentsMosaic photos={settings.momentsMosaic} />

            {/* 9. The Jerlia Way */}
            <JerliaWaySection steps={settings.jerliaWay} />

            {/* 10. Engraving */}
            {settings.engravingEnabled ? (
              <EngravingSection
                settings={settings}
                engravingPriceCents={storeSettings ? storeSettings.engravingPriceCents : null}
              />
            ) : null}

            {/* 11. Gift guide */}
            <GiftGuideSection settings={settings} />

            {/* 12. Know before you say yes: education cards + FAQ */}
            <KnowBeforeYouSay faqs={settings.faqs} />

            {/* 13. Reviews: only once approved reviews exist */}
            {reviews.length > 0 ? <ReviewsSection reviews={reviews} /> : null}

            {/* 14. Newsletter on sapphire */}
            <NewsletterSignup />
          </>
        ) : null}
      </main>
    </Layout>
  );
}

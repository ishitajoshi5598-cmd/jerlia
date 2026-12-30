import { RingGallery } from "../components/RingShowcase";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { Layout } from "../components/Layout";
import { QuestionsSection } from "../components/QuestionsSection";
import { RingApartSection } from "../components/RingApartSection";
import { GiftGuideSection, ShopByCategorySection } from "../components/HomeShopSections";
import {
  AnnouncementBar,
  HeroSlider,
  MadeToOrderSection,
  NewInSection,
  ShapeRow,
} from "../components/HomeSections";
import { fetchStoreSettings, type StoreSettings } from "../lib/checkoutApi";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { organizationJsonLd } from "../lib/seo";
import { JsonLd } from "../components/JsonLd";
import { uploadSrcSet } from "../lib/responsiveImage";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";
import {
  DEFAULT_HOME_CONTENT,
  fetchHomeContent,
  type HeroSlide,
  type HomeContent,
} from "../lib/homeApi";

const HERO_PRELOAD_ATTR = "data-hero-preload";
const HERO_IMAGE_SIZES = "(min-width: 1024px) 58vw, 100vw";

function heroPreloadHref(slide: HeroSlide | undefined): string | null {
  if (!slide) return null;
  if (slide.videoUrl) return slide.posterUrl ?? slide.imageUrl ?? null;
  return slide.imageUrl ?? slide.posterUrl ?? null;
}

function applyHeroPreload(src: string) {
  document.head.querySelectorAll(`link[${HERO_PRELOAD_ATTR}]`).forEach((el) => el.remove());
  // Uploaded images are preloaded as the same WebP srcset the hero renders.
  const srcset = uploadSrcSet(src, "webp");
  const staticPreload = document.getElementById("hero-default-preload");
  if (staticPreload) {
    // The bundled preload in index.html already covers this exact image.
    const covered = srcset
      ? staticPreload.getAttribute("imagesrcset") === srcset
      : staticPreload.getAttribute("href") === src;
    if (covered) return;
    staticPreload.remove();
  }
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  if (srcset) {
    link.setAttribute("imagesrcset", srcset);
    link.setAttribute("imagesizes", HERO_IMAGE_SIZES);
  } else {
    link.href = src;
  }
  link.setAttribute("fetchpriority", "high");
  link.setAttribute(HERO_PRELOAD_ATTR, "true");
  document.head.appendChild(link);
}

export function HomePage() {
  const reducedMotion = usePrefersReducedMotion();
  const location = useLocation();
  const deepLinkHandledRef = useRef(false);

  const [content, setContent] = useState<HomeContent>(DEFAULT_HOME_CONTENT);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  // The hero paints immediately from defaults; the below-the-fold sections
  // mount once the editable home content has loaded (or failed to load).
  const [belowFoldReady, setBelowFoldReady] = useState(false);

  useDocumentTitle("Aaveri | Rings Made to Order", {
    canonicalPath: "/",
    image: content.settings.heroSlides[0]?.imageUrl ?? undefined,
  });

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

  // Deep links such as /#gift-guide arrive before the editable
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

  const { settings, productTabs } = content;
  const dispatchDays = storeSettings?.ringPageSections.timeline.defaultDispatchDays ?? 15;
  const dutyPercent = storeSettings ? storeSettings.importDutyRateBps / 100 : undefined;

  return (
    <Layout>
      <JsonLd id="organization-jsonld" data={organizationJsonLd(window.location.origin)} />
      <main>
        {/* Announcement bar stays at the top, on midnight. */}
        {settings.announcementEnabled ? (
          <AnnouncementBar messages={settings.announcementMessages} />
        ) : null}

        {/* 1. Hero */}
        <HeroSlider slides={settings.heroSlides} reducedMotion={reducedMotion} settings={settings} />

        {belowFoldReady ? (
          <>
            {/* 2. Shop by category */}
            <ShopByCategorySection categories={content.categories} />

            {/* 3. Shop by shape */}
            <ShapeRow shapes={content.shapes} />

            {/* 3. New in */}
            <NewInSection tabs={productTabs} />

            <RingGallery />

            {/* 4. The ring taken apart */}
            <RingApartSection />

            {/* 5. Made to order */}
            <MadeToOrderSection
              steps={settings.jerliaWay}
              dispatchDays={dispatchDays}
              shippingCents={storeSettings?.shippingFeeCents}
              dutyPercent={dutyPercent}
            />

            {/* 6. Gift guide */}
            <GiftGuideSection settings={settings} />

            {/* 7. Questions. The newsletter form lives in the footer. */}
            <QuestionsSection faqs={settings.faqs} dispatchDays={dispatchDays} />
          </>
        ) : null}
      </main>
    </Layout>
  );
}

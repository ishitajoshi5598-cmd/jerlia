import { useEffect, useState } from "react";
import { Link } from "react-router";
import { SHAPE_OPTIONS } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import {
  type AnnouncementMessage,
  type HeroSlide,
  type HomeSettings,
  type JerliaWayStep,
  type PublicProductTab,
  type PublicShapeCount,
} from "../lib/homeApi";
import { HeroHeadline, MediaPlaceholder } from "./Atelier";
import { ResponsiveImage } from "./ResponsiveImage";
import { GalleryProductCard } from "./GalleryProductCard";
import { ShapeIcon } from "./ShapeIcon";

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

/* 1. Announcement bar: midnight ground, paper text, rotating messages. */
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
      className="bg-midnight text-paper"
      aria-label="Announcements"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-page flex min-h-[44px] items-center justify-center gap-3 py-1.5 text-center">
        <p
          key={message.id}
          className="flex flex-wrap items-center justify-center gap-x-3 text-xs tracking-[0.06em] text-paper"
          aria-live="polite"
        >
          <span>{message.text}</span>
          {message.linkUrl && message.linkLabel ? (
            <SmartLink
              to={message.linkUrl}
              className="inline-flex min-h-[44px] items-center text-paper underline decoration-paper/50 underline-offset-4 transition-colors hover:decoration-paper"
            >
              {message.linkLabel}
            </SmartLink>
          ) : null}
        </p>
      </div>
    </section>
  );
}

/* 2. Hero: asymmetric 5/7 split, photo right, short headline with one
   hand-underlined word, one sentence and two buttons. */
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

  return (
    <section
      className="relative overflow-hidden bg-paper"
      aria-label="Featured rings"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="container-page grid items-center gap-8 py-8 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:py-16">
        <div className="order-2 min-w-0 lg:order-1 lg:col-span-5">
          <h1 className="max-w-xl font-display text-[2.4rem] leading-[1.04] tracking-[-0.02em] text-midnight sm:text-5xl lg:text-[3.5rem]">
            <HeroHeadline text={headline} />
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-stone">{line}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <SmartLink to={primaryUrl} className="btn-primary">
              {primaryLabel}
            </SmartLink>
            <SmartLink to={secondaryUrl} className="btn-secondary">
              {secondaryLabel}
            </SmartLink>
          </div>

          {count > 1 ? (
            <div className="mt-8 flex items-center gap-1" role="group" aria-label="Hero slides">
              {slides.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Show slide ${index + 1} of ${count}`}
                  aria-current={index === active}
                  onClick={() => setActive(index)}
                  className="inline-flex h-11 w-11 items-center justify-center focus-visible:outline-offset-2"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-[2px] transition-colors duration-300 ${
                      index === active ? "w-7 bg-blue" : "w-4 bg-line"
                    }`}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="order-1 min-w-0 lg:order-2 lg:col-span-7">
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-mist sm:aspect-[16/11] lg:aspect-[4/3]">
            {slides.length === 0 ? (
              <MediaPlaceholder label={settings.heroLabel} />
            ) : (
              slides.map((item, index) => {
                const isActive = index === active;
                return (
                  <div
                    key={item.id}
                    className={`absolute inset-0 bg-mist transition-opacity duration-700 ${
                      isActive ? "opacity-100" : "pointer-events-none opacity-0"
                    }`}
                    aria-hidden={!isActive}
                  >
                    {item.videoUrl ? (
                      <video
                        className="h-full w-full object-cover"
                        poster={item.posterUrl ?? item.imageUrl ?? undefined}
                        width={1200}
                        height={900}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload={index === 0 ? "auto" : "metadata"}
                        style={{ objectPosition: `${item.focusX} ${item.focusY}` }}
                      >
                        <source src={item.videoUrl} type="video/mp4" />
                      </video>
                    ) : item.imageUrl ? (
                      <ResponsiveImage
                        src={item.imageUrl}
                        alt={index === 0 ? "Jerlia rings" : ""}
                        width={1200}
                        height={900}
                        sizes="(min-width: 1024px) 58vw, 100vw"
                        loading={index === 0 ? "eager" : "lazy"}
                        fetchPriority={index === 0 ? "high" : undefined}
                        className="h-full w-full object-cover"
                        style={{ objectPosition: `${item.focusX} ${item.focusY}` }}
                      />
                    ) : (
                      <MediaPlaceholder label={item.label} />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* 3. Shop by shape: one horizontal row of the twelve line illustrations. */
export function ShapeRow({ shapes }: { shapes: PublicShapeCount[] }) {
  const countFor = (value: string) => shapes.find((shape) => shape.value === value)?.count ?? 0;

  return (
    <section aria-labelledby="shape-row-heading" className="bg-paper pb-4 pt-10 sm:pt-12">
      <div className="container-page">
        <div className="flex items-end justify-between gap-4 border-t border-line pt-8 sm:pt-10">
          <div>
            <p className="eyebrow">The twelve cuts</p>
            <h2 id="shape-row-heading" className="section-title mt-2">
              Shop by shape
            </h2>
          </div>
          <Link
            to="/shapes"
            className="inline-flex min-h-[44px] items-center gap-2 text-[13px] font-medium text-blue transition-colors hover:text-midnight"
          >
            All shapes <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>

        <ul className="no-scrollbar -mx-5 mt-6 flex snap-x snap-mandatory gap-1 overflow-x-auto px-5 pb-2 sm:mx-0 sm:gap-2 sm:px-0 xl:grid xl:grid-cols-12 xl:overflow-visible">
          {SHAPE_OPTIONS.map((shape) => {
            const count = countFor(shape.value);
            return (
              <li key={shape.value} className="min-w-0 shrink-0 snap-start xl:shrink">
                <Link
                  to={`/rings?shape=${encodeURIComponent(shape.value)}`}
                  className="group flex min-h-[44px] w-[84px] flex-col items-center gap-2 px-1 py-2 text-center xl:w-auto"
                  aria-label={`Shop ${shape.label} rings, ${count} ${
                    count === 1 ? "ring" : "rings"
                  }`}
                >
                  <ShapeIcon
                    shape={shape.value}
                    className="h-10 w-10 text-blue transition-transform duration-300 group-hover:-translate-y-0.5"
                  />
                  <span className="min-h-[2.4em] text-[13px] leading-tight text-midnight">
                    {shape.label}
                  </span>
                  <span className="text-xs text-stone">
                    {count} {count === 1 ? "ring" : "rings"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* 4. New in: four product cards and a link to the full catalogue. */
export function NewInSection({ tabs }: { tabs: PublicProductTab[] }) {
  const newIn = tabs[0]?.products ?? [];
  return (
    <section aria-labelledby="new-in-heading" className="bg-paper py-12 sm:py-16 md:py-20">
      <div className="container-page">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Just added</p>
            <h2 id="new-in-heading" className="section-title mt-2">
              New in
            </h2>
          </div>
          <Link
            to="/rings"
            className="inline-flex min-h-[44px] items-center gap-2 text-[13px] font-medium text-blue transition-colors hover:text-midnight"
          >
            View all rings <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>

        {newIn.length > 0 ? (
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:gap-6 lg:grid-cols-4">
            {newIn.slice(0, 4).map((product) => (
              <li key={product.id} className="min-w-0">
                <GalleryProductCard product={product} className="h-full" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-sm leading-6 text-stone">
            New rings are on their way.{" "}
            <Link to="/rings" className="text-blue underline underline-offset-4">
              Browse the collection
            </Link>{" "}
            in the meantime.
          </p>
        )}
      </div>
    </section>
  );
}

/* 5. Made to order, explained: photo left, three concrete steps right. */
export function MadeToOrderSection({
  steps,
  dispatchDays = 15,
  shippingCents,
  dutyPercent,
}: {
  steps: JerliaWayStep[];
  dispatchDays?: number;
  shippingCents?: number;
  dutyPercent?: number;
}) {
  const chosen = steps.length >= 4 ? steps.slice(1, 4) : steps.slice(0, 3);
  const photo = steps[2]?.imageUrl ?? steps[0]?.imageUrl ?? null;
  const notes = [
    "We check your metal, size and stone within 24 hours.",
    `We make your ring in about ${dispatchDays} days.`,
    `Insured to the USA${
      shippingCents && shippingCents > 0 ? ` from ${formatPriceCents(shippingCents)}` : ""
    }. Duties${dutyPercent ? ` (${dutyPercent}%)` : ""} are shown at checkout.`,
  ];

  return (
    <section aria-labelledby="made-to-order-heading" className="bg-white py-12 sm:py-16 md:py-20">
      <div className="container-page grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="min-w-0 lg:col-span-5">
          <div className="relative aspect-[4/5] w-full overflow-hidden bg-mist sm:aspect-[16/11] lg:aspect-[4/5]">
            {photo ? (
              <ResponsiveImage
                src={photo}
                alt=""
                width={800}
                height={1000}
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="h-full w-full object-cover"
              />
            ) : (
              <MediaPlaceholder label="Made to order" />
            )}
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <p className="eyebrow">How it works</p>
          <h2 id="made-to-order-heading" className="section-title mt-2">
            Made to order, explained
          </h2>
          <p className="lede mt-4 max-w-xl">
            Every ring is made for your order in India, then shipped insured to the USA.
            Here is what happens after you pay.
          </p>

          <ol className="mt-8 space-y-0">
            {chosen.map((step, index) => (
              <li key={step.id} className="grid grid-cols-[32px_minmax(0,1fr)] gap-4 border-t border-line py-5">
                <span className="pt-0.5 font-display text-lg leading-none text-blue">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-xl leading-snug text-midnight">
                    {formatLeadTime(step.title, dispatchDays)}
                  </h3>
                  {index === 2 ? (
                    <p className="mt-1 text-sm leading-6 text-stone">{notes[2]}</p>
                  ) : (
                    <p className="mt-1 text-sm leading-6 text-stone">
                      {formatLeadTime(step.text, dispatchDays)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>

          <Link
            to="/ring-size-guide"
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-[13px] font-medium text-blue transition-colors hover:text-midnight"
          >
            Check your ring size before you order <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

import { useEffect, useState } from "react";
import { Link } from "react-router";
import { SHAPE_OPTIONS } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import { formatStoneSize, stoneSizeMm } from "../lib/stoneGeometry";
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
import { StoneDrawing } from "./graphics/StoneDrawing";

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

/* 1. Announcement bar: every message side by side on a wide screen, one at a
   time on a phone, where the reader moves on by hand. Nothing moves alone. */
export function AnnouncementBar({ messages }: { messages: AnnouncementMessage[] }) {
  const [index, setIndex] = useState(0);
  const count = messages.length;
  if (count === 0) return null;
  const current = index % count;

  return (
    <section className="on-dark bg-midnight text-paper" aria-label="Announcements">
      <div className="container-page flex min-h-[44px] items-center justify-between gap-2 md:justify-center">
        <ul className="flex min-w-0 flex-1 flex-wrap items-center md:justify-between md:gap-x-10">
          {messages.map((message, position) => (
            <li
              key={message.id}
              className={`items-center gap-x-2 text-[13px] leading-5 ${
                position === current ? "flex" : "hidden md:flex"
              }`}
            >
              <span>{message.text}</span>
              {message.linkUrl && message.linkLabel ? (
                <SmartLink
                  to={message.linkUrl}
                  className="inline-flex min-h-[44px] items-center underline decoration-paper/50 underline-offset-4 transition-colors hover:decoration-paper"
                >
                  {message.linkLabel}
                </SmartLink>
              ) : null}
            </li>
          ))}
        </ul>
        {count > 1 ? (
          <button
            type="button"
            onClick={() => setIndex((value) => value + 1)}
            className="-mr-2 inline-flex min-h-[44px] shrink-0 items-center px-2 text-[13px] tabular-nums text-serenity md:hidden"
            aria-label={`Show the next message. Now showing ${current + 1} of ${count}.`}
          >
            Next
          </button>
        ) : null}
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
  // Resting under the pointer is a courtesy; stopping is the reader's choice.
  const [resting, setResting] = useState(false);
  const [stopped, setStopped] = useState(false);
  const count = slides.length;

  useEffect(() => {
    if (reducedMotion || count <= 1 || resting || stopped) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % count);
    }, 6800);
    return () => window.clearInterval(timer);
  }, [count, resting, stopped, reducedMotion]);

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
      onMouseEnter={() => setResting(true)}
      onMouseLeave={() => setResting(false)}
    >
      <div className="container-page grid items-center gap-8 py-8 sm:py-12 lg:grid-cols-12 lg:gap-12 lg:py-16">
        <div className="order-2 min-w-0 lg:order-1 lg:col-span-5">
          <h1 className="max-w-xl text-[clamp(2.75rem,1.5rem+4.3vw,5rem)] leading-[1] text-midnight">
            <HeroHeadline text={headline} />
          </h1>
          <p className="mt-6 max-w-md text-[17px] leading-7 text-stone">{line}</p>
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
                  onClick={() => {
                    setActive(index);
                    setStopped(true);
                  }}
                  className="inline-flex h-11 w-11 items-center justify-center focus-visible:outline-offset-[-4px]"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-[2px] w-7 transition-colors duration-300 ${
                      index === active ? "bg-blue" : "bg-field/50"
                    }`}
                  />
                </button>
              ))}
              {reducedMotion ? null : (
                <button
                  type="button"
                  onClick={() => setStopped((value) => !value)}
                  className="ml-2 inline-flex min-h-[44px] items-center gap-2 px-2 text-[13px] text-stone transition-colors hover:text-midnight"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                    {stopped ? <path d="M2.5 1v10l8-5z" /> : <path d="M2 1h2.6v10H2zM7.4 1H10v10H7.4z" />}
                  </svg>
                  {stopped ? "Play" : "Pause"}
                </button>
              )}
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

/** The pair in a toi et moi ring: two half carat stones, one carat together. */
const PAIR = ["PEAR", "EMERALD"] as const;
const ROW_HEIGHT = 64;

/* 3. Shop by shape: the twelve cuts at one carat, all drawn equally tall. */
export function ShapeRow({ shapes }: { shapes: PublicShapeCount[] }) {
  const countFor = (value: string) => shapes.find((shape) => shape.value === value)?.count ?? 0;

  return (
    <section aria-labelledby="shape-row-heading" className="bg-white py-14 sm:py-20">
      <div className="container-page">
        <div className="grid gap-x-12 gap-y-4 lg:grid-cols-12 lg:items-end">
          <h2 id="shape-row-heading" className="section-title lg:col-span-6">
            Shop by shape
          </h2>
          <p className="max-w-lg text-base leading-7 text-stone lg:col-span-6">
            Choose the outline you like. The figure under each one is its typical length at one
            carat.
          </p>
        </div>

        <ul className="no-scrollbar -mx-5 mt-10 flex snap-x snap-proximity items-end overflow-x-auto border-b border-line px-5 sm:mx-0 sm:px-0 xl:grid xl:grid-cols-12 xl:overflow-visible">
          {SHAPE_OPTIONS.map((shape) => {
            const count = countFor(shape.value);
            const size = stoneSizeMm(shape.value, 1);
            return (
              <li key={shape.value} className="min-w-0 shrink-0 snap-start xl:shrink">
                <Link
                  to={`/rings?shape=${encodeURIComponent(shape.value)}`}
                  className="group flex w-[108px] flex-col items-center pb-5 text-center focus-visible:outline-offset-[-3px] xl:w-auto"
                  aria-label={`Shop ${shape.label} rings, ${count} ${count === 1 ? "ring" : "rings"}${
                    size ? `. One carat is about ${formatStoneSize(size)}` : ""
                  }`}
                >
                  <span className="flex h-24 items-end justify-center gap-0.5 text-blue transition-transform duration-300 ease-soft group-hover:-translate-y-1">
                    {size ? (
                      <StoneDrawing
                        shape={shape.value}
                        size={size}
                        pxPerMm={ROW_HEIGHT / size.length}
                      />
                    ) : (
                      PAIR.map((stone) => {
                        const half = stoneSizeMm(stone, 0.5);
                        return half ? (
                          <StoneDrawing
                            key={stone}
                            shape={stone}
                            size={half}
                            pxPerMm={ROW_HEIGHT / half.length}
                          />
                        ) : null;
                      })
                    )}
                  </span>
                  <span className="mt-4 flex min-h-[2.6em] items-start justify-center text-sm leading-tight text-midnight underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-midnight/50">
                    {shape.label}
                  </span>
                  <span className="text-[13px] tabular-nums text-blue">
                    {size ? `${size.length.toFixed(1)} mm` : "two stones"}
                  </span>
                  <span className="mt-0.5 text-[13px] text-stone">
                    {count} {count === 1 ? "ring" : "rings"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link to="/shapes" className="link-more mt-4">
          Compare every shape
        </Link>
      </div>
    </section>
  );
}

/* 4. New in: four product cards and a link to the full catalogue. */
export function NewInSection({ tabs }: { tabs: PublicProductTab[] }) {
  const newIn = tabs[0]?.products ?? [];
  return (
    <section aria-labelledby="new-in-heading" className="bg-paper py-14 sm:py-20">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <h2 id="new-in-heading" className="section-title">
            New in
          </h2>
          <Link to="/rings" className="link-more">
            View all rings
          </Link>
        </div>

        {newIn.length > 0 ? (
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:gap-6 lg:grid-cols-4">
            {newIn.slice(0, 4).map((product) => (
              <li key={product.id} className="min-w-0">
                <GalleryProductCard product={product} className="h-full" showMetals={false} />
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

/* 5. Made to order: the photo, and three steps hung on one measured line. */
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
    <section aria-labelledby="made-to-order-heading" className="bg-white py-14 sm:py-20 lg:py-24">
      <div className="container-page grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="min-w-0 lg:order-2 lg:col-span-5">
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

        <div className="min-w-0 lg:order-1 lg:col-span-7 lg:pr-8">
          <h2 id="made-to-order-heading" className="section-title">
            Made after you order it
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-stone">
            Your ring does not exist yet. We make it in India for you, in your size, then ship it
            insured to the USA.
          </p>

          <ol className="mt-10 border-l border-blue">
            {chosen.map((step, index) => (
              <li
                key={step.id}
                className="relative pb-9 pl-8 before:absolute before:-left-[5px] before:top-3 before:h-px before:w-[9px] before:bg-blue last:pb-0"
              >
                <h3 className="text-2xl leading-tight text-midnight">
                  {formatLeadTime(step.title, dispatchDays)}
                </h3>
                {index === 2 ? (
                  <p className="mt-1.5 max-w-md text-[15px] leading-6 text-stone">{notes[2]}</p>
                ) : (
                  <p className="mt-1.5 max-w-md text-[15px] leading-6 text-stone">
                    {formatLeadTime(step.text, dispatchDays)}
                  </p>
                )}
              </li>
            ))}
          </ol>

          <Link to="/ring-size-guide" className="link-more mt-8">
            Check your ring size before you order
          </Link>
        </div>
      </div>
    </section>
  );
}

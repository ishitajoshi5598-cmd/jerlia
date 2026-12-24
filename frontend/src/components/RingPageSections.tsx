import { Link } from "react-router";
import { GalleryProductCard } from "./GalleryProductCard";
import { MediaFrame } from "./Atelier";
import { ResponsiveImage } from "./ResponsiveImage";
import { plainCase } from "../lib/plainCase";
import type { Product } from "../lib/types";
import type {
  PublicRingPromiseSection,
  PublicRingTimelineSection,
  RingBoxIcon,
  RingTimelineStep,
} from "../lib/ringPageTypes";

function BoxIcon({ icon, className = "" }: { icon: RingBoxIcon; className?: string }) {
  const common = {
    width: 32,
    height: 32,
    viewBox: "0 0 32 32",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.1,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className,
  };
  if (icon === "box") {
    return (
      <svg {...common}>
        <path d="M4 11.5 16 5l12 6.5v13L16 31 4 24.5v-13Z" />
        <path d="M4 11.5 16 18l12-6.5M16 18v13M10 8.2l12 6.5" />
      </svg>
    );
  }
  if (icon === "certificate") {
    return (
      <svg {...common}>
        <path d="M7 4h13l5 5v17H7V4Z" />
        <path d="M20 4v5h5M11 13h10M11 17h10M11 21h6" />
        <circle cx="22.5" cy="23" r="2.5" />
      </svg>
    );
  }
  if (icon === "cloth") {
    return (
      <svg {...common}>
        <path d="M5 10c3-3 6-3 9 0s6 3 9 0l4 4-4 4-3-3v12H8V15l-3 3-4-4 4-4Z" />
        <path d="M8 22h12" />
      </svg>
    );
  }
  if (icon === "card") {
    return (
      <svg {...common}>
        <path d="M6 8h20v16H6z" />
        <path d="M10 13h8M10 17h12" />
        <path d="M22 20c1.4-1.2 3-2.7 3-4.2a1.8 1.8 0 0 0-3-1.3 1.8 1.8 0 0 0-3 1.3c0 1.5 1.6 3 3 4.2Z" />
      </svg>
    );
  }
  if (icon === "pouch") {
    return (
      <svg {...common}>
        <path d="M9 12h14l2 15H7l2-15Z" />
        <path d="M9 12c0-4 3-7 7-7s7 3 7 7M12 6c1 2 2 3 4 3s3-1 4-3" />
        <path d="M12 19h8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M5 12h22v15H5zM3 8h26v4H3zM16 8v19" />
      <path d="M16 8c-2-4-8-4-8 0M16 8c2-4 8-4 8 0" />
    </svg>
  );
}

export function PromiseSection({
  promise,
  embedded = false,
}: {
  promise: PublicRingPromiseSection;
  embedded?: boolean;
}) {
  const hasImage = Boolean(promise.imageUrl);
  const hasBoxItems = promise.boxItems.length > 0;
  const frameClass = embedded
    ? ""
    : "-mx-5 mt-8 border-y border-line bg-mist px-5 py-12 sm:-mx-8 sm:mt-20 sm:px-8 md:py-16 lg:mx-0 lg:mt-0 lg:border-y-0 lg:p-0";

  return (
    <section className={frameClass} aria-labelledby="ring-promise-heading">
      <div
        className={`grid gap-8 md:gap-10 lg:items-center ${
          hasImage ? "lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)]" : "lg:grid-cols-1"
        }`}
      >
        {hasImage ? (
          <figure className="min-w-0">
            <MediaFrame
              className={`aspect-[4/3] ${embedded ? "lg:aspect-[4/5]" : "lg:aspect-square"}`}
            >
              <ResponsiveImage
                src={promise.imageUrl ?? ""}
                alt={promise.caption || promise.heading}
                width={1000}
                height={1250}
                sizes="(min-width: 1024px) 45vw, 100vw"
                className="h-full w-full object-cover"
              />
            </MediaFrame>
            {promise.caption ? (
              <figcaption
                className={`mt-3 text-[13px] text-stone ${embedded ? "" : "lg:px-5 lg:pb-3"}`}
              >
                {promise.caption}
              </figcaption>
            ) : null}
          </figure>
        ) : null}

        <div
          className={`min-w-0 ${hasImage ? "" : "max-w-3xl"} ${embedded ? "" : "lg:px-10 lg:py-10"}`}
        >
          <h2 id="ring-promise-heading" className="section-title max-w-xl">
            {promise.heading}
          </h2>
          <p className="mt-5 max-w-lg text-base leading-7 text-stone">{promise.text}</p>
          {promise.label ? (
            <p className="mt-3 text-[15px] font-medium text-blue">{plainCase(promise.label)}</p>
          ) : null}

          {hasBoxItems ? (
            <>
              <h3 className="mt-9 font-display text-xl leading-tight text-midnight">In the box</h3>
              <ul className="mt-3 max-w-lg border-t border-field/50">
                {promise.boxItems.map((item) => (
                  <li
                    key={item.icon}
                    className="flex min-h-[52px] items-center gap-4 border-b border-field/50 text-[15px] text-midnight"
                  >
                    <BoxIcon icon={item.icon} className="h-7 w-7 shrink-0 text-blue" />
                    {item.label}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}

type DisplayTimelineStep = RingTimelineStep & { id: number };

function resolveSteps(
  timeline: PublicRingTimelineSection,
  madeToOrder: boolean,
  dispatchDays: number,
): DisplayTimelineStep[] {
  const days =
    Number.isInteger(dispatchDays) && dispatchDays > 0
      ? dispatchDays
      : timeline.defaultDispatchDays;
  const replace = (value: string) =>
    value
      .replace(/\{dispatchDays\}/g, String(days))
      .replace(/\{deliveryDaysText\}/g, timeline.deliveryDaysText);
  return timeline.steps
    .map((step, index) => ({ step, index }))
    .filter(({ index }) => madeToOrder || index !== 2)
    .map(({ step, index }) => ({
      id: index,
      timing: plainCase(replace(step.timing)),
      title: replace(step.title),
      text: replace(step.text),
    }));
}

export function TimelineSection({
  timeline,
  madeToOrder,
  dispatchDays,
  embedded = false,
}: {
  timeline: PublicRingTimelineSection;
  madeToOrder: boolean;
  dispatchDays: number;
  embedded?: boolean;
}) {
  const steps = resolveSteps(timeline, madeToOrder, dispatchDays);
  const contactLine = madeToOrder ? timeline.contactLine : timeline.readyContactLine;
  const contactIndex = contactLine.indexOf("Contact us");
  const frameClass = embedded
    ? ""
    : "mt-8 border-t border-line pt-8 sm:mt-20 sm:pt-12 md:pt-16 lg:mt-16 lg:border-t-0 lg:pt-0";

  return (
    <section className={frameClass} aria-labelledby="ring-timeline-heading">
      <h2 id="ring-timeline-heading" className="section-title">
        {timeline.heading}
      </h2>
      <p className="mt-4 max-w-2xl text-base leading-7 text-stone">
        {plainCase(madeToOrder ? timeline.label : timeline.readyLabel)}.{" "}
        {contactIndex >= 0 ? (
          <>
            {contactLine.slice(0, contactIndex)}
            <Link
              to="/contact"
              className="text-midnight underline decoration-blue/60 underline-offset-4 transition-colors hover:text-blue"
            >
              Contact us
            </Link>
            {contactLine.slice(contactIndex + "Contact us".length)}
          </>
        ) : (
          contactLine
        )}
      </p>

      <ol
        className={`mt-10 grid gap-x-3 gap-y-9 sm:grid-cols-2 ${
          steps.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
        }`}
      >
        {steps.map((step) => (
          <li key={step.id} className="min-w-0">
            <p className="dim">{step.timing}</p>
            <h3 className="mt-4 font-display text-xl leading-tight text-midnight">{step.title}</h3>
            <p className="mt-2 max-w-[32ch] text-[15px] leading-6 text-stone">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PairItWithSection({
  products,
  beside = false,
}: {
  products: Product[];
  /** On computers, share a row with the suggestions that follow. */
  beside?: boolean;
}) {
  const items = products.slice(0, 4);
  const one = items.length === 1;

  return (
    <section
      className={`mt-8 border-t border-line pt-8 sm:mt-20 sm:pt-12 ${
        !beside
          ? "lg:mt-16"
          : one
            ? "lg:mt-0 lg:border-t-0 lg:pt-0"
            : "lg:col-span-2 lg:mt-0 lg:border-t-0 lg:pt-0"
      }`}
      aria-labelledby="pair-it-with-heading"
    >
      <div
        className={
          beside ? "lg:flex lg:min-h-[61px] lg:items-end lg:border-b lg:border-line lg:pb-4" : ""
        }
      >
        <h2
          id="pair-it-with-heading"
          className={`section-title ${beside ? "lg:text-4xl lg:leading-[1.11] lg:tracking-normal" : ""}`}
        >
          Pair it with
        </h2>
        <p
          className={`mt-4 max-w-[44ch] text-base leading-7 text-stone ${beside ? "lg:hidden" : ""}`}
        >
          {one ? "A ring" : "Rings"} we chose to sit well beside this one.
        </p>
      </div>
      <div
        className={`mt-6 grid grid-cols-2 gap-3 md:gap-x-6 ${
          items.length > 2 ? "md:grid-cols-4" : ""
        } ${beside ? (one ? "lg:mt-8 lg:grid-cols-1" : "lg:mt-8") : ""} ${
          !beside && items.length < 3 ? "lg:grid-cols-4" : ""
        }`}
      >
        {items.map((product) => (
          <GalleryProductCard key={product.id} product={product} className="h-full" compact />
        ))}
      </div>
    </section>
  );
}

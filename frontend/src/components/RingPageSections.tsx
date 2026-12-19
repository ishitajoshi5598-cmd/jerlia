import { Link } from "react-router";
import { GalleryProductCard } from "./GalleryProductCard";
import { ArchFrame, Ornament } from "./Atelier";
import { useReveal } from "../lib/useReveal";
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

function StepIcon({ index, className = "" }: { index: number; className?: string }) {
  const common = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.25,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className,
  };
  if (index === 0) {
    return (
      <svg {...common}>
        <circle cx="12" cy="14" r="6.5" />
        <path d="m12 4 2 3h-4l2-3Z" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg {...common}>
        <path d="M4 5h16v12H9l-5 4V5Z" />
        <path d="m9 11 2 2 4-4" />
      </svg>
    );
  }
  if (index === 2) {
    return (
      <svg {...common}>
        <path d="m4 20 5-1 11-11-4-4L5 15l-1 5ZM14 6l4 4M4 20h5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7v-6Z" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17" cy="18" r="2" />
    </svg>
  );
}

function stepNumber(number: number): string {
  return String(number).padStart(2, "0");
}

export function PromiseSection({
  promise,
  embedded = false,
}: {
  promise: PublicRingPromiseSection;
  embedded?: boolean;
}) {
  const reveal = useReveal<HTMLElement>();
  const hasImage = Boolean(promise.imageUrl);
  const hasBoxItems = promise.boxItems.length > 0;
  const frameClass = embedded
    ? ""
    : "-mx-5 mt-20 border-y border-hairline bg-parchment px-5 py-12 sm:-mx-8 sm:px-8 md:py-16 lg:-mx-12 lg:px-12";

  return (
    <section
      ref={reveal.ref}
      className={`${reveal.className} ${frameClass}`.trim()}
      style={reveal.style}
      aria-labelledby="ring-promise-heading"
    >
      <div
        className={`grid gap-8 md:gap-10 lg:items-center ${
          hasImage ? "lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)]" : "lg:grid-cols-1"
        }`}
      >
        {hasImage ? (
          <figure className="min-w-0">
            <ArchFrame className="aspect-[4/5]">
              <img
                src={promise.imageUrl ?? ""}
                alt={promise.caption || promise.heading}
                width={1000}
                height={1250}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </ArchFrame>
            {promise.caption ? (
              <figcaption className="mt-3 text-[11px] uppercase tracking-[0.14em] text-stone">{promise.caption}</figcaption>
            ) : null}
          </figure>
        ) : null}

        <div className={`min-w-0 ${hasImage ? "" : "max-w-3xl"}`}>
          <p className="label-gold">{promise.label}</p>
          <h2
            id="ring-promise-heading"
            className="mt-3 max-w-xl font-display text-3xl leading-[1.08] text-olive md:text-4xl"
          >
            {promise.heading}
          </h2>
          <div className="mt-5">
            <Ornament />
          </div>
          <p className="mt-4 max-w-lg text-[15px] leading-7 text-stone">{promise.text}</p>

          {hasBoxItems ? (
            <>
              <div className="mt-7 border-t border-hairline pt-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brass">In the box</p>
              </div>
              <ul className="mt-4 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6" aria-label="In the box">
                {promise.boxItems.map((item) => (
                  <li
                    key={item.icon}
                    className="flex aspect-square min-h-[76px] flex-col items-center justify-center gap-2 rounded-sm border border-hairline bg-linen px-1.5 text-center"
                  >
                    <BoxIcon icon={item.icon} className="h-7 w-7 shrink-0 text-brass" />
                    <span className="text-[9px] font-semibold uppercase leading-3 tracking-[0.12em] text-stone sm:text-[10px]">
                      {item.label}
                    </span>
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

type DisplayTimelineStep = RingTimelineStep & { number: number; iconIndex: number };

function resolveSteps(
  timeline: PublicRingTimelineSection,
  madeToOrder: boolean,
  dispatchDays: number
): DisplayTimelineStep[] {
  const days = Number.isInteger(dispatchDays) && dispatchDays > 0 ? dispatchDays : timeline.defaultDispatchDays;
  const replace = (value: string) =>
    value
      .replace(/\{dispatchDays\}/g, String(days))
      .replace(/\{deliveryDaysText\}/g, timeline.deliveryDaysText);
  return timeline.steps
    .map((step, index) => ({ step, index }))
    .filter(({ index }) => madeToOrder || index !== 2)
    .map(({ step, index }, visibleIndex) => ({
      number: visibleIndex + 1,
      iconIndex: index,
      timing: replace(step.timing),
      title: replace(step.title),
      text: replace(step.text),
    }));
}

function StepCopy({ step }: { step: DisplayTimelineStep }) {
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-display text-[13px] tabular-nums tracking-[0.08em] text-brass">{stepNumber(step.number)}</span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brass">{step.timing}</span>
      </p>
      <h3 className="mt-2 font-display text-lg leading-snug text-olive">{step.title}</h3>
      <p className="mt-1.5 text-sm leading-6 text-stone">{step.text}</p>
    </>
  );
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
  const reveal = useReveal<HTMLElement>();
  const steps = resolveSteps(timeline, madeToOrder, dispatchDays);
  const contactLine = madeToOrder ? timeline.contactLine : timeline.readyContactLine;
  const contactIndex = contactLine.indexOf("Contact us");
  const frameClass = embedded ? "" : "mt-20 border-t border-hairline pt-12 md:pt-16";

  return (
    <section
      ref={reveal.ref}
      className={`${reveal.className} ${frameClass}`.trim()}
      style={reveal.style}
      aria-labelledby="ring-timeline-heading"
    >
      <p className="label-caps">
        {madeToOrder ? timeline.label : timeline.readyLabel}
      </p>
      <h2
        id="ring-timeline-heading"
        className="mt-3 font-display text-3xl leading-[1.08] text-olive md:text-4xl"
      >
        {timeline.heading}
      </h2>
      <p className="mt-4 max-w-2xl text-[15px] leading-7 text-stone">
        {contactIndex >= 0 ? (
          <>
            {contactLine.slice(0, contactIndex)}
            <Link
              to="/contact"
              className="inline-flex min-h-[44px] items-center text-olive underline decoration-brass/60 underline-offset-4 transition-colors hover:text-brass"
            >
              Contact us
            </Link>
            {contactLine.slice(contactIndex + "Contact us".length)}
          </>
        ) : (
          contactLine
        )}
      </p>

      <ol className="mt-9 hidden md:flex">
        {steps.map((step, index) => (
          <li key={step.number} className="min-w-0 flex-1 pr-6 last:pr-0">
            <div className="flex items-center">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brass/40 bg-linen text-brass">
                <StepIcon index={step.iconIndex} />
              </span>
              {index < steps.length - 1 ? (
                <span className="ml-3 h-px min-w-6 flex-1 bg-hairline" aria-hidden="true" />
              ) : null}
            </div>
            <div className="mt-5">
              <StepCopy step={step} />
            </div>
          </li>
        ))}
      </ol>

      <ol className="mt-8 md:hidden">
        {steps.map((step, index) => (
          <li key={step.number} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brass/40 bg-linen text-brass">
                <StepIcon index={step.iconIndex} />
              </span>
              {index < steps.length - 1 ? (
                <span className="mt-2 w-px flex-1 bg-hairline" aria-hidden="true" />
              ) : null}
            </div>
            <div className={`min-w-0 flex-1 pt-1 ${index < steps.length - 1 ? "pb-8" : ""}`}>
              <StepCopy step={step} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PairItWithSection({ products }: { products: Product[] }) {
  const reveal = useReveal<HTMLElement>();
  const items = products.slice(0, 4);
  const desktopCols =
    items.length === 4
      ? "md:grid-cols-4"
      : items.length === 3
        ? "md:grid-cols-3"
        : items.length === 2
          ? "md:grid-cols-2"
          : "md:max-w-md md:grid-cols-1";

  return (
    <section
      ref={reveal.ref}
      className={`${reveal.className} mt-20 border-t border-hairline pt-12`}
      style={reveal.style}
      aria-labelledby="pair-it-with-heading"
    >
      <h2
        id="pair-it-with-heading"
        className="font-display text-3xl leading-[1.08] text-olive md:text-4xl"
      >
        Pair it with
      </h2>
      <div
        className={`no-scrollbar -mx-5 mt-7 flex snap-x snap-mandatory overflow-x-auto border-y border-hairline bg-parchment sm:-mx-8 md:mx-0 md:grid md:overflow-visible ${desktopCols}`}
      >
        {items.map((product, index) => (
          <div
            key={product.id}
            className={`w-[72%] shrink-0 snap-start bg-parchment ${
              index < items.length - 1 ? "border-r border-hairline" : ""
            }`}
          >
            <GalleryProductCard product={product} className="h-full" />
          </div>
        ))}
      </div>
    </section>
  );
}

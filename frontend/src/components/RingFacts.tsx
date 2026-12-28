import type { ReactNode } from "react";

export type RingFact = { label: string; value: string };

/** One place for what the visitor has chosen, the description and the fine print. */
export function RingFacts({
  description,
  facts,
  children,
  heading = "Your ring",
}: {
  description: string;
  facts: RingFact[];
  children: ReactNode;
  heading?: string;
}) {
  return (
    <section
      aria-labelledby="your-ring-heading"
      className="grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:gap-16 lg:py-32"
    >
      <div className="lg:col-span-5">
        <h2 id="your-ring-heading" className="section-title">
          {heading}
        </h2>
        <p className="mt-6 max-w-[34ch] whitespace-pre-line font-display text-[20px] leading-[1.6] text-midnight md:text-[22px]">
          {description}
        </p>
      </div>
      <div className="min-w-0 lg:col-span-7">
        <dl className="border-t border-line" aria-live="polite">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4 border-b border-line py-4 text-[15px] leading-6 sm:grid-cols-[10rem_minmax(0,1fr)]"
            >
              <dt className="text-stone">{fact.label}</dt>
              <dd className="break-words text-midnight">{fact.value}</dd>
            </div>
          ))}
        </dl>
        {children}
      </div>
    </section>
  );
}

export function RingDisclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-b border-line">
      <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 text-base text-midnight [&::-webkit-details-marker]:hidden">
        {title}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          aria-hidden="true"
          className="shrink-0 text-midnight transition-transform group-open:rotate-45"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </summary>
      <div className="space-y-3 pb-5 text-[15px] leading-7 text-stone">{children}</div>
    </details>
  );
}

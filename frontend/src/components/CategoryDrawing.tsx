import type { CategorySlug } from "../lib/categories";

/**
 * One small line drawing per category, used where a category has no product
 * photo yet: home category tiles and empty category pages. Drawn in the site's
 * ink colour so it sits beside the product photography without pretending to
 * be a photo.
 */
export function CategoryDrawing({
  category,
  className = "",
}: {
  category: CategorySlug;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 96 72",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className,
  };

  if (category === "wedding-rings") {
    return (
      <svg {...common}>
        <circle cx="38" cy="42" r="17" />
        <circle cx="59" cy="42" r="17" />
        <path d="M38 25c3.2 2 5 5.4 5 8.6 0 4.6-2.3 8.4-5 11.4" strokeWidth="0.9" opacity="0.45" />
        <path d="M59 25c-3.2 2-5 5.4-5 8.6 0 4.6 2.3 8.4 5 11.4" strokeWidth="0.9" opacity="0.45" />
        <path d="M38 22.5 41 26l-3 3.4-3-3.4 3-3.5Z" />
      </svg>
    );
  }

  if (category === "necklaces") {
    return (
      <svg {...common}>
        <path d="M20 12c1.4 13 9.6 23 28 27 18.4-4 26.6-14 28-27" />
        <path d="M48 39v4.5" />
        <path d="M48 43.5 53.4 50 48 61l-5.4-11L48 43.5Z" />
        <path d="M48 43.5V61M42.6 50h10.8" strokeWidth="0.9" opacity="0.55" />
      </svg>
    );
  }

  if (category === "earrings") {
    return (
      <svg {...common}>
        <circle cx="30" cy="16" r="3" />
        <path d="M30 19c6 4 9.5 9 9.5 15.5C39.5 45 35.5 52 30 56c-5.5-4-9.5-11-9.5-21.5C20.5 28 24 23 30 19Z" />
        <path d="M26 34c2.5 2.2 5.5 2.2 8 0" strokeWidth="0.9" opacity="0.55" />
        <circle cx="66" cy="16" r="3" />
        <path d="M66 19c6 4 9.5 9 9.5 15.5C75.5 45 71.5 52 66 56c-5.5-4-9.5-11-9.5-21.5C56.5 28 60 23 66 19Z" />
        <path d="M62 34c2.5 2.2 5.5 2.2 8 0" strokeWidth="0.9" opacity="0.55" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <circle cx="48" cy="42" r="18" />
      <circle cx="48" cy="42" r="13.5" strokeWidth="0.9" opacity="0.5" />
      <path d="M48 11.5 55 20l-7 8.5L41 20l7-8.5Z" />
      <path d="M41 20h14M48 11.5V28.5" strokeWidth="0.9" opacity="0.6" />
    </svg>
  );
}

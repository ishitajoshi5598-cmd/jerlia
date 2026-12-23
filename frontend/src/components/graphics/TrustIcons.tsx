import type { ReactNode } from "react";

/**
 * Small single-weight line icons for the trust rows: shipping box, hand,
 * ring sizer, shield and gift, plus the payment/delivery marks the store
 * settings can reference.
 */
const SVG = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.25,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function icon(name: string): ReactNode {
  switch (name) {
    case "box":
    case "shipping":
    case "truck":
      return (
        <>
          <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" />
          <path d="M3 7.5 12 12l9-4.5M12 12v9" />
          <path d="M7.5 5.2 16.5 9.7" />
        </>
      );
    case "hand":
      return (
        <>
          <path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11" />
          <path d="M11 10.5V5a1.5 1.5 0 0 1 3 0v5.5" />
          <path d="M14 10.5V6.5a1.5 1.5 0 0 1 3 0V13" />
          <path d="M8 10.5v3.2L5.8 11a1.4 1.4 0 0 0-2.2 1.7l3.6 5A7 7 0 0 0 13 21h2a6 6 0 0 0 6-6v-2" />
        </>
      );
    case "sizer":
    case "ring":
      return (
        <>
          <circle cx="12" cy="13.5" r="6" />
          <path d="M8.5 9 12 4l3.5 5" />
          <path d="M12 4v3M9.5 5.5 12 7l2.5-1.5" />
          <path d="M9.2 13.5h5.6" />
        </>
      );
    case "shield":
      return (
        <>
          <path d="M12 3 19 6v5.5c0 4.4-2.9 7.7-7 9.5-4.1-1.8-7-5.1-7-9.5V6l7-3Z" />
          <path d="m8.8 12 2.2 2.2 4.2-4.4" />
        </>
      );
    case "gift":
      return (
        <>
          <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13" />
          <path d="M12 7c-1.5-3-6-3-6 0M12 7c1.5-3 6-3 6 0" />
        </>
      );
    case "receipt":
      return (
        <>
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" />
          <path d="M9 7h6M9 11h6M9 15h3" />
        </>
      );
    case "lock":
      return (
        <>
          <rect x="5" y="10" width="14" height="11" rx="1.5" />
          <path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3M12 14v3" />
        </>
      );
    case "certificate":
      return (
        <>
          <rect x="4" y="3" width="16" height="14" rx="1" />
          <path d="M8 7h8M8 10h8M8 13h5" />
          <path d="M9 17v4l3-2 3 2v-4" />
        </>
      );
    case "cloth":
      return (
        <>
          <path d="M4 7c4-3 8 3 12 0s2-1 4 0v10c-2-1 0-3-4 0s-8-3-12 0V7Z" />
          <path d="M7 10.5c1.5-1 3 1 4.5 0" />
        </>
      );
    case "card":
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="1.5" />
          <path d="M7 9h5M7 13h10M7 16h7" />
        </>
      );
    default:
      return <circle cx="12" cy="12" r="8" />;
  }
}

export function TrustIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  return (
    <svg {...SVG} className={className}>
      {icon(name)}
    </svg>
  );
}

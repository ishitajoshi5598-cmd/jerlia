/**
 * Hand-drawn-feeling underline for one word of a heading. The path is a
 * deliberately uneven single stroke in champagne, not a geometric rule.
 */
export function HeroUnderline({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 14"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      preserveAspectRatio="none"
      className={className}
    >
      <path d="M3 9.5c30-4.8 58-1.2 88-4.1 27-2.6 55 2.4 82-1.7 8-.9 16-.6 24 .2" />
      <path d="M22 12.2c25-2.6 51-.8 77-2.4 22-1.3 44 .9 66-.4" opacity="0.45" />
    </svg>
  );
}

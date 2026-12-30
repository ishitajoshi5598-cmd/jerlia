type Props = {
  className?: string;
  title?: string;
};

/**
 * Aaveri monogram: two overlapping ring outlines that read as an A.
 * Single-weight ink-blue line work, same geometry at every size.
 */
export function JerliaMark({ className = "h-8 w-8", title }: Props) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d="M8 34 20 6l12 28" />
      <circle cx="20" cy="25" r="4.5" />
    </svg>
  );
}

/** Small monogram used in the footer and admin chrome. */
export function JerliaSeal({ className = "h-9 w-9" }: Props) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border border-current p-1.5 ${className}`}
    >
      <JerliaMark className="h-full w-full" />
    </span>
  );
}

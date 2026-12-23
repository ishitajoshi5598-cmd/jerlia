type Props = {
  style: string;
  className?: string;
};

/** Small line icons used in the Rings style filter list. */
export function StyleIcon({ style, className = "" }: Props) {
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

  if (style === "SOLITAIRE") {
    return (
      <svg {...common}>
        <circle cx="12" cy="15" r="5.5" />
        <path d="M12 4.2 14.4 6.9 12 9.6 9.6 6.9 12 4.2Z" />
        <path d="M9.6 6.9h4.8" />
      </svg>
    );
  }
  if (style === "HALO") {
    return (
      <svg {...common}>
        <circle cx="12" cy="15" r="5.3" />
        <circle cx="12" cy="6.6" r="2.1" />
        <path d="M8.3 6.6h.1M15.6 6.6h.1M12 3.4v.1M7.5 4.4l.1.1M16.4 4.4l.1.1M7.2 8.6h.1M16.7 8.6h.1" strokeWidth="1.7" />
      </svg>
    );
  }
  if (style === "VINTAGE") {
    return (
      <svg {...common}>
        <path d="M12 5.2c2.2 0 3.8 1.2 4.6 3 1 .2 2 .8 2 1.8 0 .8-.6 1.3-1.3 1.6.4.9.5 1.8.3 2.8-.6 2.4-2.9 4-5.6 4s-5-1.6-5.6-4c-.2-1-.1-1.9.3-2.8-.7-.3-1.3-.8-1.3-1.6 0-1 1-1.6 2-1.8.8-1.8 2.4-3 4.6-3Z" />
        <circle cx="12" cy="12.6" r="2.2" />
      </svg>
    );
  }
  if (style === "BAND") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="6.4" />
        <circle cx="12" cy="12" r="4.4" />
      </svg>
    );
  }
  if (style === "STACKABLE") {
    return (
      <svg {...common}>
        <circle cx="8.2" cy="13.4" r="4.4" />
        <circle cx="15.8" cy="13.4" r="4.4" />
        <path d="M12 5.3 13.6 7l-1.6 1.7L10.4 7 12 5.3Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="6" />
    </svg>
  );
}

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
  if (style === "THREE_STONE") {
    return (
      <svg {...common}>
        <circle cx="12" cy="15.2" r="5.2" />
        <circle cx="12" cy="6.6" r="2.6" />
        <circle cx="6.9" cy="8.2" r="1.6" />
        <circle cx="17.1" cy="8.2" r="1.6" />
      </svg>
    );
  }
  if (style === "SIDE_STONES") {
    return (
      <svg {...common}>
        <circle cx="12" cy="14.8" r="5.4" />
        <circle cx="12" cy="6.8" r="2.4" />
        <path d="M8 9.4h.1M6.3 11.6h.1M5.6 14.3h.1M16 9.4h.1M17.7 11.6h.1M18.4 14.3h.1" strokeWidth="2.1" />
      </svg>
    );
  }
  if (style === "BEZEL") {
    return (
      <svg {...common}>
        <circle cx="12" cy="15.4" r="5.2" />
        <circle cx="12" cy="7" r="3.8" />
        <circle cx="12" cy="7" r="2.3" strokeWidth="0.9" />
      </svg>
    );
  }
  if (style === "TWO_STONE") {
    return (
      <svg {...common}>
        <circle cx="12" cy="15.2" r="5.3" />
        <circle cx="9.3" cy="7.2" r="2.4" />
        <circle cx="14.7" cy="7.2" r="2.4" />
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
  if (style === "PENDANT") {
    return (
      <svg {...common}>
        <path d="M5 4c.4 4.8 3 7.8 7 7.8S18.6 8.8 19 4" />
        <path d="M12 11.8v2.2" />
        <path d="M12 14 14.3 16.6 12 20.5 9.7 16.6 12 14Z" />
      </svg>
    );
  }
  if (style === "CHAIN") {
    return (
      <svg {...common}>
        <rect x="3.5" y="9" width="9" height="6" rx="3" />
        <rect x="8" y="6.5" width="9" height="6" rx="3" transform="rotate(-28 12.5 9.5)" />
        <rect x="11.5" y="10.5" width="9" height="6" rx="3" transform="rotate(28 16 13.5)" />
      </svg>
    );
  }
  if (style === "TENNIS") {
    return (
      <svg {...common}>
        <path d="M4 5.5c2.4 6 5.1 9.5 8 13 2.9-3.5 5.6-7 8-13" />
        <circle cx="5.8" cy="7.6" r="1.2" />
        <circle cx="8.3" cy="12" r="1.2" />
        <circle cx="12" cy="15.7" r="1.2" />
        <circle cx="15.7" cy="12" r="1.2" />
        <circle cx="18.2" cy="7.6" r="1.2" />
      </svg>
    );
  }
  if (style === "STUD") {
    return (
      <svg {...common}>
        <path d="M12 4.5 17 9.5 12 15 7 9.5 12 4.5Z" />
        <path d="M7 9.5h10M12 4.5v10.5" strokeWidth="0.9" />
        <circle cx="12" cy="18.2" r="1.5" />
      </svg>
    );
  }
  if (style === "HOOP") {
    return (
      <svg {...common}>
        <path d="M12 3.8a7.2 7.2 0 1 1-5.1 2.1" />
        <path d="M6.9 5.9 3.6 7.4l1.2-3.4" />
        <circle cx="12" cy="11" r="1.1" />
      </svg>
    );
  }
  if (style === "HUGGIE") {
    return (
      <svg {...common}>
        <path d="M12 6a5 5 0 1 1-3.6 1.5" />
        <path d="M8.4 7.5 5.7 8.8l.8-2.8" />
        <circle cx="12" cy="11" r="2.3" />
        <circle cx="12" cy="11" r="0.8" strokeWidth="1" />
      </svg>
    );
  }
  if (style === "DROP") {
    return (
      <svg {...common}>
        <circle cx="12" cy="5.2" r="1.8" />
        <path d="M12 7.5v2" />
        <path d="M12 9.5c2.6 0 4.2 1.8 4.2 4.1 0 3.2-1.8 5.6-4.2 6.7-2.4-1.1-4.2-3.5-4.2-6.7 0-2.3 1.6-4.1 4.2-4.1Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="6" />
    </svg>
  );
}

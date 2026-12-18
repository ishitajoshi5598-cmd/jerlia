type Props = {
  shape: string;
  className?: string;
};

/** Small line icons for each diamond shape (sidebar, phone chips and home). */
export function ShapeIcon({ shape, className = "" }: Props) {
  const common = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className,
  };

  if (shape === "ROUND") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="7" />
        <path d="M12 8.2 15.8 12 12 15.8 8.2 12 12 8.2Z" />
      </svg>
    );
  }
  if (shape === "OVAL") {
    return (
      <svg {...common}>
        <ellipse cx="12" cy="12" rx="5.2" ry="7.2" />
        <ellipse cx="12" cy="12" rx="2.8" ry="4.4" />
      </svg>
    );
  }
  if (shape === "PEAR") {
    return (
      <svg {...common}>
        <path d="M12 4.2c1.5 2.4 4.8 5.7 4.8 9.2a4.8 4.8 0 0 1-9.6 0c0-3.5 3.3-6.8 4.8-9.2Z" />
        <path d="M12 8.2c1 1.6 2.7 3.5 2.7 5.4a2.7 2.7 0 0 1-5.4 0c0-1.9 1.7-3.8 2.7-5.4Z" />
      </svg>
    );
  }
  if (shape === "EMERALD") {
    return (
      <svg {...common}>
        <path d="M9 4.5h6l2.8 2.8v9.4L15 19.5H9l-2.8-2.8V7.3L9 4.5Z" />
        <rect x="9.2" y="7.7" width="5.6" height="8.6" rx="0.6" />
        <path d="M9.2 10.3h5.6M9.2 13.7h5.6" />
      </svg>
    );
  }
  if (shape === "RADIANT") {
    return (
      <svg {...common}>
        <path d="M8.4 5h7.2L19 8.4v7.2L15.6 19H8.4L5 15.6V8.4L8.4 5Z" />
        <path d="M12 8.2 15.8 12 12 15.8 8.2 12 12 8.2Z" />
        <path d="M8.4 5l1.8 2.7M15.6 5l-1.8 2.7M19 8.4l-2.7 1.8M19 15.6l-2.7-1.8M15.6 19l-1.8-2.7M8.4 19l1.8-2.7M5 15.6l2.7-1.8M5 8.4l2.7 1.8" />
      </svg>
    );
  }
  if (shape === "MARQUISE") {
    return (
      <svg {...common}>
        <path d="M12 4.2c2.8 2 5 4.6 5 7.8s-2.2 5.8-5 7.8c-2.8-2-5-4.6-5-7.8s2.2-5.8 5-7.8Z" />
        <path d="M12 7.2c1.5 1.3 2.7 3 2.7 4.8s-1.2 3.5-2.7 4.8c-1.5-1.3-2.7-3-2.7-4.8s1.2-3.5 2.7-4.8Z" />
      </svg>
    );
  }
  if (shape === "CUSHION") {
    return (
      <svg {...common}>
        <rect x="5.2" y="5.2" width="13.6" height="13.6" rx="3.6" />
        <rect x="8.4" y="8.4" width="7.2" height="7.2" rx="2.2" />
      </svg>
    );
  }
  if (shape === "ELONGATED_CUSHION") {
    return (
      <svg {...common}>
        <rect x="7.2" y="3.8" width="9.6" height="16.4" rx="3.4" />
        <rect x="9.9" y="7.4" width="4.2" height="9.2" rx="1.8" />
      </svg>
    );
  }
  if (shape === "ELONGATED_HEXAGON") {
    return (
      <svg {...common}>
        <path d="M12 3.6 16.6 7.6v8.8L12 20.4 7.4 16.4V7.6L12 3.6Z" />
        <path d="M12 6.6l2.8 2.4v6l-2.8 2.4-2.8-2.4V9l2.8-2.4Z" />
      </svg>
    );
  }
  if (shape === "PRINCESS") {
    return (
      <svg {...common}>
        <rect x="5.2" y="5.2" width="13.6" height="13.6" />
        <rect x="8.4" y="8.4" width="7.2" height="7.2" />
        <path d="m5.2 5.2 3.2 3.2M18.8 5.2l-3.2 3.2M18.8 18.8l-3.2-3.2M5.2 18.8l3.2-3.2" />
      </svg>
    );
  }
  if (shape === "ASSCHER") {
    return (
      <svg {...common}>
        <path d="M8.6 5h6.8L19 8.6v6.8L15.4 19H8.6L5 15.4V8.6L8.6 5Z" />
        <rect x="8.6" y="8.6" width="6.8" height="6.8" />
        <rect x="10.5" y="10.5" width="3" height="3" />
      </svg>
    );
  }
  if (shape === "TOI_ET_MOI") {
    return (
      <svg {...common}>
        <rect x="4" y="7" width="6.4" height="10" rx="1.2" />
        <path d="M7.2 7v10" />
        <ellipse cx="16.4" cy="12" rx="3.6" ry="5" />
        <path d="M16.4 9.6v4.8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="6.5" />
    </svg>
  );
}

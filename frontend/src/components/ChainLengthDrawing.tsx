/**
 * Own line drawing for necklaces: the same neckline and pendant shown at 16,
 * 18 and 20 inches so the difference in drop is easy to see. The chosen length
 * (or the one being previewed) is drawn in blue.
 */
export function ChainLengthDrawing({
  selected,
  className = "",
}: {
  selected: string | null;
  className?: string;
}) {
  const lengths = [
    { value: "16", label: "16 in", drop: 30 },
    { value: "18", label: "18 in", drop: 40 },
    { value: "20", label: "20 in", drop: 52 },
  ] as const;

  return (
    <figure
      className={`flex items-end justify-center gap-4 sm:gap-8 ${className}`}
      aria-label="Chain length drawing: 16, 18 and 20 inches shown on a neckline"
    >
      {lengths.map((item) => {
        const active = selected === item.value;
        const d = item.drop;
        return (
          <div
            key={item.value}
            className={`flex flex-col items-center ${active ? "text-midnight" : "text-stone"}`}
          >
            <svg
              width="68"
              height="96"
              viewBox="0 0 68 96"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {/* neck and shoulders */}
              <path d="M24 5c0 9-3 15-13 22" strokeWidth="0.9" opacity="0.45" />
              <path d="M44 5c0 9 3 15 13 22" strokeWidth="0.9" opacity="0.45" />
              {/* chain: the drop grows with the length */}
              <path
                d={`M27 7 C28 ${7 + (d - 7) * 0.55}, 30 ${d}, 34 ${d} C38 ${d}, 40 ${7 + (d - 7) * 0.55}, 41 7`}
                stroke={active ? "rgb(var(--color-blue))" : "currentColor"}
                strokeWidth={active ? "1.7" : "1.15"}
              />
              {/* pendant */}
              <path
                d={`M34 ${d} l4.5 6.5 -4.5 9 -4.5 -9 4.5 -6.5Z`}
                stroke={active ? "rgb(var(--color-blue))" : "currentColor"}
                strokeWidth={active ? "1.5" : "1.1"}
                fill={active ? "rgb(var(--color-aqua) / 0.55)" : "none"}
              />
            </svg>
            <span
              className={`mt-1 text-[13px] tabular-nums ${
                active ? "font-medium text-midnight" : "text-stone"
              }`}
            >
              {item.label}
            </span>
          </div>
        );
      })}
    </figure>
  );
}

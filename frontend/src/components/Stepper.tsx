type Props = {
  id: string;
  label: string;
  /** What a screen reader says for the current value, such as "US size 6½". */
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  smaller: string;
  larger: string;
};

/** A slider with a small step either side, for lining things up by eye. */
export function Stepper({
  id,
  label,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
  smaller,
  larger,
}: Props) {
  const nudge = (direction: 1 | -1) =>
    onChange(Math.min(max, Math.max(min, Math.round((value + direction * step) / step) * step)));
  const buttonClass =
    "inline-flex h-12 w-12 shrink-0 items-center justify-center border border-field bg-white text-midnight transition-colors hover:border-blue hover:text-blue disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="mt-1.5 flex items-center gap-3">
        <button
          type="button"
          className={buttonClass}
          aria-label={smaller}
          disabled={value <= min}
          onClick={() => nudge(-1)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" aria-hidden="true">
            <path d="M2 8h12" strokeWidth="1.5" />
          </svg>
        </button>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={valueText}
          onChange={(event) => onChange(Number(event.target.value))}
          className="range min-w-0 flex-1"
        />
        <button
          type="button"
          className={buttonClass}
          aria-label={larger}
          disabled={value >= max}
          onClick={() => nudge(1)}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" aria-hidden="true">
            <path d="M2 8h12M8 2v12" strokeWidth="1.5" />
          </svg>
        </button>
      </div>
    </div>
  );
}

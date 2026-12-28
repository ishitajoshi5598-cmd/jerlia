import { useEffect, useState } from "react";
import { STONE_CLARITIES, STONE_COLOURS } from "../lib/stones";
import type { StoneFilter } from "../lib/stoneList";

type Change = (change: Record<string, string | null>) => void;

const COLOUR_TINTS: Record<string, string> = {
  "D-F": "bg-white",
  "G-H": "bg-champagne/20",
  "I-J": "bg-champagne/45",
};
/** How many marks each clarity band is drawn with. */
const CLARITY_MARKS: Record<string, number> = { VVS: 1, VS: 5, SI: 12 };

function Grades({
  title,
  help,
  grades,
  picked,
  onPick,
  strip,
}: {
  title: string;
  help: string;
  grades: { value: string; note: string }[];
  picked: string[];
  onPick: (value: string | null) => void;
  strip: (value: string) => React.ReactNode;
}) {
  const toggle = (value: string) => {
    const next = picked.includes(value) ? picked.filter((v) => v !== value) : [...picked, value];
    // Every grade picked is the same as none.
    onPick(next.length === 0 || next.length === grades.length ? null : next.join(","));
  };
  return (
    <div className="grid gap-2 sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-4">
      <p className="text-[15px] font-semibold text-midnight sm:pt-8">{title}</p>
      <div>
        <div
          className="flex h-4 overflow-hidden rounded-full border border-line"
          aria-hidden="true"
        >
          {grades.map((grade) => (
            <span key={grade.value} className="flex-1 border-l border-line first:border-l-0">
              {strip(grade.value)}
            </span>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1 rounded-lg bg-mist p-0.5" role="group" aria-label={title}>
          {grades.map((grade) => {
            const active = picked.includes(grade.value);
            return (
              <button
                key={grade.value}
                type="button"
                aria-pressed={active}
                title={grade.note}
                onClick={() => toggle(grade.value)}
                className={`min-h-[44px] flex-1 rounded-md border text-sm font-medium text-midnight transition-colors ${
                  active
                    ? "border-midnight bg-white shadow-[inset_0_0_0_1px_rgb(var(--color-midnight))]"
                    : "border-transparent hover:bg-white"
                }`}
              >
                {grade.value}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[13px] leading-5 text-stone">
          {picked.length === 1 ? grades.find((grade) => grade.value === picked[0])?.note : help}
        </p>
      </div>
    </div>
  );
}

function CaratRange({
  carats,
  filter,
  onChange,
}: {
  carats: string[];
  filter: StoneFilter;
  onChange: Change;
}) {
  const last = carats.length - 1;
  const from = Math.max(0, carats.indexOf(filter.caratMin ?? ""));
  const toAt = carats.indexOf(filter.caratMax ?? "");
  const to = toAt < 0 ? last : toAt;
  const [low, setLow] = useState(from);
  const [high, setHigh] = useState(to);
  useEffect(() => {
    setLow(from);
    setHigh(to);
  }, [from, to]);
  if (last < 1) return null;
  const commit = () => {
    if (low === from && high === to) return;
    onChange({ from: low > 0 ? carats[low] : null, to: high < last ? carats[high] : null });
  };
  const shared = {
    type: "range",
    min: 0,
    max: last,
    step: 1,
    onPointerUp: commit,
    onKeyUp: commit,
    onBlur: commit,
    className: "range-dual absolute inset-x-0 top-0 h-11 w-full",
  } as const;
  const chip =
    "inline-flex min-h-[40px] w-[68px] shrink-0 items-center justify-center rounded-md border border-line bg-white text-sm tabular-nums text-midnight";
  return (
    <div className="grid gap-2 sm:grid-cols-[72px_minmax(0,1fr)] sm:items-center sm:gap-4">
      <p className="text-[15px] font-semibold text-midnight">
        {filter.type === "MOISSANITE" ? "Size" : "Carat"}
      </p>
      <div className="flex items-center gap-4">
        <span className={chip}>{carats[low]}</span>
        <div className="relative h-11 min-w-0 flex-1">
          <div
            className="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-line"
            aria-hidden="true"
          >
            <div
              className="absolute h-full rounded-full bg-midnight"
              style={{ left: `${(low / last) * 100}%`, right: `${100 - (high / last) * 100}%` }}
            />
          </div>
          <input
            {...shared}
            value={low}
            aria-label="Smallest stone"
            aria-valuetext={carats[low]}
            onChange={(event) => setLow(Math.min(Number(event.target.value), high))}
            style={{ zIndex: low === last ? 5 : 3 }}
          />
          <input
            {...shared}
            value={high}
            aria-label="Largest stone"
            aria-valuetext={carats[high]}
            onChange={(event) => {
              // With both handles on one weight, this one can widen the range either way.
              const next = Number(event.target.value);
              if (next < low) setLow(next);
              setHigh(Math.max(next, low));
            }}
            style={{ zIndex: 4 }}
          />
        </div>
        <span className={chip}>{carats[high]}</span>
      </div>
    </div>
  );
}

function BudgetField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number | null;
  onCommit: (value: string | null) => void;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => setText(value === null ? "" : String(value)), [value]);
  const commit = () => {
    if (text !== (value === null ? "" : String(value))) onCommit(text || null);
  };
  return (
    <span className="relative min-w-0 flex-1">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone">$</span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={`${label} price in US dollars`}
        placeholder={label}
        value={text}
        onChange={(event) => setText(event.target.value.replace(/\D/g, "").slice(0, 7))}
        onBlur={commit}
        onKeyDown={(event) => event.key === "Enter" && commit()}
        className="input-base w-full !bg-white !pl-7"
      />
    </span>
  );
}

export function StoneFilters({
  filter,
  carats,
  onChange,
}: {
  filter: StoneFilter;
  carats: string[];
  onChange: Change;
}) {
  const graded = filter.type !== "MOISSANITE";
  return (
    <div className="grid gap-x-12 gap-y-6 lg:grid-cols-2">
      {graded ? (
        <>
          <Grades
            title="Colour"
            help="From white to a little warm. Pick one or more."
            grades={[...STONE_COLOURS].reverse()}
            picked={filter.colours}
            onPick={(colour) => onChange({ colour })}
            strip={(value) => <span className={`block h-full ${COLOUR_TINTS[value]}`} />}
          />
          <Grades
            title="Clarity"
            help="Fewer marks to the right. Pick one or more."
            grades={[...STONE_CLARITIES].reverse()}
            picked={filter.clarities}
            onPick={(clarity) => onChange({ clarity })}
            strip={(value) => (
              <svg
                viewBox="0 0 60 6"
                preserveAspectRatio="xMidYMid slice"
                className="block h-full w-full bg-white text-stone"
              >
                {Array.from({ length: CLARITY_MARKS[value] }, (_, i) => (
                  <circle
                    key={i}
                    cx={4 + ((i * 23) % 53)}
                    cy={1 + ((i * 5) % 9) / 2}
                    r={0.45}
                    fill="currentColor"
                  />
                ))}
              </svg>
            )}
          />
        </>
      ) : null}
      <CaratRange carats={carats} filter={filter} onChange={onChange} />
      <div className="grid gap-2 sm:grid-cols-[72px_minmax(0,1fr)] sm:items-center sm:gap-4">
        <p className="text-[15px] font-semibold text-midnight">Budget</p>
        <div className="flex items-center gap-3">
          <BudgetField
            label="Lowest"
            value={filter.budgetMin}
            onCommit={(min) => onChange({ min })}
          />
          <span className="text-sm text-stone">to</span>
          <BudgetField
            label="Highest"
            value={filter.budgetMax}
            onCommit={(max) => onChange({ max })}
          />
        </div>
      </div>
    </div>
  );
}

import type { CSSProperties, ReactNode } from "react";
import type { MetalChoice } from "../lib/ringOptions";
import type { ProductOption, ProductVariant } from "../lib/types";

const chosen = "border-blue bg-blue text-paper";
const open = "border-field bg-white text-midnight hover:border-blue";

const grid =
  "grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-2 lg:grid-cols-[repeat(var(--cols-lg),minmax(0,1fr))]";

/** Four thumb-sized columns at most on phones; computers can fit one longer row. */
function columns(count: number, max = 4, maxLg = max) {
  const fit = (limit: number) => Math.min(Math.max(count, 1), limit);
  return { "--cols": fit(max), "--cols-lg": fit(maxLg) } as CSSProperties;
}

function PickerLabel({ name, value }: { name: string; value?: string | null }) {
  return (
    <p className="label">
      {name}
      {value ? <span className="ml-3 text-midnight">{value}</span> : null}
    </p>
  );
}

export function MetalPicker({
  options,
  selected,
  onSelect,
  swatch,
  describe,
}: {
  options: ProductOption[];
  selected: string;
  onSelect: (value: string) => void;
  swatch: (option: ProductOption) => string;
  describe: (option: ProductOption) => string;
}) {
  return (
    <div>
      <p className="label">Metal</p>
      <div
        className={`mt-2 ${grid}`}
        style={columns(options.length)}
        role="group"
        aria-label="Metal colour"
      >
        {options.map((option) => {
          const isSelected = option.value === selected;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onSelect(option.value)}
              aria-pressed={isSelected}
              aria-label={describe(option)}
              className={`flex min-h-[72px] flex-col items-center justify-center gap-1.5 border bg-white px-1 py-2 text-center text-[13px] leading-tight text-midnight transition-colors xl:min-h-[48px] xl:flex-row ${
                isSelected
                  ? "border-blue shadow-[inset_0_0_0_1px_rgb(var(--color-blue))]"
                  : "border-field hover:border-blue"
              }`}
            >
              <span
                className="block h-6 w-6 shrink-0 xl:h-5 xl:w-5 rounded-full border border-midnight/15"
                style={{ background: swatch(option) }}
                aria-hidden="true"
              />
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Metal and purity in one tap, one row for each metal. */
export function MetalPurityPicker({
  choices,
  metal,
  purity,
  onSelect,
  swatch,
  describe,
}: {
  choices: MetalChoice<ProductOption>[];
  metal: ProductOption;
  purity: ProductOption;
  onSelect: (metal: string, purity: string) => void;
  swatch: (option: ProductOption) => string;
  describe: (choice: MetalChoice<ProductOption>) => string;
}) {
  const perMetal = Math.max(
    ...choices.map((c) => choices.filter((o) => o.metal.value === c.metal.value).length),
  );
  return (
    <div>
      <PickerLabel name="Metal" value={`${purity.label} ${metal.label.toLowerCase()}`} />
      <div
        className={`mt-2 ${grid}`}
        style={columns(perMetal, 3)}
        role="group"
        aria-label="Metal and purity"
      >
        {choices.map((choice) => {
          const isSelected =
            choice.metal.value === metal.value && choice.purity.value === purity.value;
          return (
            <button
              key={`${choice.metal.value}-${choice.purity.value}`}
              type="button"
              onClick={() => onSelect(choice.metal.value, choice.purity.value)}
              aria-pressed={isSelected}
              aria-label={describe(choice)}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 border lg:min-h-[38px] bg-white px-1 text-[13px] leading-tight text-midnight transition-colors ${
                isSelected
                  ? "border-blue shadow-[inset_0_0_0_1px_rgb(var(--color-blue))]"
                  : "border-field hover:border-blue"
              }`}
            >
              <span
                className="block h-[18px] w-[18px] shrink-0 rounded-full border border-midnight/15"
                style={{ background: swatch(choice.metal) }}
                aria-hidden="true"
              />
              {choice.purity.label} {choice.metal.label.replace(/ gold$/i, "").toLowerCase()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ChipPicker({
  label,
  note,
  options,
  selected,
  onSelect,
  describe,
}: {
  label: string;
  /** A short fact about the choice, shown beside the label. */
  note?: string | null;
  options: ProductOption[];
  selected: string;
  onSelect: (value: string) => void;
  describe: (option: ProductOption) => string;
}) {
  return (
    <div>
      <PickerLabel name={label} value={note} />
      <div
        className={`mt-2 ${grid}`}
        style={columns(options.length, 4, 7)}
        role="group"
        aria-label={label}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onSelect(option.value)}
            aria-pressed={option.value === selected}
            aria-label={describe(option)}
            className={`min-h-[48px] border px-1 lg:min-h-[44px] text-[15px] font-medium transition-colors ${
              option.value === selected ? chosen : open
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Every size at a glance, instead of a drop-down list. */
export function SizePicker({
  variants,
  selectedId,
  onSelect,
  missing,
  guide,
}: {
  variants: ProductVariant[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  missing: boolean;
  /** The size guide button, beside the label. */
  guide: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <p className="label" id="ring-size-label">
          Ring size (US)
        </p>
        {guide}
      </div>
      <div
        id="ring-size"
        role="group"
        aria-labelledby="ring-size-label"
        aria-describedby={missing ? "ring-size-error" : undefined}
        className={`mt-1 ${grid}`}
        style={columns(variants.length, 5)}
      >
        {variants.map((variant) => {
          const out = variant.stock <= 0;
          const isSelected = variant.id === selectedId;
          return (
            <button
              key={variant.id}
              type="button"
              disabled={out}
              onClick={() => onSelect(variant.id)}
              aria-pressed={isSelected}
              aria-label={`Size ${variant.ringSize}${out ? ", out of stock" : ""}`}
              className={`min-h-[48px] border px-1 lg:min-h-[44px] text-[15px] font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-stone disabled:line-through ${
                isSelected ? chosen : missing ? "border-danger bg-white text-midnight" : open
              }`}
            >
              {variant.ringSize}
            </button>
          );
        })}
      </div>
      {missing ? (
        <p id="ring-size-error" role="alert" className="mt-2 text-sm text-danger">
          Choose a ring size first.
        </p>
      ) : null}
    </div>
  );
}

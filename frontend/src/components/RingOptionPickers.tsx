import type { CSSProperties, ReactNode } from "react";
import { labelForShape } from "../lib/catalog";
import { parseCarat, stonePaths, stoneSizeMm } from "../lib/stoneGeometry";
import type { ProductOption, ProductVariant } from "../lib/types";
import { ShapeIcon } from "./ShapeIcon";

// Fine lines, no filled boxes: the chosen one is drawn in midnight.
const chosen =
  "border-midnight bg-white text-midnight shadow-[inset_0_0_0_1px_rgb(var(--color-midnight))]";
const open = "border-line bg-transparent text-midnight hover:border-midnight";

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
  const current = options.find((option) => option.value === selected);
  return (
    <div>
      <PickerLabel name="Colour" value={current?.label} />
      <div className="-ml-1.5 mt-1 flex flex-wrap gap-1" role="group" aria-label="Metal colour">
        {options.map((option) => {
          const isSelected = option.value === selected;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onSelect(option.value)}
              aria-pressed={isSelected}
              aria-label={describe(option)}
              title={option.label}
              className="group/metal flex h-11 w-11 items-center justify-center rounded-full"
            >
              <span
                aria-hidden="true"
                className={`h-7 w-7 rounded-full border border-midnight/15 transition-shadow duration-300 ${
                  isSelected
                    ? "shadow-[0_0_0_4px_rgb(var(--color-paper)),0_0_0_5px_rgb(var(--color-midnight))]"
                    : "group-hover/metal:shadow-[0_0_0_4px_rgb(var(--color-paper)),0_0_0_5px_rgb(var(--color-field))]"
                }`}
                style={{ background: swatch(option) }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The cuts a setting can be made for, each with its outline. */
export function ShapeTiles({
  shapes,
  selected,
  onSelect,
}: {
  shapes: string[];
  selected: string;
  onSelect: (shape: string) => void;
}) {
  return (
    <div>
      <PickerLabel name="Centre stone shape" value={labelForShape(selected)} />
      <div
        className={`mt-2 ${grid}`}
        style={columns(shapes.length, shapes.length === 5 ? 5 : 4, 6)}
        role="group"
        aria-label="Centre stone shape"
      >
        {shapes.map((shape) => (
          <button
            key={shape}
            type="button"
            onClick={() => onSelect(shape)}
            aria-pressed={shape === selected}
            className={`flex min-h-[80px] flex-col items-center justify-center gap-2 border-b px-0.5 transition-colors duration-300 ${
              shape === selected
                ? "border-midnight text-midnight shadow-[inset_0_-1px_0_rgb(var(--color-midnight))]"
                : "border-line text-stone hover:border-midnight hover:text-midnight"
            }`}
          >
            <ShapeIcon shape={shape} className="h-8 w-8" />
            <span className="text-center text-xs font-medium leading-tight">
              {labelForShape(shape)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Gold purity in plain boxes; the colour is its own choice. */
export function PurityPicker({
  options,
  selected,
  onSelect,
  describe,
}: {
  options: ProductOption[];
  selected: string;
  onSelect: (value: string) => void;
  describe: (option: ProductOption) => string;
}) {
  return (
    <div>
      <PickerLabel name="Purity" />
      <div
        className={`mt-2 ${grid}`}
        style={columns(Math.max(options.length, 3))}
        role="group"
        aria-label="Purity"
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
              className={`min-h-[48px] border px-2 text-[15px] transition-colors duration-300 ${
                isSelected ? chosen : open
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const PX_PER_MM = 2.2;

/** Each weight carries its own stone, all drawn at one scale. */
export function CaratPicker({
  options,
  selected,
  onSelect,
  describe,
  note,
  shape,
  stone,
}: {
  options: ProductOption[];
  selected: string;
  onSelect: (value: string) => void;
  describe: (option: ProductOption) => string;
  note?: string | null;
  shape: string | null;
  stone: string;
}) {
  const sizes = options.map((option) => stoneSizeMm(shape, parseCarat(option.value), stone));
  const drawn = shape !== null && sizes.every((size) => size !== null);
  return (
    <div>
      <PickerLabel name="Carat" value={note} />
      <div
        className={`mt-2 ${grid}`}
        style={columns(options.length, 4, 7)}
        role="group"
        aria-label="Carat"
      >
        {options.map((option, index) => {
          const isSelected = option.value === selected;
          const size = sizes[index];
          const paths = drawn && size ? stonePaths(shape, size) : null;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onSelect(option.value)}
              aria-pressed={isSelected}
              aria-label={describe(option)}
              className={`flex flex-col items-center border px-1 text-[13px] font-medium leading-tight transition-colors ${
                paths ? "min-h-[72px] justify-end pb-2 pt-2" : "min-h-[48px] justify-center"
              } ${isSelected ? chosen : open}`}
            >
              {paths ? (
                <span className="flex flex-1 items-center" aria-hidden="true">
                  <svg
                    width={18 * PX_PER_MM}
                    height={16 * PX_PER_MM}
                    viewBox="-9 -8 18 16"
                    fill="none"
                    strokeLinejoin="round"
                    className="overflow-visible stroke-midnight"
                  >
                    <path d={paths.outline} strokeWidth={0.55} className="fill-white" />
                    <path d={paths.facets} strokeWidth={0.25} opacity={0.6} />
                  </svg>
                </span>
              ) : null}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Every size at a glance, instead of a drop-down list. */
export function SizePicker({
  variants,
  selectedId,
  onSelect,
  guide,
}: {
  variants: ProductVariant[];
  selectedId: number | null;
  onSelect: (id: number) => void;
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
        className="mt-1 flex flex-wrap gap-x-4 gap-y-3 xl:gap-x-3"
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
              className={`h-12 w-12 rounded-full border text-[15px] font-medium tabular-nums lg:h-11 lg:w-11 transition-colors disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-stone disabled:line-through ${
                isSelected ? chosen : open
              }`}
            >
              {variant.ringSize}
            </button>
          );
        })}
      </div>
      {selectedId === null && variants.some((variant) => variant.stock > 0) ? (
        <p className="mt-2 text-[13px] leading-5 text-stone">
          Not sure of your size? Add the ring now and we will confirm it with you.
        </p>
      ) : null}
    </div>
  );
}

/** Chain lengths for necklaces, in inches, with one choice required. */
export function ChainLengthPicker({
  variants,
  selectedId,
  onSelect,
}: {
  variants: ProductVariant[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <div>
      <p className="label" id="chain-length-label">
        Chain length
      </p>
      <div
        id="chain-length"
        role="group"
        aria-labelledby="chain-length-label"
        className="mt-1 flex flex-wrap gap-x-3 gap-y-3"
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
              aria-label={`Chain length ${variant.ringSize} inches${out ? ", out of stock" : ""}`}
              className={`inline-flex h-12 min-w-[72px] items-center justify-center border px-4 text-[15px] font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-stone disabled:line-through lg:h-11 ${
                isSelected ? chosen : open
              }`}
            >
              {variant.ringSize} in
            </button>
          );
        })}
      </div>
      {selectedId === null && variants.some((variant) => variant.stock > 0) ? (
        <p className="mt-2 text-[13px] leading-5 text-stone">
          Choose a chain length to add this necklace to your bag.
        </p>
      ) : null}
    </div>
  );
}

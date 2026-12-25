import { labelForShape } from "../lib/catalog";
import { ShapeIcon } from "./ShapeIcon";

/** Every cut on one line: swiped on phones, centred on computers. */
export function ShapeRow({
  shapes,
  selected,
  onSelect,
}: {
  shapes: readonly string[];
  selected: string;
  onSelect: (shape: string) => void;
}) {
  return (
    <div className="no-scrollbar -mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
      <div role="group" aria-label="Stone shape" className="mx-auto flex w-max gap-1.5 py-1">
        {shapes.map((shape) => (
          <button
            key={shape}
            type="button"
            aria-pressed={shape === selected}
            onClick={() => onSelect(shape)}
            className={`flex min-h-[88px] w-[84px] flex-col items-center justify-center gap-2 rounded-lg border px-1 text-midnight transition-colors lg:w-[96px] ${
              shape === selected
                ? "border-midnight bg-white shadow-[inset_0_0_0_1px_rgb(var(--color-midnight))]"
                : "border-transparent hover:bg-mist"
            }`}
          >
            <ShapeIcon shape={shape} className="h-9 w-9" />
            <span className="text-center text-[13px] font-medium leading-tight">
              {labelForShape(shape)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

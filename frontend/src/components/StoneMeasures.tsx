import { StoneDrawing } from "./graphics/StoneDrawing";
import { stoneDepthMm, type StoneSize } from "../lib/stoneGeometry";

/** The stone from above and from the side, with its measurements. */
export function StoneMeasures({ shape, size }: { shape: string; size: StoneSize }) {
  const { width: w, length } = size;
  const depth = stoneDepthMm(shape, size);
  // Table, crown, girdle and pavilion in their usual shares of the depth.
  const crown = depth * 0.25;
  const girdle = depth * 0.05;
  const x = w / 2;
  const table = x * 0.58;
  const pxPerMm = Math.min(16, 170 / length, 170 / w);
  const mm = (value: number) => `${value.toFixed(1)} mm`;
  return (
    <figure className="flex aspect-square flex-col justify-center gap-3 bg-white p-3 text-midnight sm:gap-6 sm:p-6">
      <div className="flex items-center justify-center gap-3">
        <div className="flex flex-col items-center gap-2 [--k:0.62] sm:[--k:1]">
          <StoneDrawing shape={shape} size={size} pxPerMm={`(${pxPerMm} * var(--k))`} />
          <span
            className="dim text-xs sm:text-[13px]"
            style={{ width: `max(64px, calc(${w * pxPerMm}px * var(--k)))` }}
          >
            {mm(w)}
          </span>
        </div>
        <span className="mb-6 text-xs tabular-nums text-stone sm:text-[13px]">
          {mm(length)}
          <span className="block">long</span>
        </span>
      </div>
      <div className="flex items-center justify-center gap-3">
        <svg
          viewBox={`${-x - 0.15} -0.15 ${w + 0.3} ${depth + 0.3}`}
          className="h-auto w-[38%] max-w-[150px]"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path
            d={`M${-table} 0H${table}L${x} ${crown}V${crown + girdle}L0 ${depth}L${-x} ${crown + girdle}V${crown}Z`}
            strokeWidth={1.25}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={`M${-x} ${crown}H${x}M${-x} ${crown + girdle}H${x}M${-table} 0L${-x * 0.45} ${crown}L0 0L${x * 0.45} ${crown}L${table} 0M${-x * 0.45} ${crown + girdle}L0 ${depth}L${x * 0.45} ${crown + girdle}`}
            strokeWidth={0.75}
            vectorEffect="non-scaling-stroke"
            opacity={0.6}
          />
        </svg>
        <span className="text-xs tabular-nums text-stone sm:text-[13px]">
          {mm(depth)}
          <span className="block">deep</span>
        </span>
      </div>
      <figcaption className="hidden text-center sm:block text-xs leading-5 text-stone">
        Usual size for this weight. Each stone varies a little.
      </figcaption>
    </figure>
  );
}

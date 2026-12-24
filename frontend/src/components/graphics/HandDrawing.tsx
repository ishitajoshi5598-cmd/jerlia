import { useId } from "react";
import { QUARTER_MM } from "../../lib/ringSize";
import { stonePaths, type StoneSize } from "../../lib/stoneGeometry";

type Props = {
  shape: string;
  stone: StoneSize;
  /** Inside diameter of the ring, which is also the width of the finger. */
  inside: number;
  metalColor: string;
  /** Any CSS colour. */
  skin: string;
  /** Real size on a screen that has been measured; otherwise it fills its box. */
  pxPerMm?: number | null;
  label: string;
};

/** Everything here is in millimetres, with the ring at 0,0. */
const TOP = -60;
const HEIGHT = 86;
const BAND = 2;

type P = [number, number];

/** A smooth curve through every point (Catmull-Rom as cubic Beziers). */
function smooth(points: P[]): string {
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  let d = `M${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const one: P = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6];
    const two: P = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    d += `C${[...one, ...two, ...c].map((v) => v.toFixed(2)).join(" ")}`;
  }
  return d;
}

/** One finger, r half as wide as it is thick, with its tip at the given height. */
function finger(cx: number, r: number, tip: number) {
  const k = tip / -49;
  const at = (x: number, y: number): P => [cx + x * r, y < 0 ? y * k : y];
  const half: P[] = [
    [1.05, 12],
    [1.02, 0],
    [0.96, -11],
    [1, -21],
    [0.9, -31],
    [0.84, -39],
    [0.6, -46],
  ];
  const outline = smooth([
    ...half.map(([x, y]) => at(-x, y)),
    at(0, -49),
    ...[...half].reverse().map(([x, y]) => at(x, y)),
  ]);
  const p = (x: number, y: number) =>
    at(x, y)
      .map((v) => v.toFixed(2))
      .join(" ");
  const nail = `M${p(-0.5, -38)}C${p(-0.5, -35.4)} ${p(0.5, -35.4)} ${p(0.5, -38)}L${p(0.46, -43.5)}C${p(0.4, -47.4)} ${p(-0.4, -47.4)} ${p(-0.46, -43.5)}Z`;
  const crease = `M${p(-0.42, -21.6)}Q${p(0, -20.8)} ${p(0.42, -21.6)}M${p(-0.3, -19.8)}Q${p(0, -19.1)} ${p(0.3, -19.8)}`;
  return { outline, nail, crease };
}

/** A hand wearing the ring, beside a US quarter, all at one scale. */
export function HandDrawing({ shape, stone, inside, metalColor, skin, pxPerMm, label }: Props) {
  const fade = useId();
  const r = inside / 2;
  const little = { cx: -1.96 * r, r: 0.84 * r, tip: -29 };
  const middle = { cx: 2.14 * r, r: 1.03 * r, tip: -56 };
  const index = { cx: 4.26 * r, r: r, tip: -46 };
  const fingers = [little, index, middle, { cx: 0, r, tip: -49 }].map((f) =>
    finger(f.cx, f.r, f.tip),
  );
  const outer = little.cx - 1.05 * little.r;
  const inner = index.cx + 1.05 * index.r;
  const edges = (join: string) =>
    `M${outer} 12C${outer - 0.2} 17 ${outer + 0.2} 22 ${outer + 0.8} 27${join}${inner + 1.6} 27C${inner + 0.9} 22 ${inner + 0.2} 17 ${inner} 12`;
  const reach = 1.06 * r;
  const band = `M${-reach} 0Q0 ${-BAND} ${reach} 0V${BAND}Q0 0 ${-reach} ${BAND}Z`;
  const paths = stonePaths(shape, stone);
  const coin = QUARTER_MM / 2;
  const coinX = inner + 7 + coin;
  const left = outer - 2;
  const width = coinX + coin + 1 - left;

  return (
    <svg
      viewBox={`${left} ${TOP} ${width} ${HEIGHT}`}
      width={pxPerMm ? width * pxPerMm : undefined}
      height={pxPerMm ? HEIGHT * pxPerMm : undefined}
      className={`shrink-0 [&_circle]:[vector-effect:non-scaling-stroke] [&_path]:[vector-effect:non-scaling-stroke] ${
        pxPerMm ? "" : "h-auto w-[150%] max-w-[640px] sm:w-full"
      }`}
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={`${fade}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.84" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </linearGradient>
        <mask
          id={`${fade}-m`}
          maskUnits="userSpaceOnUse"
          x={left}
          y={TOP}
          width={width}
          height={HEIGHT}
        >
          <rect x={left} y={TOP} width={width} height={HEIGHT} fill={`url(#${fade}-g)`} />
        </mask>
      </defs>
      <g mask={`url(#${fade}-m)`} className="stroke-midnight/50" strokeWidth={1.1}>
        {fingers.map((f) => (
          <g key={f.outline}>
            <path d={f.outline} style={{ fill: skin, transition: "fill 200ms" }} />
            <path d={f.nail} className="fill-white/40 stroke-midnight/30" />
            <path d={f.crease} className="stroke-midnight/30" />
          </g>
        ))}
        <path
          d={`${edges("L")}V11H${outer}Z`}
          stroke="none"
          style={{ fill: skin, transition: "fill 200ms" }}
        />
        <path d={edges("M")} />
      </g>
      <g className="stroke-field" strokeWidth={1.1}>
        <circle cx={coinX} cy={0} r={coin} className="fill-white" />
        <circle cx={coinX} cy={0} r={coin - 1.3} opacity={0.5} />
      </g>
      <text x={coinX} y={-0.3} textAnchor="middle" fontSize={3} className="fill-stone">
        US quarter
      </text>
      <text x={coinX} y={3.8} textAnchor="middle" fontSize={2.6} className="fill-stone">
        {QUARTER_MM.toFixed(1)} mm
      </text>
      <path
        d={band}
        style={{ fill: metalColor }}
        className="stroke-midnight/60"
        strokeWidth={0.8}
      />
      <g className="stroke-blue">
        <path d={paths.outline} className="fill-white" strokeWidth={1.4} />
        <path d={paths.facets} strokeWidth={0.7} opacity={0.6} />
      </g>
    </svg>
  );
}

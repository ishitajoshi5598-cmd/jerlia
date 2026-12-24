import { QUARTER_MM } from "../../lib/ringSize";
import { stonePaths, type StoneSize } from "../../lib/stoneGeometry";

type Props = {
  shape: string;
  stone: StoneSize;
  /** Inside diameter of the ring, which is also the width of the finger. */
  inside: number;
  metalColor: string;
  /** Real size on a screen that has been measured; otherwise it fills its box. */
  pxPerMm?: number | null;
  label: string;
};

/** Everything here is in millimetres, with the ring at 0,0. */
const TOP = -51;
const HEIGHT = 66;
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

/** A finger wearing the ring, beside a US quarter, all at one scale. */
export function HandDrawing({ shape, stone, inside, metalColor, pxPerMm, label }: Props) {
  const r = inside / 2;
  const side: P[] = [
    [1.1 * r, 16],
    [1.02 * r, 0],
    [0.96 * r, -11],
    [1 * r, -21],
    [0.9 * r, -31],
    [0.84 * r, -39],
    [0.6 * r, -46],
    [0, -49],
  ];
  const finger = smooth([...side.map(([x, y]): P => [-x, y]), ...side.slice(0, -1).reverse()]);
  const reach = 1.06 * r;
  const band = `M${-reach} 0Q0 ${-BAND} ${reach} 0V${BAND}Q0 0 ${-reach} ${BAND}Z`;
  const paths = stonePaths(shape, stone);
  const coin = QUARTER_MM / 2;
  const coinX = 1.1 * r + 7 + coin;
  const left = -1.1 * r - 2;
  const width = coinX + coin + 1 - left;

  return (
    <svg
      viewBox={`${left} ${TOP} ${width} ${HEIGHT}`}
      width={pxPerMm ? width * pxPerMm : undefined}
      height={pxPerMm ? HEIGHT * pxPerMm : undefined}
      className={`shrink-0 [&_path]:[vector-effect:non-scaling-stroke] [&_circle]:[vector-effect:non-scaling-stroke] ${
        pxPerMm ? "" : "h-auto w-full max-w-[440px]"
      }`}
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
      role="img"
      aria-label={label}
    >
      <g className="stroke-field" strokeWidth={1.1}>
        <path d={finger} className="fill-white" />
        <path
          d={`M${-0.5 * r} -38C${-0.5 * r} -35.4 ${0.5 * r} -35.4 ${0.5 * r} -38L${0.46 * r} -43.5C${0.4 * r} -47.4 ${-0.4 * r} -47.4 ${-0.46 * r} -43.5Z`}
        />
        <path
          d={`M${-0.42 * r} -21.6Q0 -20.8 ${0.42 * r} -21.6M${-0.3 * r} -19.8Q0 -19.1 ${0.3 * r} -19.8`}
        />
        <circle cx={coinX} cy={0} r={coin} className="fill-white" />
        <circle cx={coinX} cy={0} r={coin - 1.3} opacity={0.5} />
      </g>
      <text x={coinX} y={-0.3} textAnchor="middle" fontSize={2.7} className="fill-stone">
        US quarter
      </text>
      <text x={coinX} y={3.4} textAnchor="middle" fontSize={2.3} className="fill-stone">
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

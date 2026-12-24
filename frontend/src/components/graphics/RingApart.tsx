import { useMemo } from "react";
import {
  camera,
  closedPath,
  hull,
  isInside,
  openPath,
  runOf,
  segment,
  turn,
  type Flat,
} from "../../lib/isometric";
import { stoneSizeMm } from "../../lib/stoneGeometry";
import { diameterForSize } from "../../lib/ringSize";

export type RingPart = "stone" | "setting" | "band";

/** What the drawing shows. Every length below is a real one, in millimetres. */
export const RING_APART_CARAT = 2;
export const RING_APART_SIZE = 7;

const STONE_MM = stoneSizeMm("ROUND", RING_APART_CARAT)?.width ?? 8.1;
const INSIDE_MM = diameterForSize(RING_APART_SIZE);
const THICK = 1.6;
const WIDE = 2.3;

/** The part of the drawing that is ever used, once the stone is lifted. */
const VIEW = "70 42 220 312";

function draw() {
  const P = camera(6.6, 180, 286);
  const inner = INSIDE_MM / 2;
  const outer = inner + THICK;
  const near = WIDE / 2;
  const top = outer * 2;

  // The bench block the ring stands on.
  const block = (z: number): Flat[] => {
    const [a, b, r] = [14.5, 7.6, 2.4];
    return turn(80, (t) => {
      const c = Math.cos(t);
      const s = Math.sin(t);
      return P((a - r) * Math.sign(c) + r * c, (b - r) * Math.sign(s) + r * s, z);
    });
  };

  // The band: an upright hoop, its near face, the hole and the far wall in it.
  const hoop = (radius: number, y: number) =>
    turn(96, (t) => P(radius * Math.cos(t), y, outer + radius * Math.sin(t)));
  const hole = hoop(inner, near);
  const farWall = runOf(hoop(inner, -near), (p) => isInside(p, hole));

  // The setting: two rails and four claws.
  const disc = (radius: number, z: number) =>
    turn(56, (t) => P(radius * Math.cos(t), radius * Math.sin(t), z));
  const girdle = STONE_MM / 2;
  const claw = (angle: number) => {
    const at = (radius: number, z: number, width: number) =>
      turn(12, (t) =>
        P(
          radius * Math.cos(angle) + width * Math.cos(t),
          radius * Math.sin(angle) + width * Math.sin(t),
          z
        )
      );
    return closedPath(hull([...at(1.15, top - 0.35, 0.42), ...at(girdle + 0.1, top + 5, 0.42)]));
  };
  const quarter = Math.PI / 4;

  // The stone: a round brilliant with a 57% table, 15% crown and 43% pavilion.
  const seat = top + 4.2;
  const crown = STONE_MM * 0.15;
  const pavilion = STONE_MM * 0.43;
  const edge = disc(girdle, seat);
  const culet = P(0, 0, seat - pavilion);
  const eight = (radius: number, z: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const t = i * quarter + quarter / 2;
      return P(radius * Math.cos(t), radius * Math.sin(t), z);
    });
  const table = eight(girdle * 0.57, seat + crown);
  const corners = eight(girdle, seat);
  const middle = P(0, 0, seat)[1];

  return {
    block: closedPath(hull([...block(0), ...block(-2)])),
    blockTop: closedPath(block(0)),
    axis: segment(P(0, 0, top), P(0, 0, seat + 9)),
    band: closedPath(hull([...hoop(outer, near), ...hoop(outer, -near)])),
    bandFace: closedPath(hoop(outer, near)),
    hole: closedPath(hole),
    farWall: openPath(farWall),
    farClaws: [claw(quarter * 5), claw(quarter * 7), claw(quarter * 3)],
    nearClaw: claw(quarter),
    rails: closedPath(disc(1.95, top + 1.2)) + closedPath(disc(3.05, top + 3.1)),
    stone: closedPath(hull([...edge, culet, ...table])),
    girdle: openPath(runOf(edge, ([, y]) => y >= middle)),
    table: closedPath(table),
    facets:
      table.map((p, i) => segment(p, corners[i])).join("") +
      corners
        .filter(([, y]) => y > middle)
        .map((p) => segment(p, culet))
        .join(""),
    stoneLeft: edge.reduce((a, b) => (b[0] < a[0] ? b : a)),
    stoneRight: edge.reduce((a, b) => (b[0] > a[0] ? b : a)),
    tableTop: Math.min(...table.map(([, y]) => y)),
    insideFrom: P(-inner, near, outer),
    insideTo: P(inner, near, outer),
  };
}

/** How far each part lifts, in drawing units, for each part picked out. */
const LIFT: Record<"closed" | "rest" | RingPart, { stone: number; setting: number }> = {
  closed: { stone: 0, setting: 0 },
  rest: { stone: 32, setting: 12 },
  stone: { stone: 52, setting: 12 },
  setting: { stone: 52, setting: 24 },
  band: { stone: 32, setting: 12 },
};

type Props = {
  /** False while the ring is still in one piece. */
  apart: boolean;
  /** The part to pick out, or null for all three alike. */
  part: RingPart | null;
  onPick?: (part: RingPart | null) => void;
  className?: string;
};

/**
 * A 2 carat round on a US size 7 band, drawn to scale and taken apart. Metal
 * is drawn in champagne and the stone in white. Only transforms move.
 */
export function RingApart({ apart, part, onPick, className = "" }: Props) {
  const d = useMemo(draw, []);
  const lift = LIFT[apart ? part ?? "rest" : "closed"];
  const quiet = (own: RingPart) => part !== null && part !== own;
  const metal = (own: RingPart) =>
    `fill-midnight ${quiet(own) ? "stroke-champagne/40" : "stroke-champagne"}`;
  const move = "transition-[transform,opacity,stroke] duration-700 ease-soft";

  return (
    <svg
      viewBox={VIEW}
      className={`h-auto w-full select-none [&_path]:[vector-effect:non-scaling-stroke] ${className}`}
      strokeWidth={1.4}
      strokeLinejoin="round"
      strokeLinecap="round"
      role="img"
      aria-label={`Line drawing of a ring taken apart: the stone above, the setting below it, and the band. Drawn to scale: a ${RING_APART_CARAT} carat round, ${STONE_MM.toFixed(1)} mm across, on a US size ${RING_APART_SIZE} band, ${INSIDE_MM.toFixed(1)} mm across inside.`}
      onPointerLeave={() => onPick?.(null)}
    >
      <g className="fill-midnight stroke-serenity/45">
        <path d={d.block} />
        <path d={d.blockTop} fill="none" />
      </g>
      <path
        d={d.axis}
        fill="none"
        strokeDasharray="2 5"
        className={`stroke-serenity/70 ${move} ${apart ? "opacity-100" : "opacity-0"}`}
      />

      <g className={`${metal("band")} ${move}`} onPointerEnter={() => onPick?.("band")}>
        <path d={d.band} />
        <path d={d.bandFace} fill="none" />
        <path d={d.hole} />
        <path d={d.farWall} fill="none" opacity={0.55} />
      </g>
      <g
        className={`fill-serenity stroke-serenity ${move} ${
          apart && (!part || part === "band") ? "opacity-100" : "opacity-0"
        }`}
        aria-hidden="true"
      >
        <path d={segment(d.insideFrom, d.insideTo)} strokeWidth={1} />
        <text
          x={(d.insideFrom[0] + d.insideTo[0]) / 2 + 4}
          y={(d.insideFrom[1] + d.insideTo[1]) / 2 - 5}
          stroke="none"
          fontSize={8.5}
          transform={`rotate(26.57 ${(d.insideFrom[0] + d.insideTo[0]) / 2} ${(d.insideFrom[1] + d.insideTo[1]) / 2})`}
          textAnchor="middle"
        >
          {INSIDE_MM.toFixed(1)} mm
        </text>
      </g>

      <g
        className={`${metal("setting")} ${move}`}
        style={{ transform: `translateY(${-lift.setting}px)` }}
        onPointerEnter={() => onPick?.("setting")}
      >
        {d.farClaws.map((path) => (
          <path key={path.slice(0, 24)} d={path} />
        ))}
        <path d={d.rails} fill="none" opacity={0.8} />
      </g>
      <g
        className={`fill-midnight ${quiet("stone") ? "stroke-paper/40" : "stroke-paper"} ${move}`}
        style={{ transform: `translateY(${-lift.stone}px)` }}
        onPointerEnter={() => onPick?.("stone")}
      >
        <path d={d.stone} />
        <path d={d.facets} fill="none" opacity={0.5} strokeWidth={0.9} />
        <path d={d.girdle} fill="none" />
        <path d={d.table} fill="none" />
        <g
          className={`fill-serenity stroke-serenity ${move} ${
            apart && (!part || part === "stone") ? "opacity-100" : "opacity-0"
          }`}
          aria-hidden="true"
        >
          <path
            strokeWidth={1}
            d={`M${d.stoneLeft[0]} ${d.tableTop - 14}v8M${d.stoneRight[0]} ${d.tableTop - 14}v8M${d.stoneLeft[0]} ${d.tableTop - 10}H${d.stoneRight[0]}`}
          />
          <text
            x={(d.stoneLeft[0] + d.stoneRight[0]) / 2}
            y={d.tableTop - 16}
            stroke="none"
            fontSize={8.5}
            textAnchor="middle"
          >
            {STONE_MM.toFixed(1)} mm
          </text>
        </g>
      </g>
      <g
        className={`${metal("setting")} ${move}`}
        style={{ transform: `translateY(${-lift.setting}px)` }}
        onPointerEnter={() => onPick?.("setting")}
      >
        <path d={d.nearClaw} />
      </g>
    </svg>
  );
}

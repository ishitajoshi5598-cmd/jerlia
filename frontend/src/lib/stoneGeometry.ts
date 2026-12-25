/**
 * The twelve stone shapes in real millimetres.
 *
 * Sizes come from the trade's weight-estimation formula, carat = length x
 * width x depth x factor, solved for width using typical proportions for each
 * cut. Two stones of the same weight are never cut quite alike, so every size
 * shown from here must be labelled as approximate.
 */

export type Point = [number, number];

export type StoneSize = { width: number; length: number };

type Cut = {
  /** Length divided by width. */
  ratio: number;
  /** Depth divided by width. */
  depth: number;
  /** Weight factor for diamond (specific gravity 3.52). */
  factor: number;
};

const CUTS: Record<string, Cut> = {
  ROUND: { ratio: 1, depth: 0.615, factor: 0.0061 },
  OVAL: { ratio: 1.4, depth: 0.61, factor: 0.0062 },
  PEAR: { ratio: 1.5, depth: 0.61, factor: 0.006 },
  EMERALD: { ratio: 1.4, depth: 0.65, factor: 0.00896 },
  RADIANT: { ratio: 1.25, depth: 0.66, factor: 0.0081 },
  MARQUISE: { ratio: 2, depth: 0.61, factor: 0.0058 },
  CUSHION: { ratio: 1.05, depth: 0.66, factor: 0.00815 },
  ELONGATED_CUSHION: { ratio: 1.25, depth: 0.66, factor: 0.00815 },
  // No published factor: the emerald-cut factor scaled by the smaller outline.
  ELONGATED_HEXAGON: { ratio: 1.35, depth: 0.65, factor: 0.00725 },
  PRINCESS: { ratio: 1, depth: 0.72, factor: 0.0083 },
  ASSCHER: { ratio: 1, depth: 0.66, factor: 0.008 },
};

/** Specific gravity. A denser stone is smaller at the same carat weight. */
const DENSITY: Record<string, number> = {
  DIAMOND: 3.52,
  RUBY: 4,
  SAPPHIRE: 4,
  EMERALD: 2.72,
};

/** "1.5ct" -> 1.5; null when the text holds no usable weight. */
export function parseCarat(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /(\d+(?:\.\d+)?)/.exec(value);
  const carat = match ? Number(match[1]) : NaN;
  return Number.isFinite(carat) && carat > 0 && carat <= 30 ? carat : null;
}

/** Approximate face-up size of one stone, or null when it cannot be estimated. */
export function stoneSizeMm(
  shape: string | null | undefined,
  carat: number | null | undefined,
  stone = "DIAMOND"
): StoneSize | null {
  const cut = shape ? CUTS[shape] : undefined;
  if (!cut || !carat || !Number.isFinite(carat) || carat <= 0) return null;
  const density = DENSITY[stone];
  if (!density) return null;
  // The oval formula averages the two diameters; every other cut multiplies them.
  const spread = shape === "OVAL" ? ((1 + cut.ratio) / 2) ** 2 : cut.ratio;
  const volume = (carat * (DENSITY.DIAMOND / density)) / (spread * cut.depth * cut.factor);
  const width = Math.cbrt(volume);
  return { width, length: width * cut.ratio };
}

/** Approximate height of the stone, from its flat top to its point. */
export function stoneDepthMm(shape: string, size: StoneSize): number {
  return size.width * (CUTS[shape]?.depth ?? 0.62);
}

/** "8.0 × 5.7 mm", or "6.4 mm" when the stone is as long as it is wide. */
export function formatStoneSize(size: StoneSize): string {
  const width = size.width.toFixed(1);
  const length = size.length.toFixed(1);
  return width === length ? `${width} mm` : `${length} \u00d7 ${width} mm`;
}

/* ---------------------------------------------------------------- outlines */

const TAU = Math.PI * 2;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Superellipse exponent: the soft, slightly square outline of a cushion. */
const CUSHION_POWER = 2 / 3.1;

const signedPower = (value: number, power: number) =>
  Math.sign(value) * Math.pow(Math.abs(value), power);

/** A point on the outline at an angle, clockwise from the top. */
function outlineAt(shape: string, { width, length }: StoneSize, angle: number): Point {
  const a = width / 2;
  const b = length / 2;
  const s = Math.sin(angle);
  const c = Math.cos(angle);

  if (shape === "CUSHION" || shape === "ELONGATED_CUSHION") {
    return [a * signedPower(s, CUSHION_POWER), -b * signedPower(c, CUSHION_POWER)];
  }
  if (shape === "MARQUISE") {
    // Two arcs meeting in points at the top and bottom.
    const radius = (a * a + b * b) / (2 * a);
    const y = -b * c;
    const half = a - radius + Math.sqrt(Math.max(0, radius * radius - y * y));
    return [Math.sign(s) * half, y];
  }
  if (shape === "PEAR") {
    // A half circle below, and two arcs rising from it to the point.
    const middle = b - a;
    if (c <= 0) return [a * s, middle - a * c];
    const rise = length - a;
    const radius = (a * a + rise * rise) / (2 * a);
    const y = -rise * c;
    const half = a - radius + Math.sqrt(Math.max(0, radius * radius - y * y));
    return [Math.sign(s) * half, middle + y];
  }
  return [a * s, -b * c];
}

/** Corners of the straight-sided cuts, clockwise from the top left. */
function corners(shape: string, { width, length }: StoneSize): Point[] | null {
  const a = width / 2;
  const b = length / 2;
  const cut =
    shape === "EMERALD" ? 0.17 : shape === "RADIANT" ? 0.15 : shape === "ASSCHER" ? 0.28 : 0;
  if (cut > 0) {
    const k = width * cut;
    return [
      [-a + k, -b],
      [a - k, -b],
      [a, -b + k],
      [a, b - k],
      [a - k, b],
      [-a + k, b],
      [-a, b - k],
      [-a, -b + k],
    ];
  }
  if (shape === "PRINCESS") {
    return [
      [-a, -b],
      [a, -b],
      [a, b],
      [-a, b],
    ];
  }
  if (shape === "ELONGATED_HEXAGON") {
    const tip = a * Math.tan(rad(30));
    return [
      [0, -b],
      [a, -b + tip],
      [a, b - tip],
      [0, b],
      [-a, b - tip],
      [-a, -b + tip],
    ];
  }
  return null;
}

/** Moves every side of a convex polygon inwards by the same distance. */
export function insetPolygon(points: Point[], distance: number): Point[] {
  const count = points.length;
  const side = (index: number) => {
    const [x1, y1] = points[index % count];
    const [x2, y2] = points[(index + 1) % count];
    const size = Math.hypot(x2 - x1, y2 - y1) || 1;
    // Points run clockwise with y down, so this normal points into the shape.
    const nx = -(y2 - y1) / size;
    const ny = (x2 - x1) / size;
    return { nx, ny, d: nx * x1 + ny * y1 + distance };
  };
  return points.map((_, index) => {
    const p = side((index + count - 1) % count);
    const q = side(index);
    const det = p.nx * q.ny - q.nx * p.ny;
    return [(p.d * q.ny - q.d * p.ny) / det, (p.nx * q.d - q.nx * p.d) / det];
  });
}

/* ------------------------------------------------------------------ paths */

const n = (value: number) => {
  const text = value.toFixed(3);
  return text === "-0.000" ? "0.000" : text;
};
const move = ([x, y]: Point) => `M${n(x)} ${n(y)}`;
const line = (from: Point, to: Point) => `${move(from)}L${n(to[0])} ${n(to[1])}`;
const closed = (points: Point[]) =>
  `${points.map((p, i) => `${i ? "L" : "M"}${n(p[0])} ${n(p[1])}`).join("")}Z`;
const mix = (from: Point, to: Point, t: number): Point => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
];

export type StonePaths = {
  /** The girdle: the outer edge of the stone. */
  outline: string;
  /** Table, crown facets and steps. */
  facets: string;
};

/** Table, star, bezel and girdle facets of the round-brilliant family. */
function brilliant(shape: string, size: StoneSize, simple: boolean): StonePaths {
  const at = (degrees: number) => outlineAt(shape, size, rad(degrees));
  const heart: Point =
    shape === "PEAR" ? [0, size.length / 2 - size.width / 2 - size.length * 0.05] : [0, 0];
  const steps = shape === "ROUND" || shape === "OVAL" ? 48 : 64;
  const outline = closed(
    Array.from({ length: steps }, (_, i) => outlineAt(shape, size, (i / steps) * TAU))
  );

  const eight = Array.from({ length: 8 }, (_, i) => i);
  const table = eight.map((i) => mix(heart, at(i * 45), 0.58));
  if (simple) {
    return {
      outline,
      facets: closed(table) + eight.map((i) => line(table[i], at(i * 45))).join(""),
    };
  }
  const facets = eight
    .map((i) => {
      const star = mix(heart, at(i * 45 + 22.5), 0.8);
      const next = table[(i + 1) % 8];
      return [
        line(table[i], star),
        line(star, next),
        line(star, at(i * 45)),
        line(star, at(i * 45 + 45)),
        line(star, at(i * 45 + 22.5)),
      ].join("");
    })
    .join("");
  return { outline, facets: closed(table) + facets };
}

/** Emerald, Asscher and hexagon: parallel steps running round the stone. */
function stepped(points: Point[], size: StoneSize, shape: string, simple: boolean): StonePaths {
  const table = insetPolygon(points, size.width * 0.21);
  const spokes = points.map((point, index) => line(point, table[index])).join("");
  if (simple) return { outline: closed(points), facets: closed(table) + spokes };

  const step = closed(insetPolygon(points, size.width * 0.1));
  // The keel: the line where the lower steps meet, seen through the table.
  const keel = shape === "ASSCHER" ? 0 : (size.length - size.width) / 2;
  const ends: [Point, Point] = [
    [0, -keel],
    [0, keel],
  ];
  const under = table.map((point) => line(point, point[1] < 0 ? ends[0] : ends[1])).join("");
  return {
    outline: closed(points),
    facets: closed(table) + spokes + step + under + (keel ? line(ends[0], ends[1]) : ""),
  };
}

/** Princess and radiant: straight sides with brilliant facets inside. */
function squareBrilliant(points: Point[], simple: boolean): StonePaths {
  const table = points.map((point) => mix([0, 0], point, 0.62));
  const spokes = points.map((point, index) => line(point, table[index])).join("");
  if (simple) return { outline: closed(points), facets: closed(table) + spokes };

  const longSides = points
    .map((point, index) => ({ index, to: points[(index + 1) % points.length], point }))
    .filter(({ point, to }) => point[0] === to[0] || point[1] === to[1]);
  const crown = longSides
    .map(({ point, to, index }) => {
      const middle = mix(point, to, 0.5);
      return line(table[index], middle) + line(middle, table[(index + 1) % points.length]);
    })
    .join("");
  const waist = closed(
    longSides.map(({ index }) => mix(table[index], table[(index + 1) % points.length], 0.5))
  );
  return { outline: closed(points), facets: closed(table) + spokes + crown + waist };
}

/**
 * Line paths for one stone, centred on 0,0 with y pointing down, in the same
 * unit as `size`. `simple` keeps only the table and spokes, for small icons.
 */
export function stonePaths(shape: string, size: StoneSize, simple = false): StonePaths {
  const straight = corners(shape, size);
  if (!straight) return brilliant(shape, size, simple);
  return shape === "PRINCESS" || shape === "RADIANT"
    ? squareBrilliant(straight, simple)
    : stepped(straight, size, shape, simple);
}

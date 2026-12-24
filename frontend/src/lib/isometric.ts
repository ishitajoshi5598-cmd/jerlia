/**
 * A small isometric camera for line drawings: the 2:1 view used on technical
 * drawings. World units are millimetres, x and y lie on the bench, z is up.
 * The view and the painting order follow Hairline (MIT, Lucas Marques).
 */
export type Flat = [number, number];

const COS = Math.SQRT1_2;
const TILT = 0.5;
const RISE = Math.sqrt(1 - TILT * TILT);

/** Returns a projector from world millimetres to drawing units. */
export function camera(scale: number, originX: number, originY: number) {
  return (x: number, y: number, z: number): Flat => [
    originX + (x - y) * COS * scale,
    originY + (x + y) * COS * TILT * scale - z * RISE * scale,
  ];
}

const point = ([x, y]: Flat) => `${x.toFixed(2)} ${y.toFixed(2)}`;

export const openPath = (points: Flat[]) =>
  points.map((p, index) => `${index ? "L" : "M"}${point(p)}`).join("");

export const closedPath = (points: Flat[]) => `${openPath(points)}Z`;

export const segment = (from: Flat, to: Flat) => `M${point(from)}L${point(to)}`;

/** Points spaced evenly round a full turn. */
export function turn(steps: number, at: (angle: number) => Flat): Flat[] {
  return Array.from({ length: steps }, (_, index) => at((index / steps) * Math.PI * 2));
}

/** The outline round a set of points: how a solid's silhouette is found. */
export function hull(points: Flat[]): Flat[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: Flat, a: Flat, b: Flat) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Flat[]) => {
    const chain: Flat[] = [];
    for (const p of list) {
      while (chain.length > 1 && cross(chain[chain.length - 2], chain[chain.length - 1], p) <= 0) {
        chain.pop();
      }
      chain.push(p);
    }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

export function isInside([x, y]: Flat, polygon: Flat[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The one unbroken run of points, on a closed loop, that pass a test. */
export function runOf(loop: Flat[], keep: (p: Flat) => boolean): Flat[] {
  const start = loop.findIndex((p, i) => keep(p) && !keep(loop[(i || loop.length) - 1]));
  if (start < 0) return [];
  const run: Flat[] = [];
  for (let i = 0; i < loop.length; i++) {
    const p = loop[(start + i) % loop.length];
    if (!keep(p)) break;
    run.push(p);
  }
  return run;
}

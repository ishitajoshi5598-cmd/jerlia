import { Suspense, lazy } from "react";

/**
 * Three interactive line figures from Hairline by Lucas Marques (MIT), one for
 * each moment when a page has nothing to show. They load only when needed and
 * hold still when the visitor prefers reduced motion.
 */
const FIGURES = {
  /** Test sieves, for a search that found no rings. */
  sieve: lazy(() =>
    import("@lucasmarkes/hairline/react").then(({ Sieve }) => ({ default: Sieve }))
  ),
  /** A stand loupe, for looking up an order. */
  loupe: lazy(() =>
    import("@lucasmarkes/hairline/react").then(({ Loupe }) => ({ default: Loupe }))
  ),
  /** An empty wire basket, for an empty bag. */
  basket: lazy(() =>
    import("@lucasmarkes/hairline/react").then(({ Basket }) => ({ default: Basket }))
  ),
};

type Props = {
  name: keyof typeof FIGURES;
  /** Read aloud in place of the drawing. */
  label: string;
  className?: string;
};

export function LineFigure({ name, label, className = "" }: Props) {
  const Figure = FIGURES[name];
  return (
    <div className={`line-figure aspect-[5/4] w-full ${className}`}>
      <Suspense fallback={null}>
        <Figure theme="light" label={label} intensity={0.6} />
      </Suspense>
    </div>
  );
}

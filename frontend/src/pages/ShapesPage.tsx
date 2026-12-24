import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Layout } from "../components/Layout";
import { StoneDrawing } from "../components/graphics/StoneDrawing";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { labelForShape } from "../lib/catalog";
import { fetchShapes, type PublicShapeCount } from "../lib/homeApi";
import { formatStoneSize, stoneSizeMm } from "../lib/stoneGeometry";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const WEIGHTS = [1, 1.5, 2, 3];

/** "You and me": two stones side by side, sharing the weight between them. */
const PAIR = ["PEAR", "EMERALD"];

/** One scale for the whole sheet: CSS pixels per millimetre, larger on wide screens. */
const SHEET = "[--mm:8] sm:[--mm:9.5]";
const WELL = "flex h-[136px] items-center justify-center sm:h-[164px]";

export function ShapesPage() {
  useDocumentTitle("Shop by shape | Jerlia", { canonicalPath: "/shapes" });
  const [shapes, setShapes] = useState<PublicShapeCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [carat, setCarat] = useState(WEIGHTS[0]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setShapes(await fetchShapes());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load shapes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Layout>
      <main className="pb-16 md:pb-24">
        <section className="border-b border-line bg-mist">
          <div className="container-page grid gap-8 py-10 md:py-14 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <h1 className="font-display text-4xl leading-[1.06] text-midnight sm:text-5xl md:text-6xl">
                Shop by shape
              </h1>
              <p className="mt-4 max-w-xl text-base leading-7 text-stone">
                Stones of the same weight can look very different in size. These are all drawn to
                one scale, so you can compare them by eye.
              </p>
            </div>
            <fieldset className="lg:col-span-5 lg:justify-self-end">
              <legend className="label">Draw every stone at</legend>
              <div className="mt-2 flex">
                {WEIGHTS.map((weight) => (
                  <label
                    key={weight}
                    className="relative -ml-px flex min-h-[48px] min-w-[72px] cursor-pointer items-center justify-center border border-field bg-white px-3 text-sm text-midnight transition-colors first:ml-0 hover:bg-paper has-[:checked]:z-10 has-[:checked]:border-blue has-[:checked]:bg-blue has-[:checked]:text-paper has-[:focus-visible]:z-20 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue"
                  >
                    <input
                      type="radio"
                      name="shape-weight"
                      value={weight}
                      checked={carat === weight}
                      onChange={() => setCarat(weight)}
                      className="sr-only"
                    />
                    {weight} carat
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </section>

        <div className={`container-page mt-8 md:mt-12 ${SHEET}`}>
          {loading && (
            <div
              className="grid grid-cols-2 gap-px bg-line p-px sm:grid-cols-3 lg:grid-cols-4"
              aria-label="Loading shapes"
            >
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="h-[250px] bg-paper p-5">
                  <div className="mx-auto mt-8 h-20 w-20 animate-pulse rounded-full bg-mist" />
                </div>
              ))}
            </div>
          )}

          {!loading && error && <ErrorState message={error} onRetry={load} />}

          {!loading && !error && shapes.length === 0 && (
            <EmptyState
              title="No shapes yet"
              message="Our collection is being prepared. Please check back soon."
            />
          )}

          {!loading && !error && shapes.length > 0 && (
            <>
              <ul className="grid grid-cols-2 border-l border-t border-line sm:grid-cols-3 lg:grid-cols-4">
                {shapes.map((shape) => {
                  const label = labelForShape(shape.value);
                  const size = stoneSizeMm(shape.value, carat);
                  return (
                    <li key={shape.value} className="min-w-0 border-b border-r border-line">
                      <Link
                        to={shape.href}
                        className="group flex h-full flex-col px-4 pb-5 pt-4 transition-colors hover:bg-mist/60 focus-visible:outline-offset-[-2px] sm:px-6 sm:pb-6"
                      >
                        <span className={`${WELL} text-blue`}>
                          {size ? (
                            <StoneDrawing shape={shape.value} size={size} pxPerMm="var(--mm)" />
                          ) : (
                            <span className="flex -rotate-12 items-center gap-0.5">
                              {PAIR.map((name) => {
                                const half = stoneSizeMm(name, carat / 2);
                                return half ? (
                                  <StoneDrawing key={name} shape={name} size={half} pxPerMm="var(--mm)" />
                                ) : null;
                              })}
                            </span>
                          )}
                        </span>
                        <span className="mt-2 font-display text-xl leading-tight text-midnight group-hover:text-blue sm:text-2xl">
                          {label}
                        </span>
                        <span className="mt-1.5 text-[13px] leading-5 text-stone">
                          {size ? `About ${formatStoneSize(size)}` : `Two stones of ${carat / 2} carat`}
                        </span>
                        <span className="mt-0.5 text-[13px] leading-5 text-stone">
                          {shape.count} {shape.count === 1 ? "ring" : "rings"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 max-w-2xl text-[13px] leading-6 text-stone">
                Sizes are for diamonds of typical proportions. Each stone is cut a little
                differently, so yours may be a few tenths of a millimetre larger or smaller.
              </p>
            </>
          )}
        </div>
      </main>
    </Layout>
  );
}

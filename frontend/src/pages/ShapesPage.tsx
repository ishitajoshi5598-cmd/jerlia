import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Layout } from "../components/Layout";
import { ShapeIcon } from "../components/ShapeIcon";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { Ornament } from "../components/Atelier";
import { labelForShape } from "../lib/catalog";
import { fetchShapes, type PublicShapeCount } from "../lib/homeApi";
import { useDocumentTitle } from "../lib/useDocumentTitle";

export function ShapesPage() {
  useDocumentTitle("Shop by shape | Jerlia", { canonicalPath: "/shapes" });
  const [shapes, setShapes] = useState<PublicShapeCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        <section className="border-b border-hairline bg-parchment py-10 md:py-16">
          <div className="container-page">
            <div className="max-w-3xl">
              <h1 className="font-display text-[22px] leading-[1.2] text-olive sm:text-5xl md:text-6xl">
                Shop by shape
              </h1>
              <div className="mt-5">
                <Ornament />
              </div>
              <p className="mt-4 max-w-xl text-base leading-7 text-stone">
                Find the shape that suits you, then browse the rings made in it.
              </p>
            </div>
          </div>
        </section>

        <div className="container-page mt-10 md:mt-14">
          {loading && (
            <div
              className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-4 sm:gap-x-6 lg:grid-cols-6"
              aria-label="Loading shapes"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex flex-col items-center gap-3">
                  <div className="aspect-square w-full max-w-[180px] animate-pulse rounded-full border border-hairline bg-parchment" />
                  <div className="h-4 w-20 animate-pulse bg-parchment" />
                  <div className="h-3 w-14 animate-pulse bg-parchment" />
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
              <ul className="grid grid-cols-3 gap-2 px-3 sm:hidden">
                {shapes.map((shape) => {
                  const label = labelForShape(shape.value);
                  return (
                    <li key={shape.value} className="min-w-0">
                      <Link
                        to={shape.href}
                        className="flex h-24 flex-col items-center justify-center gap-1 border border-hairline px-1 text-center transition-colors hover:border-brass focus-visible:outline-offset-2"
                        aria-label={`Shop ${label} rings, ${shape.count} ${
                          shape.count === 1 ? "ring" : "rings"
                        }`}
                      >
                        <ShapeIcon shape={shape.value} className="h-6 w-6 text-olive" />
                        <span className="font-display text-[13px] leading-tight text-olive">
                          {label}
                        </span>
                        <span className="text-xs text-stone">
                          {shape.count} {shape.count === 1 ? "ring" : "rings"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <ul className="hidden sm:grid sm:grid-cols-4 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-6">
              {shapes.map((shape) => {
                const label = labelForShape(shape.value);
                return (
                  <li key={shape.value} className="min-w-0">
                    <Link
                      to={shape.href}
                      className="group flex min-h-[44px] flex-col items-center gap-4 text-center focus-visible:outline-offset-4"
                      aria-label={`Shop ${label} rings, ${shape.count} ${
                        shape.count === 1 ? "ring" : "rings"
                      }`}
                    >
                      <span className="flex aspect-square w-full max-w-[170px] items-center justify-center rounded-full border border-hairline bg-parchment p-6 text-olive transition-colors duration-300 group-hover:border-brass group-hover:bg-linen">
                        <ShapeIcon
                          shape={shape.value}
                          className="h-16 w-16 text-olive transition-colors group-hover:text-brass sm:h-20 sm:w-20"
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-display text-lg leading-tight text-olive transition-colors group-hover:text-brass">
                          {label}
                        </span>
                        <span className="mt-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-stone">
                          {shape.count} {shape.count === 1 ? "ring" : "rings"}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
              </ul>
            </>
          )}
        </div>
      </main>
    </Layout>
  );
}

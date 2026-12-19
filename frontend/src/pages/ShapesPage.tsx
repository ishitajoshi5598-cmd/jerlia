import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Layout } from "../components/Layout";
import { ShapeIcon } from "../components/ShapeIcon";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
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
      <main className="container-page pb-16 pt-6 md:pb-24 md:pt-10">
        <div className="max-w-3xl">
          <p className="label-caps">Find your shape</p>
          <h1 className="mt-3 font-serif text-5xl font-medium leading-[1.02] tracking-[-0.01em] text-ink-900 md:text-6xl">
            Shop by <em className="font-normal italic">shape</em>
          </h1>
          <p className="mt-4 text-base leading-7 text-ink-700">
            From the soft curve of an oval to the clean lines of an emerald cut — find the
            silhouette that feels like yours.
          </p>
        </div>

        <div className="mt-10 md:mt-14">
          {loading && (
            <div
              className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-6 lg:grid-cols-6"
              aria-label="Loading shapes"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="flex flex-col items-center gap-3 sm:items-start">
                  <div className="h-28 w-28 animate-pulse rounded-full bg-ivory-100" />
                  <div className="h-4 w-20 animate-pulse bg-ivory-100" />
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
            <ul className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-4 sm:gap-x-6 lg:grid-cols-6">
              {shapes.map((shape) => {
                const label = labelForShape(shape.value);
                return (
                  <li key={shape.value} className="min-w-0">
                    <Link
                      to={shape.href}
                      className="group flex min-h-[44px] flex-col items-center gap-3 text-center sm:items-start sm:text-left"
                      aria-label={`Shop ${label} rings, ${shape.count} ${
                        shape.count === 1 ? "ring" : "rings"
                      }`}
                    >
                      <span className="flex h-28 w-28 items-center justify-center rounded-full border border-line bg-ivory-50 p-3 text-ink-900 transition-colors group-hover:border-gold">
                        <span className="gem-swatch flex h-full w-full items-center justify-center rounded-full">
                          <ShapeIcon shape={shape.value} className="h-16 w-16" />
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-medium uppercase leading-5 tracking-[0.12em] text-ink-900">
                          {label}
                        </span>
                        <span className="mt-1 block text-xs text-ink-500">
                          {shape.count} {shape.count === 1 ? "ring" : "rings"}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </Layout>
  );
}

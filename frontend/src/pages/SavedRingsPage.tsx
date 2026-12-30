import { useEffect, useState } from "react";
import { Layout } from "../components/Layout";
import { GalleryProductCard } from "../components/GalleryProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { LinkButton } from "../components/LinkButton";
import { API_BASE } from "../lib/apiBase";
import { useSavedRings } from "../lib/savedRings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import type { Product } from "../lib/types";

/** A saved piece that has since been removed from the shop comes back as null. */
async function fetchRing(slug: string): Promise<Product | null> {
  const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(slug)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Unable to load your saved pieces.");
  return ((await res.json()) as { product: Product }).product;
}

export function SavedRingsPage() {
  useDocumentTitle("Saved pieces | Aaveri", { noindex: true });
  const slugs = useSavedRings();
  const [rings, setRings] = useState<Record<string, Product | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const missing = slugs.filter((slug) => !(slug in rings)).join(",");

  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    const wanted = missing.split(",");
    setError(null);
    Promise.all(wanted.map(fetchRing))
      .then((found) => {
        if (cancelled) return;
        setRings((current) => ({
          ...current,
          ...Object.fromEntries(wanted.map((slug, index) => [slug, found[index]])),
        }));
      })
      .catch(() => {
        if (!cancelled) setError("Unable to load your saved pieces.");
      });
    return () => {
      cancelled = true;
    };
  }, [missing, attempt]);

  const shown = slugs.flatMap((slug) => rings[slug] ?? []);
  const loading = missing !== "" && !error;
  const unavailable = !loading ? slugs.length - shown.length : 0;

  return (
    <Layout>
      <main className="container-page pb-16 pt-6 md:pb-24">
        <h1 className="font-display text-4xl leading-[1.06] text-midnight sm:text-5xl">
          Saved pieces
        </h1>
        <p className="mt-3 max-w-xl text-base leading-7 text-stone">
          Rings, wedding rings, necklaces and earrings you marked with a heart. They are kept in
          this browser only.
        </p>
        {unavailable > 0 ? (
          <p
            className="mt-6 border border-line bg-mist px-4 py-3 text-sm text-midnight"
            role="status"
          >
            {unavailable} saved {unavailable === 1 ? "piece is" : "pieces are"} no longer in the
            collection and {unavailable === 1 ? "has" : "have"} been hidden.
          </p>
        ) : null}
        <div className="mt-8" aria-busy={loading}>
          {error ? (
            <ErrorState message={error} onRetry={() => setAttempt((count) => count + 1)} />
          ) : !loading && shown.length === 0 ? (
            <EmptyState
              title="Nothing saved yet"
              message="Press the heart on any piece and it will wait for you here."
              action={<LinkButton to="/">See the collection</LinkButton>}
            />
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
              {shown.map((ring) => (
                <GalleryProductCard key={ring.slug} product={ring} variant="catalog" />
              ))}
              {loading
                ? missing.split(",").map((slug) => <ProductCardSkeleton key={slug} />)
                : null}
            </div>
          )}
        </div>
      </main>
    </Layout>
  );
}

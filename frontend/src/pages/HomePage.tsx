import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Layout } from "../components/Layout";
import { LinkButton } from "../components/LinkButton";
import { ProductCard } from "../components/ProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import type { Product } from "../lib/types";
import { API_BASE } from "../lib/apiBase";
import { useDocumentTitle } from "../lib/useDocumentTitle";

type FeaturedResponse = { items: Product[] };

const BENEFITS = [
  {
    title: "Free size guide",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
        <path d="M3 8.5h18v7H3z" /><path d="M7 8.5v3M11 8.5v3M15 8.5v3M19 8.5v3" />
      </svg>
    ),
  },
  {
    title: "Insured shipping to the USA",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
        <path d="M12 3 5 6v5c0 4.5 3 7.7 7 10 4-2.3 7-5.5 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    title: "Handcrafted in India",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
        <path d="m12 3 4.5 4.5L12 12 7.5 7.5 12 3Z" /><path d="m12 12 4.5 4.5L12 21l-4.5-4.5L12 12Z" /><path d="M3 12h3M18 12h3" />
      </svg>
    ),
  },
];

export function HomePage() {
  useDocumentTitle("Jerlia | Fine rings", { canonicalPath: "/" });
  const [featured, setFeatured] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFeatured = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/products/featured`);
      if (!res.ok) throw new Error("Unable to load featured rings.");
      const data = (await res.json()) as FeaturedResponse;
      setFeatured(Array.isArray(data.items) ? data.items : []);
    } catch {
      setError("We couldn't load our rings right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeatured();
  }, [loadFeatured]);

  return (
    <Layout>
      <main>
        <section className="relative bg-mist">
          <img
            src="/images/rings/aurora-solitaire-diamond-ring-1.svg"
            alt="Aurora solitaire diamond ring in yellow gold, front view"
            className="h-[52vh] min-h-[360px] w-full object-cover md:h-[72vh] md:min-h-[520px]"
            decoding="async"
          />
          <div className="border-b border-line bg-paper p-6 md:absolute md:bottom-0 md:left-0 md:max-w-lg md:border-b-0 md:p-12">
            <h1 className="text-4xl font-semibold leading-[1.02] tracking-[-0.035em] text-ink-900 md:text-6xl">
              Fine rings for every day.
            </h1>
            <LinkButton to="/rings" className="mt-7">
              Shop rings
            </LinkButton>
          </div>
        </section>

        <section id="new-rings" className="container-page scroll-mt-24 py-16 md:py-24" aria-labelledby="new-rings-heading">
          <div className="flex items-end justify-between gap-6 border-b border-line pb-4">
            <h2 id="new-rings-heading" className="text-2xl font-semibold uppercase tracking-[-0.01em] text-ink-900 md:text-3xl">
              New rings
            </h2>
            <Link
              to="/rings"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-[11px] font-medium uppercase tracking-wideish text-ink-900 hover:text-ink-500"
            >
              View all <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>

          <div className="mt-8 md:mt-10">
            {loading && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4" aria-label="Loading new rings">
                {Array.from({ length: 4 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            )}

            {!loading && error && <ErrorState message={error} onRetry={loadFeatured} />}

            {!loading && !error && featured.length === 0 && (
              <EmptyState
                title="No rings yet"
                message="Our collection is being prepared. Please check back soon."
              />
            )}

            {!loading && !error && featured.length > 0 && (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 md:gap-y-14 lg:grid-cols-4">
                {featured.slice(0, 8).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="border-t border-line" aria-label="Why shop with Jerlia">
          <div className="container-page">
            <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {BENEFITS.map((benefit) => (
                <div key={benefit.title} className="flex min-h-[88px] items-center gap-4 py-6 sm:px-6 sm:first:pl-0 sm:last:pr-0">
                  <span className="shrink-0 text-ink-900">{benefit.icon}</span>
                  <p className="text-xs font-medium uppercase tracking-wideish text-ink-900">{benefit.title}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}

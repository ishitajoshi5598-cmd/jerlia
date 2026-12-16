import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Layout } from "../components/Layout";
import { LinkButton } from "../components/LinkButton";
import { ProductCard } from "../components/ProductCard";
import { ProductCardSkeleton } from "../components/ProductCardSkeleton";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import type { Product } from "../lib/types";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const METALS = [
  { value: "YELLOW_GOLD", label: "Yellow gold", note: "Warm and classic" },
  { value: "WHITE_GOLD", label: "White gold", note: "Bright and refined" },
  { value: "ROSE_GOLD", label: "Rose gold", note: "Soft and romantic" },
  { value: "PLATINUM", label: "Platinum", note: "Rare and enduring" },
  { value: "SILVER", label: "Silver", note: "Clean and effortless" },
] as const;

const STYLES = [
  { value: "SOLITAIRE", label: "Solitaire", note: "A single, striking stone" },
  { value: "HALO", label: "Halo", note: "A circle of light" },
  { value: "BAND", label: "Band", note: "Simple, made for every day" },
  { value: "VINTAGE", label: "Vintage", note: "Detail with character" },
  { value: "STACKABLE", label: "Stackable", note: "Layered, your way" },
] as const;

type FeaturedResponse = { items: Product[] };

export function HomePage() {
  useDocumentTitle("Jerlia | Fine rings");
  const [featured, setFeatured] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const apiBase = import.meta.env.VITE_API_URL || "http://localhost:4000";

  const loadFeatured = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/api/products/featured`);
      if (!res.ok) throw new Error("Unable to load featured rings.");
      const data = (await res.json()) as FeaturedResponse;
      setFeatured(Array.isArray(data.items) ? data.items : []);
    } catch {
      setError("We couldn't load our featured rings right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    void loadFeatured();
  }, [loadFeatured]);

  return (
    <Layout>
      <main>
        {/* Hero */}
        <section className="border-b border-line">
          <div className="container-page py-12 md:py-16 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-5">
                <p className="text-xs tracking-wideish uppercase text-ink-500">Fine rings, made to keep</p>
                <h1 className="mt-5 font-serif text-5xl leading-[1.05] md:text-6xl text-ink-900">
                  Quiet beauty,
                  <span className="block">made for every day.</span>
                </h1>
                <p className="mt-6 max-w-md text-base leading-8 text-ink-700">
                  Discover rings crafted with care and designed to feel personal&mdash;pieces to mark a moment or simply to wear.
                </p>
                <div className="mt-8 flex flex-wrap gap-4">
                  <LinkButton to="/rings" variant="primary">Shop rings</LinkButton>
                  <LinkButton to="/ring-size-guide" variant="secondary">Find your size</LinkButton>
                </div>
              </div>
              <div className="lg:col-span-7">
                <div className="border border-line bg-ivory-100 aspect-[4/5] sm:aspect-[5/4] lg:aspect-auto lg:h-[min(70vh,620px)] overflow-hidden">
                  <img
                    src="/images/rings/aurora-solitaire-diamond-ring-1.svg"
                    alt="Aurora solitaire diamond ring in yellow gold, front view"
                    className="h-full w-full object-cover"
                    decoding="async"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Featured rings */}
        <section className="container-page py-16 md:py-24" aria-labelledby="featured-heading">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs tracking-wideish uppercase text-ink-500">The collection</p>
              <h2 id="featured-heading" className="mt-3 font-serif text-4xl md:text-5xl text-ink-900">Featured rings</h2>
              <p className="mt-4 max-w-xl text-base leading-8 text-ink-700">
                A small selection of pieces we admire for their balance of character and simplicity.
              </p>
            </div>
            <Link to="/rings" className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700 self-start md:self-auto">
              View all rings
            </Link>
          </div>

          <div className="mt-10 md:mt-12">
            {loading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12" aria-label="Loading featured rings">
                {Array.from({ length: 4 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            )}

            {!loading && error && (
              <ErrorState message={error} onRetry={loadFeatured} />
            )}

            {!loading && !error && featured.length === 0 && (
              <EmptyState
                title="No featured rings yet"
                message="Our featured selection is being prepared. Please check back soon."
              />
            )}

            {!loading && !error && featured.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12">
                {featured.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Shop by metal */}
        <section className="border-y border-line bg-ivory-100" aria-labelledby="metal-heading">
          <div className="container-page py-16 md:py-24">
            <div className="max-w-xl">
              <p className="text-xs tracking-wideish uppercase text-ink-500">Shop by metal</p>
              <h2 id="metal-heading" className="mt-3 font-serif text-4xl md:text-5xl text-ink-900">The metal that feels like you</h2>
              <p className="mt-4 text-base leading-8 text-ink-700">
                Each metal has its own character. Choose the tone that suits your style.
              </p>
            </div>
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px bg-line border border-line">
              {METALS.map((metal) => (
                <Link
                  key={metal.value}
                  to={`/rings?metal=${metal.value}`}
                  className="group bg-ivory-50 p-6 md:p-7 hover:bg-ivory-100 transition-colors duration-150"
                >
                  <p className="font-serif text-2xl text-ink-900 group-hover:text-emerald-800 transition-colors duration-150">
                    {metal.label}
                  </p>
                  <p className="mt-2 text-sm text-ink-500">{metal.note}</p>
                  <span className="mt-6 inline-block text-xs tracking-wideish uppercase text-emerald-800">
                    Shop <span aria-hidden="true">&rarr;</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Shop by style */}
        <section className="container-page py-16 md:py-24" aria-labelledby="style-heading">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-xs tracking-wideish uppercase text-ink-500">Shop by style</p>
              <h2 id="style-heading" className="mt-3 font-serif text-4xl md:text-5xl text-ink-900">Find your form</h2>
              <p className="mt-4 text-base leading-8 text-ink-700">
                From a single stone to a simple band, explore the shapes that speak to you.
              </p>
            </div>
            <div className="lg:col-span-8">
              <ul className="divide-y divide-line border-y border-line">
                {STYLES.map((style) => (
                  <li key={style.value}>
                    <Link
                      to={`/rings?style=${style.value}`}
                      className="group flex items-baseline justify-between gap-6 py-5 md:py-6"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
                        <span className="font-serif text-2xl md:text-3xl text-ink-900 group-hover:text-emerald-800 transition-colors duration-150">
                          {style.label}
                        </span>
                        <span className="text-sm text-ink-500">{style.note}</span>
                      </div>
                      <span className="text-sm text-emerald-800 shrink-0" aria-hidden="true">&rarr;</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Brand story */}
        <section className="border-t border-line bg-ivory-100" aria-labelledby="story-heading">
          <div className="container-page py-16 md:py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6">
                <div className="border border-line bg-ivory-50 aspect-[5/4] overflow-hidden">
                  <img
                    src="/images/rings/luna-halo-diamond-ring-1.svg"
                    alt="Luna halo diamond ring in white gold, front view"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
              <div className="lg:col-span-5 lg:col-start-8">
                <p className="text-xs tracking-wideish uppercase text-ink-500">Our story</p>
                <h2 id="story-heading" className="mt-3 font-serif text-4xl md:text-5xl text-ink-900">Made with intention</h2>
                <p className="mt-6 text-base leading-8 text-ink-700">
                  Jerlia was born from a simple belief: a ring should feel as good as it looks. We focus on thoughtful design, honest materials, and pieces that hold their meaning over time.
                </p>
                <p className="mt-4 text-base leading-8 text-ink-700">
                  Each ring in our collection is chosen for its balance of beauty and wearability&mdash;made to be part of your everyday, not just the occasion.
                </p>
                <div className="mt-8">
                  <Link to="/rings" className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700">
                    Explore the collection
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}

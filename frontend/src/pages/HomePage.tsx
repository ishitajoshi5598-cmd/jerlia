import { useCallback, useEffect, useState, type CSSProperties } from "react";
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
import { useParallax, useReveal } from "../lib/useReveal";

type FeaturedResponse = { items: Product[] };

const HERO_WORDS = ["Rings", "made", "to", "be"];

const MARQUEE_ITEMS = [
  "Handcrafted in India",
  "Insured shipping to the USA",
  "Duties included at checkout",
  "Free size guide",
];

const STONES = [
  {
    value: "DIAMOND",
    label: "Diamond",
    background: "radial-gradient(circle at 32% 28%, #ffffff 0%, #e8eef5 36%, #b9c6d4 100%)",
  },
  {
    value: "SAPPHIRE",
    label: "Sapphire",
    background: "radial-gradient(circle at 32% 28%, #a9c7f2 0%, #2f5daa 46%, #142d5e 100%)",
  },
  {
    value: "EMERALD",
    label: "Emerald",
    background: "radial-gradient(circle at 32% 28%, #9be0b8 0%, #2e8b57 46%, #10442a 100%)",
  },
  {
    value: "RUBY",
    label: "Ruby",
    background: "radial-gradient(circle at 32% 28%, #ffb3ad 0%, #b22222 46%, #5a0d0d 100%)",
  },
  {
    value: "NONE",
    label: "None",
    background: "radial-gradient(circle at 32% 28%, #ffffff 0%, #ebe5db 55%, #c9c2b6 100%)",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Designed",
    copy: "Every ring begins with a sketch — proportion, setting and stone considered so it sits comfortably and looks right from every angle.",
    icon: (
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 20l4.5-1 9-9-3.5-3.5-9 9L4 20Z" />
        <path d="m12.5 8 3.5 3.5" />
        <path d="M14 4h6v6" />
      </svg>
    ),
  },
  {
    number: "02",
    title: "Handcrafted in India",
    copy: "Our artisans bring each piece to life by hand, setting every stone and finishing every surface with care.",
    icon: (
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 4h12l3 5-9 11L3 9l3-5Z" />
        <path d="M3 9h18M9 4 7.5 9 12 20l4.5-11L15 4" />
      </svg>
    ),
  },
  {
    number: "03",
    title: "Insured to your door",
    copy: "Each order is packed securely and shipped insured to the USA, with duties included at checkout.",
    icon: (
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 5 6v5c0 4.5 3 7.7 7 10 4-2.3 7-5.5 7-10V6l-7-3Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.16em] text-ink-600">
      <span className="h-px w-7 shrink-0 bg-gold" aria-hidden="true" />
      {children}
    </p>
  );
}

export function HomePage() {
  useDocumentTitle("Jerlia | Fine rings", { canonicalPath: "/" });
  const [featured, setFeatured] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const heroParallaxRef = useParallax<HTMLDivElement>(12);
  const featureParallaxRef = useParallax<HTMLDivElement>(10);
  const stonesReveal = useReveal<HTMLDivElement>();
  const newArrivalsReveal = useReveal<HTMLDivElement>();
  const featureReveal = useReveal<HTMLDivElement>();
  const stepsReveal = useReveal<HTMLDivElement>();
  const sizeBannerReveal = useReveal<HTMLDivElement>();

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

  const featureRing = !loading && !error ? featured[0] ?? null : null;
  const featureImage = featureRing?.images[0];

  return (
    <Layout>
      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-ivory-50">
          <div className="container-page grid items-center gap-10 py-12 md:grid-cols-12 md:gap-8 md:py-20 lg:py-24">
            <div className="md:col-span-6">
              <Eyebrow>Jerlia fine rings</Eyebrow>
              <h1 className="mt-5 font-serif text-[2.9rem] font-medium leading-[1.02] tracking-[-0.01em] text-ink-900 sm:text-6xl lg:text-7xl">
                {HERO_WORDS.map((word, index) => (
                  <span key={word}>
                    <span className="hero-word" style={{ "--i": index } as CSSProperties}>
                      {word}
                    </span>{" "}
                  </span>
                ))}
                <span className="hero-word font-normal italic" style={{ "--i": 4 } as CSSProperties}>
                  kept
                </span>
                <span className="hero-word" style={{ "--i": 5 } as CSSProperties}>
                  .
                </span>
              </h1>
              <p className="mt-6 max-w-md text-base leading-7 text-ink-700">
                Quietly elegant rings in precious metals and considered stones — made for
                everyday wear, and for keeping.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <LinkButton to="/rings">Shop rings</LinkButton>
                <LinkButton to="/ring-size-guide" variant="secondary">
                  Find your size
                </LinkButton>
              </div>
            </div>

            <div className="md:col-span-6">
              <div ref={heroParallaxRef} className="parallax relative mx-auto w-full max-w-[520px]">
                <div className="relative aspect-square overflow-hidden bg-ivory-50">
                  <div className="hero-ring-float relative z-10 h-full w-full">
                    <img
                      src="/images/rings/aurora-solitaire-diamond-ring-1.svg"
                      alt="Aurora solitaire diamond ring in yellow gold, front view"
                      width={1200}
                      height={1200}
                      className="h-full w-full object-cover"
                      decoding="async"
                    />
                  </div>
                  <div
                    className="hero-orbit pointer-events-none absolute inset-[7%] z-20 rounded-full border border-gold/50"
                    aria-hidden="true"
                  >
                    <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold" />
                  </div>
                  <div className="hero-shimmer" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Marquee strip */}
        <section className="marquee border-y border-ink-900 bg-ink-900" aria-label="Jerlia services">
          <div className="marquee-track py-3.5 text-[11px] font-medium uppercase tracking-[0.18em] text-white">
            {[false, true].map((isDuplicate) => (
              <div
                key={isDuplicate ? "duplicate" : "primary"}
                className="marquee-group"
                aria-hidden={isDuplicate ? "true" : undefined}
              >
                {MARQUEE_ITEMS.map((item) => (
                  <span key={item} className="flex shrink-0 items-center">
                    <span className="whitespace-nowrap px-1">{item}</span>
                    <span className="px-4 text-gold" aria-hidden="true">
                      &middot;
                    </span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* Shop by stone */}
        <section className="bg-paper py-16 md:py-24" aria-labelledby="shop-by-stone-heading">
          <div ref={stonesReveal.ref} className={`container-page ${stonesReveal.className}`} style={stonesReveal.style}>
            <div className="max-w-2xl">
              <Eyebrow>Find your stone</Eyebrow>
              <h2
                id="shop-by-stone-heading"
                className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
              >
                Shop by <em className="font-normal italic">stone</em>
              </h2>
              <p className="mt-4 text-base leading-7 text-ink-700">
                From the quiet brilliance of a diamond to the deep colour of a sapphire —
                choose the stone that feels like yours.
              </p>
            </div>

            <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-5 md:gap-x-6">
              {STONES.map((stone) => (
                <li key={stone.value} className="flex justify-center sm:justify-start">
                  <Link
                    to={`/rings?stone=${stone.value}`}
                    className="group flex min-h-[44px] flex-col items-center gap-3 text-center"
                    aria-label={`Shop ${stone.label} rings`}
                  >
                    <span className="flex h-[76px] w-[76px] items-center justify-center rounded-full border border-line p-1.5 group-hover:border-gold md:h-[88px] md:w-[88px]">
                      <span
                        className="gem-swatch block h-full w-full rounded-full"
                        style={{ background: stone.background }}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="text-xs font-medium uppercase tracking-[0.16em] text-ink-900">
                      {stone.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* New arrivals */}
        <section
          id="new-rings"
          className="scroll-mt-24 bg-ivory-50 py-16 md:py-24"
          aria-labelledby="new-rings-heading"
        >
          <div
            ref={newArrivalsReveal.ref}
            className={`container-page ${newArrivalsReveal.className}`}
            style={newArrivalsReveal.style}
          >
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
              <div>
                <Eyebrow>The latest pieces</Eyebrow>
                <h2
                  id="new-rings-heading"
                  className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
                >
                  New <em className="font-normal italic">arrivals</em>
                </h2>
              </div>
              <Link
                to="/rings"
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-[11px] font-medium uppercase tracking-wideish text-ink-900 hover:underline hover:decoration-gold hover:underline-offset-4"
              >
                View all <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>

            <div className="mt-8 md:mt-10">
              {loading && (
                <div
                  className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-4"
                  aria-label="Loading new rings"
                >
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
          </div>
        </section>

        {/* Feature split: newest featured ring */}
        {featureRing && (
          <section className="bg-paper py-16 md:py-24" aria-labelledby="feature-ring-heading">
            <div className="container-page grid items-center gap-10 md:grid-cols-12 md:gap-14">
              <div ref={featureParallaxRef} className="parallax md:col-span-6">
                <div className="relative aspect-[4/5] overflow-hidden bg-ivory-50">
                  {featureImage ? (
                    <img
                      src={featureImage.url}
                      alt={featureImage.altText}
                      width={1200}
                      height={1200}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <img
                      src="/images/rings/aurora-solitaire-diamond-ring-1.svg"
                      alt={featureRing.name}
                      width={1200}
                      height={1200}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
              </div>

              <div
                ref={featureReveal.ref}
                className={`md:col-span-6 ${featureReveal.className}`}
                style={featureReveal.style}
              >
                <Eyebrow>The piece we&rsquo;re loving</Eyebrow>
                <h2
                  id="feature-ring-heading"
                  className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
                >
                  Made to be noticed,{" "}
                  <em className="font-normal italic">never loud.</em>
                </h2>
                <p className="mt-5 text-base leading-7 text-ink-700">
                  Some rings ask for attention. This one simply belongs. A considered setting,
                  a stone with depth and a band shaped for everyday wear — made to be worn
                  often and kept for good.
                </p>
                <p className="mt-6 font-serif text-2xl font-medium text-ink-900">
                  {featureRing.name}
                </p>
                <div className="mt-6">
                  <LinkButton to={`/rings/${featureRing.slug}`}>Shop this ring</LinkButton>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* How your ring is made */}
        <section className="bg-ivory-50 py-16 md:py-24" aria-labelledby="how-made-heading">
          <div ref={stepsReveal.ref} className={`container-page ${stepsReveal.className}`} style={stepsReveal.style}>
            <div className="max-w-2xl">
              <Eyebrow>From sketch to doorstep</Eyebrow>
              <h2
                id="how-made-heading"
                className="mt-3 font-serif text-4xl font-medium leading-[1.05] text-ink-900 md:text-5xl"
              >
                How your ring is <em className="font-normal italic">made</em>
              </h2>
            </div>

            <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
              {STEPS.map((step) => (
                <li key={step.number} className="flex h-full flex-col border-t border-gold/60 pt-6">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-serif text-4xl font-medium text-ink-900">{step.number}</span>
                    <span className="shrink-0 text-gold">{step.icon}</span>
                  </div>
                  <h3 className="mt-5 font-serif text-2xl font-medium text-ink-900">{step.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-ink-700">{step.copy}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Size guide banner */}
        <section className="bg-ink-900 text-white" aria-labelledby="size-banner-heading">
          <div
            ref={sizeBannerReveal.ref}
            className={`container-page flex flex-col items-start gap-6 py-12 md:flex-row md:items-center md:justify-between md:py-16 ${sizeBannerReveal.className}`}
            style={sizeBannerReveal.style}
          >
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-gold">The right fit</p>
              <h2
                id="size-banner-heading"
                className="mt-3 font-serif text-3xl font-medium leading-[1.05] text-white md:text-4xl"
              >
                Not sure of your <em className="font-normal italic">size?</em>
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/80">
                Our free ring size guide makes it simple to find your fit before you order.
              </p>
            </div>
            <LinkButton to="/ring-size-guide" variant="secondary" className="shrink-0">
              Find your size
            </LinkButton>
          </div>
        </section>
      </main>
    </Layout>
  );
}

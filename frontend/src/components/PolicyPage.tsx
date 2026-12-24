import { useCallback, useEffect, useState } from "react";
import { Layout } from "./Layout";
import { LinkButton } from "./LinkButton";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { fetchPolicyPage, type PolicyPageData } from "../lib/policyApi";
import { DRAFT_MARKER, PageText } from "./PageText";

type Props = {
  slug: "shipping" | "returns" | "contact" | "terms" | "privacy";
  fallbackTitle: string;
};

export function PolicyPage({ slug, fallbackTitle }: Props) {
  const [page, setPage] = useState<PolicyPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useDocumentTitle(`${page?.title ?? fallbackTitle} | Jerlia`, { canonicalPath: `/${slug}` });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPolicyPage(slug);
      setPage(data);
    } catch (err) {
      setPage(null);
      setError(err instanceof Error ? err.message : "Unable to load this page.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const isDraft = page?.content.includes(DRAFT_MARKER) ?? false;

  return (
    <Layout>
      <main className="container-page py-12 md:py-20">
        <h1 className="max-w-4xl font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">{page?.title ?? fallbackTitle}</h1>
        <div className="mt-5">
          <span className="block h-px w-12 bg-champagne" aria-hidden="true" />
        </div>
        {page?.description && (
          <p className="mt-5 max-w-2xl text-base leading-7 text-stone">{page.description}</p>
        )}

        {loading && <p className="mt-8 text-sm text-stone">Loading…</p>}

        {!loading && error && (
          <div className="mt-8 max-w-2xl border-y border-line py-6">
            <p className="text-sm text-midnight">{error}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="text-link mt-3 text-sm"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && page && (
          <div className="mt-10 max-w-3xl border-t border-line pt-8">
            {isDraft && (
              <p className="mb-6 border border-champagne bg-champagne/25 px-4 py-3 text-sm text-midnight" role="note">
                This page is a draft. A lawyer still has to review it, so it may change.
              </p>
            )}
            <div className="space-y-5 text-base leading-7 text-stone">
              <PageText content={page.content} />
            </div>
            <p className="mt-8 border-t border-line pt-4 text-xs text-stone">
              Last updated{" "}
              {new Date(page.updatedAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        )}

        <div className="mt-10">
          <LinkButton to="/rings" variant="secondary">
            Explore rings
          </LinkButton>
        </div>
      </main>
    </Layout>
  );
}

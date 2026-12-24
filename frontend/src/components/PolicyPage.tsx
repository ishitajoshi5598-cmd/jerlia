import { useCallback, useEffect, useState } from "react";
import { Layout } from "./Layout";
import { LinkButton } from "./LinkButton";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { fetchPolicyPage, type PolicyPageData } from "../lib/policyApi";
import type { ReactNode } from "react";

const DRAFT_MARKER = "[DRAFT - REVIEW WITH LAWYER]";

type Props = {
  slug: "shipping" | "returns" | "contact" | "terms" | "privacy";
  fallbackTitle: string;
};

function renderPolicyContent(content: string): ReactNode[] {
  const blocks = content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    const lines = block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 1 && lines[0] === DRAFT_MARKER) {
      return (
        <p
          key={index}
          className="inline-block border border-champagne bg-champagne/25 px-3 py-1.5 text-xs font-medium text-midnight"
        >
          {lines[0]}
        </p>
      );
    }

    if (lines.length === 1 && lines[0].startsWith("## ")) {
      return (
        <h2 key={index} className="pt-5 font-display text-2xl leading-tight text-midnight">
          {lines[0].slice(3)}
        </h2>
      );
    }

    if (lines.every((line) => /^\d+\. /.test(line))) {
      return (
        <ol key={index} className="list-decimal space-y-2 pl-5">
          {lines.map((line, lineIndex) => (
            <li key={lineIndex}>{line.replace(/^\d+\. /, "")}</li>
          ))}
        </ol>
      );
    }

    if (lines.length > 0 && lines.every((line) => line.startsWith("- "))) {
      return (
        <ul key={index} className="list-disc space-y-2 pl-5">
          {lines.map((line, lineIndex) => (
            <li key={lineIndex}>{line.slice(2)}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={index}>
        {lines.map((line, lineIndex) => (
          <span key={lineIndex}>
            {lineIndex > 0 && <br />}
            {line}
          </span>
        ))}
      </p>
    );
  });
}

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
              {renderPolicyContent(page.content)}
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

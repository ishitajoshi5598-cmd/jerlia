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
          className="inline-block border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium tracking-wide text-amber-900"
        >
          {lines[0]}
        </p>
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

  useDocumentTitle(`${page?.title ?? fallbackTitle} | Jerlia`);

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
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">Jerlia</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">{page?.title ?? fallbackTitle}</h1>
        {page?.description && (
          <p className="mt-5 max-w-2xl text-base leading-8 text-ink-700">{page.description}</p>
        )}

        {loading && <p className="mt-8 text-sm text-ink-700">Loading...</p>}

        {!loading && error && (
          <div className="mt-8 max-w-2xl border border-line bg-ivory-100 p-6">
            <p className="text-sm text-ink-900">{error}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-3 text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && page && (
          <div className="mt-8 border border-line bg-ivory-100 p-6 md:p-8 max-w-3xl">
            {isDraft && (
              <p className="mb-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="note">
                This policy is a draft outline awaiting legal review and is not finished legal wording.
              </p>
            )}
            <div className="text-sm leading-7 text-ink-700 space-y-4">
              {renderPolicyContent(page.content)}
            </div>
            <p className="mt-6 border-t border-line pt-4 text-xs text-ink-500">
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
            Browse rings
          </LinkButton>
        </div>
      </main>
    </Layout>
  );
}

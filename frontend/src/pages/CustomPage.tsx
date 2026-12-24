import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";
import { Layout } from "../components/Layout";
import { PageText } from "../components/PageText";
import { fetchCustomPage, type CustomPageData } from "../lib/customPageApi";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { NotFoundPage } from "./NotFoundPage";

type State =
  { status: "loading" | "missing" | "error" } | { status: "ready"; page: CustomPageData };

/** A page the owner wrote in the admin, at /pages/<slug>. */
export function CustomPage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const [state, setState] = useState<State>({ status: "loading" });

  const load = useCallback(
    (isCurrent: () => boolean) => {
      setState({ status: "loading" });
      fetchCustomPage(slug)
        .then((page) => {
          if (isCurrent()) setState(page ? { status: "ready", page } : { status: "missing" });
        })
        .catch(() => {
          if (isCurrent()) setState({ status: "error" });
        });
    },
    [slug],
  );

  useEffect(() => {
    let current = true;
    load(() => current);
    return () => {
      current = false;
    };
  }, [load]);

  if (state.status === "missing") return <NotFoundPage />;
  if (state.status === "ready") return <ReadyPage page={state.page} />;

  return (
    <Layout>
      <main className="container-page min-h-[50vh] py-12 md:py-20">
        {state.status === "loading" ? (
          <p className="text-sm text-stone">Loading…</p>
        ) : (
          <>
            <p className="text-base text-midnight">This page could not be loaded.</p>
            <button
              type="button"
              onClick={() => load(() => true)}
              className="text-link mt-3 text-sm"
            >
              Try again
            </button>
          </>
        )}
      </main>
    </Layout>
  );
}

function ReadyPage({ page }: { page: CustomPageData }) {
  useDocumentTitle(`${page.title} | Jerlia`, {
    description: page.description ?? undefined,
    canonicalPath: `/pages/${page.slug}`,
  });
  return (
    <Layout>
      <main className="container-page py-12 md:py-20">
        <h1 className="max-w-4xl break-words font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">
          {page.title}
        </h1>
        {page.description ? (
          <p className="mt-5 max-w-2xl text-base leading-7 text-stone">{page.description}</p>
        ) : null}
        <div className="mt-10 max-w-3xl space-y-5 break-words border-t border-line pt-8 text-base leading-7 text-stone">
          <PageText content={page.content} />
        </div>
      </main>
    </Layout>
  );
}

import { useEffect, useState } from "react";
import { Layout } from "../components/Layout";
import { LinkButton } from "../components/LinkButton";
import { Ornament } from "../components/Atelier";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { DEFAULT_ABOUT_PAGE, fetchAboutPage, type AboutPageContent } from "../lib/homeApi";

export function AboutPage() {
  useDocumentTitle("About Jerlia", {
    canonicalPath: "/about",
    description:
      "Jerlia designs fine rings in precious metals and thoughtful stones, handcrafted in India and made to be kept.",
  });
  const [page, setPage] = useState<AboutPageContent>(DEFAULT_ABOUT_PAGE);

  useEffect(() => {
    let active = true;
    fetchAboutPage()
      .then((result) => {
        if (active) setPage(result);
      })
      .catch(() => {
        // Keep the built-in draft copy if the request fails.
      });
    return () => {
      active = false;
    };
  }, []);

  const paragraphs = page.content
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <Layout>
      <main className="container-page py-12 md:py-20">
        <p className="label-caps">Jerlia</p>
        <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.04] text-olive md:text-6xl">
          {page.title}
        </h1>
        <div className="mt-6">
          <Ornament />
        </div>
        <div className="mt-8 max-w-2xl space-y-5 text-base leading-8 text-stone">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <LinkButton to="/rings">Shop rings</LinkButton>
          <LinkButton to="/ring-size-guide" variant="secondary">
            Find your size
          </LinkButton>
        </div>
      </main>
    </Layout>
  );
}

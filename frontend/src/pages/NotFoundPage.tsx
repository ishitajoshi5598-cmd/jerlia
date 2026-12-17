import { useDocumentTitle } from "../lib/useDocumentTitle";
import { Layout } from "../components/Layout";
import { Link } from "react-router-dom";

export function NotFoundPage() {
  useDocumentTitle("Page not found | Jerlia", { noindex: true });
  return (
    <Layout>
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">Page not found</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">This page could not be found</h1>
        <p className="mt-5 max-w-2xl text-base leading-8 text-ink-700">
          The page you are looking for may have been moved or is not yet available.
        </p>
        <div className="mt-10">
          <Link to="/" className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700">
            Go to the home page
          </Link>
        </div>
      </main>
    </Layout>
  );
}

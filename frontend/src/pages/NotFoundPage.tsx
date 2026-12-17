import { useDocumentTitle } from "../lib/useDocumentTitle";
import { Layout } from "../components/Layout";
import { Link } from "react-router";

export function NotFoundPage() {
  useDocumentTitle("Page not found | Jerlia", { noindex: true });
  return (
    <Layout>
      <main className="container-page py-14 md:py-24">
        <p className="label-caps">Page not found</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-[-0.03em] text-ink-900 md:text-6xl">This page could not be found</h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-ink-700">
          The page you are looking for may have been moved or is not yet available.
        </p>
        <div className="mt-10">
          <Link to="/" className="btn-primary">
            Go to the home page
          </Link>
        </div>
      </main>
    </Layout>
  );
}

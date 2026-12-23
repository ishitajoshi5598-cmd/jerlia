import { useDocumentTitle } from "../lib/useDocumentTitle";
import { Layout } from "../components/Layout";
import { Link } from "react-router";

export function NotFoundPage() {
  useDocumentTitle("Page not found | Jerlia", { noindex: true });
  return (
    <Layout>
      <main className="container-page py-14 md:py-24">
        <p className="label-caps">Page not found</p>
        <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">
          This page has wandered off.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-stone">
          The page you&rsquo;re looking for may have moved, or it may never have existed.
          Let&rsquo;s get you back to the rings.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/" className="btn-primary">
            Return home
          </Link>
          <Link to="/rings" className="btn-secondary">
            Explore rings
          </Link>
        </div>
      </main>
    </Layout>
  );
}

import { useDocumentTitle } from "../lib/useDocumentTitle";
import { Layout } from "../components/Layout";
import { Link } from "react-router";

export function NotFoundPage() {
  useDocumentTitle("Page not found | Jerlia", { noindex: true });
  return (
    <Layout>
      <main className="container-page py-14 md:py-24">
        <p className="label-caps">404</p>
        <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">
          We couldn&rsquo;t find that page.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-stone">
          The address may have changed, or the page may no longer exist. Here are two ways
          back.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/" className="btn-primary">
            Go home
          </Link>
          <Link to="/rings" className="btn-secondary">
            Shop rings
          </Link>
        </div>
      </main>
    </Layout>
  );
}

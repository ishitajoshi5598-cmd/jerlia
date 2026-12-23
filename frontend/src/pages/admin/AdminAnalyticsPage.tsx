import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { JerliaMark } from "../../components/graphics/JerliaMark";

/** Placeholder for analytics until the reporting endpoints exist. */
export function AdminAnalyticsPage() {
  useDocumentTitle("Analytics | Jerlia Admin", { noindex: true });
  return (
    <div>
      <h1 className="font-display text-3xl text-midnight md:text-4xl">Analytics</h1>
      <div className="mt-8 flex flex-col items-center justify-center rounded-[2px] border border-line bg-white px-6 py-16 text-center">
        <JerliaMark className="h-16 w-16 text-blue" />
        <p className="mt-5 font-display text-2xl text-midnight">Reports are not built yet</p>
        <p className="mt-2 max-w-md text-sm leading-6 text-stone">
          Store visits, conversion and product reports will live here once the visit counter and reporting
          endpoints exist. The home dashboard already shows the sales KPIs from your orders.
        </p>
        <a href="/admin" className="admin-btn-secondary mt-6">
          Back to home
        </a>
      </div>
    </div>
  );
}

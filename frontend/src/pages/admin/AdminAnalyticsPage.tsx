import { useDocumentTitle } from "../../lib/useDocumentTitle";

/** Placeholder for analytics until the reporting endpoints exist. */
export function AdminAnalyticsPage() {
  useDocumentTitle("Analytics | Jerlia Admin", { noindex: true });
  return (
    <div>
      <h1 className="font-display text-3xl text-olive md:text-4xl">Analytics</h1>
      <div className="mt-8 flex flex-col items-center justify-center rounded-[14px] border border-hairline bg-linen px-6 py-16 text-center">
        <span aria-hidden="true" className="block h-20 w-16 rounded-t-[999px] border border-b-0 border-brass/40" />
        <p className="mt-5 font-display text-2xl text-olive">Reports are not built yet</p>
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

import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Layout } from "../components/Layout";

function labelFor(key: string, value: string) {
  if (key === "metal" || key === "style" || key === "stone") {
    return value.toLowerCase().split("_").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
  }
  return value;
}

export function RingsPage() {
  const [params] = useSearchParams();
  const entries = useMemo(() => Array.from(params.entries()), [params]);

  return (
    <Layout>
      <main className="container-page py-14 md:py-20">
        <p className="text-xs tracking-wideish uppercase text-ink-500">The collection</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl text-ink-900">Rings</h1>
        <p className="mt-5 max-w-2xl text-base leading-8 text-ink-700">
          Our rings collection is coming soon. We’re preparing a calm, considered browsing experience with filters and full product details.
        </p>

        {entries.length > 0 && (
          <div className="mt-8 border border-line bg-ivory-100 p-5 max-w-3xl">
            <p className="text-sm text-ink-900">Selected filters (coming soon)</p>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-700">
              {entries.map(([k, v]) => (
                <li key={`${k}-${v}`}>
                  <span className="text-ink-500">{k}:</span> {labelFor(k, v)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-10">
          <Link to="/" className="text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700">
            Return to the home page
          </Link>
        </div>
      </main>
    </Layout>
  );
}

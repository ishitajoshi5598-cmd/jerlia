import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { Layout } from "../components/Layout";
import { formatPriceCents } from "../lib/format";
import { designName, fetchReadyPieces, readyOptions } from "../lib/readyPieces";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import type { Product } from "../lib/types";

const TABS = [["rings", "Rings"], ["wedding-rings", "Wedding rings"], ["necklaces", "Necklaces"], ["earrings", "Earrings"], ["bracelets", "Bracelets"]];
const FILTERS = [
  { key: "metal", label: "Metal", values: [["YELLOW_GOLD", "Yellow gold"], ["WHITE_GOLD", "White gold"], ["ROSE_GOLD", "Rose gold"], ["PLATINUM", "Platinum"]] },
  { key: "shape", label: "Shape", values: ["ROUND", "OVAL", "EMERALD", "RADIANT", "PEAR", "CUSHION", "MARQUISE", "PRINCESS"].map((v) => [v, v[0] + v.slice(1).toLowerCase()]) },
];

export function ReadyToShipPage() {
  useDocumentTitle("Ready to ship");
  const [category, setCategory] = useState("rings");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [items, setItems] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");
  const location = useLocation();
  const [carat, setCarat] = useState("");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setItems([]);
    fetchReadyPieces(category, filters)
      .then((all) => {
        if (cancelled) return;
        setItems(all);
        setStatus("done");
      })
      .catch(() => !cancelled && setStatus("error"));
    return () => {
      cancelled = true;
    };
  }, [category, filters]);

  const caratsOf = (item: Product) =>
    item.optionGroups?.find((group) => group.kind === "CARAT")?.options.map((option) => option.value) ?? [];
  const carats = [...new Set(items.flatMap(caratsOf))].sort((a, b) => parseFloat(a) - parseFloat(b));

  // One card per ring design; other jewellery is listed piece by piece.
  const designs = new Map<string, Product[]>();
  for (const item of items.filter((i) => !carat || caratsOf(i).includes(carat))) {
    const key = category === "rings" ? designName(item.name) : item.slug;
    designs.set(key, [...(designs.get(key) ?? []), item]);
  }

  return (
    <Layout>
      <section className="bg-blue py-14 text-center text-white">
        <h1 className="font-display text-4xl md:text-5xl">Ready to ship</h1>
        <p className="mx-auto mt-3 max-w-xl px-4">Finished pieces, already made. No crafting wait.</p>
      </section>
      <div className="container-page py-6">
        <div className="flex gap-2 overflow-x-auto pb-3">
          {TABS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={category === value} onClick={() => { setFilters({}); setCarat(""); setCategory(value); }}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm ${category === value ? "border-blue bg-blue text-white" : "border-line bg-white text-midnight"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-y border-line py-3">
          {FILTERS.map((filter) => (
            <select key={filter.key} aria-label={filter.label} value={filters[filter.key] ?? ""} className="rounded-md border border-field bg-white px-3 py-2 text-sm text-midnight"
              onChange={(event) => {
                const next = { ...filters, [filter.key]: event.target.value };
                if (!event.target.value) delete next[filter.key];
                setFilters(next);
              }}>
              <option value="">{filter.label}: any</option>
              {filter.values.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          ))}
          <select aria-label="Carat" value={carat} onChange={(event) => setCarat(event.target.value)} className="rounded-md border border-field bg-white px-3 py-2 text-sm text-midnight">
            <option value="">Carat: any</option>
            {carats.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <p className="ml-auto text-sm text-stone" aria-live="polite">{status === "done" ? `${designs.size} ${designs.size === 1 ? "design" : "designs"} ready to ship` : ""}</p>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {[...designs].map(([key, pieces]) => {
            const first = pieces[0];
            const options = pieces.flatMap(readyOptions);
            const name = category === "rings" ? key : first.name;
            return (
              <Link key={key} to={`/${category}/${first.slug}`} state={{ background: location }} className="block text-midnight">
                <span className="block aspect-[4/5] overflow-hidden rounded-lg bg-mist">
                  {first.images[0] ? <img src={first.images[0].url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" /> : null}
                </span>
                <span className="mt-2 block font-display text-xl">{name}</span>
                <span className="block text-sm">From {formatPriceCents(Math.min(...options.map((o) => o.price)))}</span>
                <span className="block text-xs text-stone underline">{options.length > 1 ? `View ${options.length} ${category === "rings" ? "rings" : "options"}` : "View"}</span>
              </Link>
            );
          })}
        </div>
        {status === "loading" ? <p className="py-10 text-center text-stone">Loading…</p> : null}
        {status === "error" ? <p role="alert" className="py-10 text-center text-midnight">We couldn’t load these pieces. Please refresh the page.</p> : null}
        {status === "done" && designs.size === 0 ? (
          <p className="py-10 text-center text-midnight">Nothing ready to ship here just now. <Link to={`/${category}`} className="underline">See made-to-order designs</Link>.</p>
        ) : null}
        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {[["Find your size", "Use our size guide before you order.", "/ring-size-guide"], ["Delivery", "See how and when we send orders.", "/shipping"], ["Need help?", "Ask us about any piece.", "/contact"]].map(([title, text, to]) => (
            <Link key={to} to={to} className="rounded-lg bg-mist p-5 text-midnight hover:underline">
              <span className="block font-display text-xl">{title}</span>
              <span className="text-sm">{text}</span>
            </Link>
          ))}
        </div>
      </div>
    </Layout>
  );
}

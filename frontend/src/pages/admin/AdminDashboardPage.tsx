import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { adminGetOrderDashboard, type AdminOrderDashboard } from "../../lib/adminApi";

type DashboardTile = {
  key: keyof Pick<AdminOrderDashboard, "toAccept" | "inProduction" | "readyToShip" | "late" | "refundDue">;
  label: string;
  caption: string;
  href: string;
  alert?: boolean;
};

const TILES: DashboardTile[] = [
  {
    key: "toAccept",
    label: "To accept",
    caption: "New paid orders waiting for acceptance",
    href: "/admin/orders?fulfillmentStatus=PLACED",
  },
  {
    key: "inProduction",
    label: "In production",
    caption: "Orders currently being crafted",
    href: "/admin/orders?fulfillmentStatus=IN_PRODUCTION",
  },
  {
    key: "readyToShip",
    label: "Ready to ship",
    caption: "Packed orders awaiting dispatch",
    href: "/admin/orders?fulfillmentStatus=READY_TO_SHIP",
  },
  {
    key: "late",
    label: "Late",
    caption: "Past the dispatch-by date, not shipped yet",
    href: "/admin/orders?filter=LATE",
    alert: true,
  },
  {
    key: "refundDue",
    label: "Refund due",
    caption: "Cancelled paid orders with money still owed back",
    href: "/admin/orders?filter=REFUND_DUE",
    alert: true,
  },
];

export function AdminDashboardPage() {
  useDocumentTitle("Fulfilment dashboard | Jerlia Admin", { noindex: true });

  const [dashboard, setDashboard] = useState<AdminOrderDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDashboard(await adminGetOrderDashboard());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load the fulfilment dashboard.");
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-caps">Atelier operations</p>
          <h1 className="mt-2 font-serif text-4xl text-ink-900">Fulfilment dashboard</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-stone">
            Every tile opens the order list pre-filtered to those orders. Counts update on every
            visit.
          </p>
        </div>
        <Link
          to="/admin/orders"
          className="inline-flex min-h-[44px] items-center border border-olive px-4 text-xs font-semibold uppercase tracking-[0.14em] text-olive transition-colors hover:bg-parchment"
        >
          All orders
        </Link>
      </div>

      {loading && !dashboard && <p className="mt-8 text-sm text-stone">Loading dashboard...</p>}

      {error && (
        <div className="mt-8 max-w-2xl border border-hairline bg-linen p-6">
          <p className="text-sm text-ink-900">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 text-sm text-brass underline underline-offset-4 hover:text-olive"
          >
            Try again
          </button>
        </div>
      )}

      {dashboard && (
        <div
          className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
          aria-busy={loading}
          aria-live="polite"
        >
          {TILES.map((tile) => {
            const count = dashboard[tile.key];
            const accent = tile.alert
              ? "border-l-4 border-l-red-700"
              : "border-l-4 border-l-brass";
            return (
              <Link
                key={tile.key}
                to={tile.href}
                className={`group flex min-h-[164px] flex-col justify-between border border-hairline ${accent} bg-linen p-5 transition-colors hover:border-brass hover:bg-parchment`}
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brass">
                    {tile.label}
                  </p>
                  <p
                    className={`mt-3 font-serif text-5xl leading-none tabular-nums ${
                      tile.alert && count > 0 ? "text-red-800" : "text-olive"
                    }`}
                  >
                    {count}
                  </p>
                </div>
                <div className="mt-4">
                  <p className="text-xs leading-5 text-stone">{tile.caption}</p>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-olive underline decoration-brass/60 underline-offset-4 group-hover:text-brass">
                    View orders
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

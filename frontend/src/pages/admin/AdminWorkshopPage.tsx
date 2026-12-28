import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useAdminAuth } from "../../lib/adminAuth";
import { fulfillmentStatusLabel, type FulfillmentStatus } from "../../lib/fulfillment";
import { parseOrderOptions } from "../../lib/orderOptions";
import { describeSize } from "../../lib/categories";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { fetchWorkshop, moveWorkshopOrder, type WorkshopOrder } from "../../lib/workshopApi";
import { daysUntil, dueLabel } from "../../lib/workshopDates";

const STAGES: { status: FulfillmentStatus; title: string }[] = [
  { status: "PLACED", title: "To accept" },
  { status: "ACCEPTED", title: "Accepted" },
  { status: "IN_PRODUCTION", title: "At the bench" },
  { status: "QUALITY_CHECK", title: "Checking" },
  { status: "READY_TO_SHIP", title: "Ready to ship" },
];

const MOVE_LABELS: Partial<Record<FulfillmentStatus, string>> = {
  ACCEPTED: "Accept and email customer",
  IN_PRODUCTION: "Start making",
  QUALITY_CHECK: "Send to checking",
  READY_TO_SHIP: "Passed, ready to ship",
};

function OrderCard({
  order,
  busy,
  onMove,
}: {
  order: WorkshopOrder;
  busy: boolean;
  onMove: (order: WorkshopOrder) => void;
}) {
  const path = `/admin/orders/${encodeURIComponent(order.orderNumber)}`;
  const days = daysUntil(order.dispatchBy);
  const urgent = order.isLate || days <= 0;
  return (
    <li className={`border bg-white p-4 ${urgent ? "border-danger" : "border-line"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className={`text-sm font-semibold ${urgent ? "text-danger" : "text-midnight"}`}>
          {dueLabel(days)}
        </p>
        <p className="text-xs text-stone">
          {new Date(order.dispatchBy).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}
        </p>
      </div>
      <ul className="mt-3 space-y-3">
        {order.items.map((item, index) => (
          <li key={index} className="flex gap-3">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                className="h-12 w-12 shrink-0 bg-mist object-cover"
              />
            ) : null}
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm leading-5 text-midnight">{item.productName}</p>
              <p className="mt-0.5 text-xs leading-5 text-stone">
                {[
                  item.sizeText ?? describeSize(item.sizeType, item.ringSize),
                  ...parseOrderOptions(item.selectedOptions).map((option) => option.label),
                  ...(item.quantity > 1 ? [`${item.quantity} pieces`] : []),
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              {item.engravingText ? (
                <p className="break-words text-xs leading-5 text-blue">
                  Engrave “{item.engravingText}”
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-x-4 text-xs">
        <Link
          to={path}
          className="inline-flex min-h-[44px] items-center break-all text-blue underline underline-offset-4"
        >
          {order.orderNumber}
        </Link>
        <Link
          to={`${path}/job-card`}
          className="inline-flex min-h-[44px] items-center text-blue underline underline-offset-4"
        >
          Job card
        </Link>
        <span className="inline-flex min-h-[44px] items-center text-stone">
          {order.photoCount === 1 ? "1 photo" : `${order.photoCount} photos`}
        </span>
      </div>
      {order.nextStatus ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => onMove(order)}
          className="btn-secondary mt-1 min-h-[44px] w-full px-3 text-[13px]"
        >
          {MOVE_LABELS[order.nextStatus] ?? fulfillmentStatusLabel(order.nextStatus)}
        </button>
      ) : (
        <Link to={path} className="btn-secondary mt-1 min-h-[44px] w-full px-3 text-[13px]">
          {order.fulfillmentStatus === "ON_HOLD" ? "Open order" : "Add tracking number"}
        </Link>
      )}
    </li>
  );
}

/** Every open order by stage, so the day can be planned from one screen. */
export function AdminWorkshopPage() {
  useDocumentTitle("Workshop | Jerlia Admin", { noindex: true });
  const { csrfToken } = useAdminAuth();
  const [orders, setOrders] = useState<WorkshopOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [moving, setMoving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setOrders(await fetchWorkshop());
    } catch (err) {
      setError(err instanceof Error ? err.message : "The workshop could not be loaded.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function move(order: WorkshopOrder) {
    if (!csrfToken || moving || !order.nextStatus) return;
    setMoving(order.orderNumber);
    setError(null);
    setNotice("");
    try {
      await moveWorkshopOrder(order, csrfToken);
      setNotice(
        `${order.orderNumber} is now ${fulfillmentStatusLabel(order.nextStatus).toLowerCase()}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "The order could not be moved.");
    }
    await load();
    setMoving(null);
  }

  const inStage = (status: FulfillmentStatus) =>
    (orders ?? []).filter((order) => order.fulfillmentStatus === status);
  const held = inStage("ON_HOLD");
  const late = (orders ?? []).filter((order) => order.isLate).length;

  return (
    <div>
      <h1 className="font-serif text-4xl text-midnight">Workshop</h1>
      <p className="mt-2 text-sm leading-6 text-stone">
        {orders
          ? `${orders.length} open ${orders.length === 1 ? "order" : "orders"}${late > 0 ? `, ${late} late` : ""}. The most urgent is first in each list.`
          : "Loading open orders…"}
      </p>
      <p role="status" className="mt-2 text-sm text-success empty:hidden">
        {notice}
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}{" "}
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={() => {
              setError(null);
              void load();
            }}
          >
            Load again
          </button>
        </p>
      ) : null}

      {orders ? (
        <div className="mt-6 grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-5">
          {STAGES.map((stage) => {
            const list = inStage(stage.status);
            return (
              <section key={stage.status} aria-labelledby={`stage-${stage.status}`}>
                <h2
                  id={`stage-${stage.status}`}
                  className="flex items-baseline justify-between border-b border-field pb-2 font-serif text-xl text-midnight"
                >
                  {stage.title}
                  <span className="font-sans text-sm tabular-nums text-stone">{list.length}</span>
                </h2>
                {list.length > 0 ? (
                  <ul className="mt-3 space-y-3">
                    {list.map((order) => (
                      <OrderCard
                        key={order.orderNumber}
                        order={order}
                        busy={moving !== null}
                        onMove={(value) => void move(value)}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-stone">Nothing here.</p>
                )}
              </section>
            );
          })}
        </div>
      ) : null}

      {held.length > 0 ? (
        <section aria-labelledby="stage-ON_HOLD" className="mt-10">
          <h2
            id="stage-ON_HOLD"
            className="border-b border-field pb-2 font-serif text-xl text-midnight"
          >
            On hold
          </h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {held.map((order) => (
              <OrderCard key={order.orderNumber} order={order} busy={false} onMove={() => {}} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

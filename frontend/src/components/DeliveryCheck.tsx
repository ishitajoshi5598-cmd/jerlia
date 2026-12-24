import { useMemo, useState } from "react";
import { arrivesBy, deliveryWindow, parseDateInput, toDateInput } from "../lib/deliveryEstimate";
import { formatShipsByDate } from "../lib/shipsBy";

type Props = {
  dispatchDays: number;
  /** The owner's own words, such as "7 to 10 business days". */
  deliveryText: string | null | undefined;
};

/** When the ring should arrive, and whether that is in time for a date. */
export function DeliveryCheck({ dispatchDays, deliveryText }: Props) {
  const [wanted, setWanted] = useState("");
  const estimate = useMemo(
    () => deliveryWindow(dispatchDays, deliveryText),
    [dispatchDays, deliveryText],
  );
  if (!estimate) return null;

  const from = formatShipsByDate(estimate.earliest);
  const to = formatShipsByDate(estimate.latest);
  const day = parseDateInput(wanted);
  const verdict = day ? arrivesBy(day, estimate) : null;
  const today = toDateInput(new Date());

  return (
    <div className="mt-4">
      <p className="text-[15px] leading-6 text-midnight">
        {from === to
          ? `Order today and it should arrive about ${to}.`
          : `Order today and it should arrive between ${from} and ${to}.`}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <label htmlFor="needed-by" className="label">
          Need it by a certain date?
        </label>
        <input
          id="needed-by"
          type="date"
          min={today}
          value={wanted}
          onChange={(event) => setWanted(event.target.value)}
          className="min-h-[44px] border border-field bg-white px-3 text-sm text-midnight"
        />
      </div>
      <p role="status" className="mt-2 text-[13px] leading-5 text-stone empty:hidden">
        {verdict === "yes" ? (
          <>
            <strong className="font-medium text-success">That should be in time.</strong> This is an
            estimate, and US customs can add a few days.
          </>
        ) : verdict === "close" ? (
          <>
            <strong className="font-medium text-midnight">That will be close.</strong> It may arrive
            in time, but we cannot promise it. Contact us before you order.
          </>
        ) : verdict === "no" ? (
          <>
            <strong className="font-medium text-danger">That is too soon for this ring.</strong> The
            earliest we expect is {from}. Contact us if the date cannot move.
          </>
        ) : null}
      </p>
    </div>
  );
}

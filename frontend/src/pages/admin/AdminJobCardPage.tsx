import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { StoneDrawing } from "../../components/graphics/StoneDrawing";
import { useAdminAuth } from "../../lib/adminAuth";
import { adminRequest, type AdminOrderDetail } from "../../lib/adminApi";
import { formatEnumLabel, formatShape } from "../../lib/catalog";
import { categoryRules, describeSize } from "../../lib/categories";
import { parseOrderOptions } from "../../lib/orderOptions";
import { circumferenceForSize, diameterForSize, isSizeToConfirm } from "../../lib/ringSize";
import { formatStoneSize, parseCarat, stoneSizeMm } from "../../lib/stoneGeometry";
import { useDocumentTitle } from "../../lib/useDocumentTitle";

/** CSS defines 96 px as one inch, so this is a true millimetre on paper. */
const PRINT_PX_PER_MM = 96 / 25.4;

type Item = AdminOrderDetail["items"][number];

function Row({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-[34mm_1fr] border-b border-line py-[1.6mm]">
      <dt className="text-stone">{label}</dt>
      <dd className="break-words font-medium text-midnight">{value}</dd>
    </div>
  );
}

function JobCard({ order, item, count }: { order: AdminOrderDetail; item: Item; count: string }) {
  const options = parseOrderOptions(item.selectedOptions);
  const chosen = (kind: string) => options.find((option) => option.kind === kind);
  const { shape, stone, metal, purity } = item.product;
  const carat = chosen("CARAT");
  const sizeType = item.sizeType ?? "RING";
  const category = categoryRules(item.categorySlug ?? "rings");
  const isRing = sizeType === "RING";
  const sizeText = item.sizeText ?? describeSize(sizeType, item.ringSize);
  const size = Number(item.ringSize);
  const inside = isRing && Number.isFinite(size) && size > 0 ? diameterForSize(size) : null;
  const stoneSize = stoneSizeMm(shape, parseCarat(carat?.value), stone);
  const known = ["METAL_COLOUR", "PURITY", "CARAT"];
  const checks = [
    "Metal and purity stamp",
    ...(isRing
      ? ["Ring size on the mandrel"]
      : sizeType === "CHAIN_LENGTH"
        ? ["Chain length matches the order"]
        : []),
    ...(stone !== "NONE" ? ["Stone set and tight"] : []),
    ...(item.engravingText ? ["Engraving matches this card"] : []),
    "Polished, no marks",
    "Photo taken for the customer",
  ];

  return (
    <article className="mx-auto w-full max-w-[186mm] break-after-page border border-line bg-white p-[8mm] text-[11pt] leading-snug last:break-after-auto print:border-0 print:p-0">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-midnight pb-[4mm]">
        <div>
          <h1 className="font-display text-[22pt] leading-none text-midnight">Job card</h1>
          <p className="mt-[2mm] font-sans text-[12pt] tabular-nums text-midnight">{order.orderNumber}</p>
        </div>
        <div className="text-right">
          <p className="text-stone">Dispatch by</p>
          <p className="font-display text-[16pt] text-midnight">
            {order.dispatchBy
              ? new Date(order.dispatchBy).toLocaleDateString("en-GB", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })
              : "Not set"}
          </p>
          {count ? <p className="text-stone">{count}</p> : null}
        </div>
      </header>

      <h2 className="mt-[5mm] font-display text-[16pt] leading-tight text-midnight">
        {item.productName}
      </h2>
      <dl className="mt-[3mm]">
        <Row label="Pieces" value={item.quantity > 1 ? `${item.quantity}, all the same` : "1"} />
        <Row label="Metal" value={chosen("METAL_COLOUR")?.label ?? formatEnumLabel(metal)} />
        <Row label="Purity" value={chosen("PURITY")?.label ?? purity} />
        {isRing ? (
          <Row
            label={item.sizeLabel ?? "Ring size"}
            value={
              inside
                ? `US ${item.ringSize}, ${inside.toFixed(1)} mm across, ${circumferenceForSize(size).toFixed(1)} mm around`
                : isSizeToConfirm(item.ringSize)
                  ? "Not chosen yet. Ask the customer first."
                  : `US ${item.ringSize}`
            }
          />
        ) : sizeText ? (
          <Row label={item.sizeLabel ?? "Size"} value={`${item.ringSize} in`} />
        ) : null}
        <Row
          label={isRing ? "Centre stone" : "Stone"}
          value={
            stone === "NONE"
              ? "None"
              : [
                  shape ? formatShape(shape) : null,
                  formatEnumLabel(stone).toLowerCase(),
                  carat?.label,
                ]
                  .filter(Boolean)
                  .join(", ")
          }
        />
        <Row
          label="Stone size"
          value={stoneSize ? `About ${formatStoneSize(stoneSize)}. Measure the real stone.` : null}
        />
        {options
          .filter((option) => !known.includes(option.kind))
          .map((option) => (
            <Row key={option.kind} label={option.groupLabel ?? "Option"} value={option.label} />
          ))}
        {category.allowsEngraving ? (
          <Row label="Engraving" value={item.engravingText ? null : "None"} />
        ) : null}
      </dl>
      {item.engravingText ? (
        <div className="mt-[3mm] border-2 border-midnight p-[4mm]">
          <p className="text-stone">Engrave exactly this, inside the band</p>
          <p className="mt-[1mm] whitespace-pre-wrap break-words font-display text-[18pt] text-midnight">
            {item.engravingText}
          </p>
        </div>
      ) : null}

      <div className="mt-[6mm] flex flex-wrap items-end gap-[12mm]">
        {inside ? (
          <figure>
            <div
              className="rounded-full border border-midnight"
              style={{ width: `${inside}mm`, height: `${inside}mm`, boxSizing: "border-box" }}
            />
            <figcaption className="mt-[2mm] text-[9pt] text-stone">Inside of the ring</figcaption>
          </figure>
        ) : null}
        {shape && stoneSize ? (
          <>
            <figure className="text-midnight">
              <StoneDrawing shape={shape} size={stoneSize} pxPerMm={PRINT_PX_PER_MM} simple />
              <figcaption className="mt-[2mm] text-[9pt] text-stone">Stone, real size</figcaption>
            </figure>
            <figure className="text-midnight">
              <StoneDrawing shape={shape} size={stoneSize} pxPerMm={PRINT_PX_PER_MM * 3} />
              <figcaption className="mt-[2mm] text-[9pt] text-stone">Three times larger</figcaption>
            </figure>
          </>
        ) : null}
        <figure>
          <div className="h-[3mm] w-[50mm] border-x border-b border-midnight" />
          <figcaption className="mt-[2mm] text-[9pt] text-stone">
            This line must measure 50 mm
          </figcaption>
        </figure>
      </div>

      <div className="mt-[7mm] grid grid-cols-2 gap-x-[8mm]">
        {checks.map((check) => (
          <p key={check} className="flex items-center gap-[3mm] py-[1.6mm] text-midnight">
            <span
              aria-hidden="true"
              className="h-[4.5mm] w-[4.5mm] shrink-0 border border-midnight"
            />
            {check}
          </p>
        ))}
      </div>
      <div className="mt-[9mm] grid grid-cols-3 gap-[6mm] text-[9pt] text-stone">
        {["Made by", "Checked by", "Date"].map((label) => (
          <p key={label} className="border-t border-midnight pt-[1.5mm]">
            {label}
          </p>
        ))}
      </div>
    </article>
  );
}

/** For the bench: what to make, never who it is for or what it cost. */
export function AdminJobCardPage() {
  const { orderNumber = "" } = useParams<{ orderNumber: string }>();
  const { status } = useAdminAuth();
  const location = useLocation();
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useDocumentTitle(`Job card ${orderNumber} | Aaveri Admin`, { noindex: true });

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    adminRequest<{ order: AdminOrderDetail }>(
      `/api/admin/orders/${encodeURIComponent(orderNumber)}`,
    )
      .then((res) => {
        if (!cancelled) setOrder(res.order);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(err instanceof Error ? err.message : "The order could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [orderNumber, status]);

  if (status === "unauthenticated") {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  return (
    <main className="min-h-screen bg-mist px-4 py-6 print:min-h-0 print:bg-white print:p-0">
      <div className="mx-auto mb-5 flex max-w-[186mm] flex-wrap items-center gap-x-5 gap-y-3 print:hidden">
        <button
          type="button"
          className="btn-primary"
          disabled={!order}
          onClick={() => window.print()}
        >
          Print
        </button>
        <Link
          to={`/admin/orders/${encodeURIComponent(orderNumber)}`}
          className="inline-flex min-h-[44px] items-center text-sm text-blue underline underline-offset-4"
        >
          Back to the order
        </Link>
        <p className="text-[13px] text-stone">Print on A4 at 100% so the drawings are real size.</p>
      </div>
      {error ? (
        <p role="alert" className="mx-auto max-w-[186mm] text-sm text-danger">
          {error}
        </p>
      ) : order ? (
        <div className="space-y-6 print:space-y-0">
          {order.items.map((item, index) => (
            <JobCard
              key={index}
              order={order}
              item={item}
              count={order.items.length > 1 ? `Item ${index + 1} of ${order.items.length}` : ""}
            />
          ))}
        </div>
      ) : (
        <p className="mx-auto max-w-[186mm] text-sm text-stone">Loading the job card…</p>
      )}
    </main>
  );
}

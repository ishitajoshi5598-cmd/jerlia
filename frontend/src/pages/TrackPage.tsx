import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Layout } from "../components/Layout";
import { LineOptions } from "../components/LineOptions";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { parseOrderOptions } from "../lib/orderOptions";
import { formatTrackingDate, isValidHttpsUrl, normalizeOrderNumber } from "../lib/fulfillment";
import { LineFigure } from "../components/graphics/LineFigure";
import { JerliaMark } from "../components/graphics/JerliaMark";
import { describeSize } from "../lib/categories";
import {
  TrackingApiError,
  fetchTrackingOrderByToken,
  lookupTrackingOrder,
  type TrackingOrder,
} from "../lib/trackingApi";

function formatPlacedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function TrackItemThumb({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className="flex h-20 w-20 shrink-0 items-center justify-center border border-line bg-mist text-blue"
        aria-hidden="true"
      >
        <JerliaMark className="h-8 w-8" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      width={80}
      height={80}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-20 w-20 shrink-0 border border-line bg-mist object-cover"
    />
  );
}

function LookupForm({
  orderNumber,
  email,
  busy,
  error,
  notice,
  onOrderNumberChange,
  onEmailChange,
  onSubmit,
}: {
  orderNumber: string;
  email: string;
  busy: boolean;
  error: string | null;
  notice: string | null;
  onOrderNumberChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-center">
      <div className="max-w-xl border border-line bg-white p-6 md:p-8 lg:col-span-7">
        {notice && (
          <p
            role="status"
            className="mb-5 border-l-2 border-blue bg-mist px-4 py-3 text-sm leading-6 text-midnight"
          >
            {notice}
          </p>
        )}
        <h2 className="font-display text-2xl text-midnight">Find your order</h2>
        <p className="mt-2 text-sm leading-6 text-stone">
          Enter the order number from your confirmation email and the email address used at
          checkout.
        </p>
        <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="track-order-number" className="block text-[13px] font-medium text-blue">
              Order number
            </label>
            <input
              id="track-order-number"
              type="text"
              value={orderNumber}
              onChange={(e) => onOrderNumberChange(e.target.value)}
              placeholder="JER-XXXXXXXXXX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              disabled={busy}
              className="input-base mt-1.5 font-sans tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="track-email" className="block text-[13px] font-medium text-blue">
              Email address
            </label>
            <input
              id="track-email"
              type="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              maxLength={254}
              disabled={busy}
              className="input-base mt-1.5"
            />
          </div>
          {error && (
            <p
              role="alert"
              className="border border-danger/30 bg-danger-soft px-4 py-3 text-sm leading-6 text-danger"
            >
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">
            {busy ? "Looking up…" : "Track order"}
          </button>
        </form>
      </div>
      <LineFigure
        name="loupe"
        label="Line drawing of a jeweller's loupe over a ruled sheet."
        className="hidden lg:col-span-5 lg:block"
      />
    </div>
  );
}

function TrackingResult({
  order,
  onTrackAnother,
}: {
  order: TrackingOrder;
  onTrackAnother: () => void;
}) {
  const lastTimelineIndex = order.timeline.length - 1;
  const currentStatusIndex = (() => {
    for (let i = order.timeline.length - 1; i >= 0; i -= 1) {
      if (order.timeline[i].status === order.currentStatus) return i;
    }
    return lastTimelineIndex;
  })();

  const trackingUrl =
    order.tracking?.trackingUrl && isValidHttpsUrl(order.tracking.trackingUrl)
      ? order.tracking.trackingUrl
      : null;

  return (
    <div className="mt-8 space-y-6">
      {/* Summary */}
      <section
        className="border border-line bg-paper p-6 md:p-8"
        aria-labelledby="track-summary-heading"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="track-summary-heading"
              className="break-all font-display text-3xl text-midnight md:text-4xl"
            >
              {order.orderNumber}
            </h2>
            <p className="mt-2 text-sm text-stone">
              Placed on <span className="text-midnight">{formatPlacedDate(order.placedAt)}</span>
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-[13px] font-medium text-blue">Current status</p>
            <p className="mt-2 inline-block border border-blue/50 bg-aqua/70 px-3 py-1.5 text-[13px] font-medium text-midnight">
              {order.currentStatusLabel}
            </p>
          </div>
        </div>

        {/* Items */}
        <div className="mt-8 border-t border-line pt-6">
          <p className="label">Pieces in this order</p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {order.items.map((item, index) => (
              <li
                key={`${item.productName}-${item.ringSize}-${index}`}
                className="flex items-start gap-4 py-4"
              >
                <TrackItemThumb src={item.imageUrl} alt={item.productName} />
                <div className="min-w-0 pt-0.5">
                  <p className="font-display text-lg leading-6 text-midnight">{item.productName}</p>
                  {item.sizeText ?? describeSize(item.sizeType, item.ringSize) ? (
                    <p className="mt-1 text-xs text-stone">
                      {item.sizeText ?? describeSize(item.sizeType, item.ringSize)}
                    </p>
                  ) : null}
                  <LineOptions
                    options={parseOrderOptions(item.selectedOptions)}
                    engravingText={item.engravingText}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Timeline */}
      <section
        className="border border-line bg-paper p-6 md:p-8"
        aria-labelledby="track-timeline-heading"
      >
        <h2 id="track-timeline-heading" className="font-display text-2xl text-midnight md:text-3xl">
          Your order
        </h2>
        {order.timeline.length === 0 ? (
          <p className="mt-4 text-sm leading-6 text-stone">
            Updates will appear here as your order moves through the atelier.
          </p>
        ) : (
          <ol className="mt-6">
            {order.timeline.map((entry, index) => {
              const isCurrent = index === currentStatusIndex;
              const isPast = index < currentStatusIndex;
              return (
                <li
                  key={`${entry.status}-${entry.date}-${index}`}
                  className="relative border-l border-midnight/30 pb-7 pl-6 last:pb-0"
                  aria-current={isCurrent ? "step" : undefined}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[7px] top-1 flex h-3.5 w-3.5 rotate-45 items-center justify-center border ${
                      isCurrent
                        ? "border-blue bg-aqua ring-2 ring-blue/40"
                        : isPast
                          ? "border-midnight bg-midnight"
                          : "border-line bg-mist"
                    }`}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p
                      className={`font-display text-lg leading-6 ${
                        isCurrent ? "text-midnight" : "text-midnight/85"
                      }`}
                    >
                      {entry.label}
                      {isCurrent && (
                        <span className="ml-2 inline-block border border-blue/50 bg-aqua/70 px-2 py-0.5 font-sans text-[13px] font-medium text-midnight align-middle">
                          Current
                        </span>
                      )}
                    </p>
                    <p className="text-[13px] text-stone">
                      <time dateTime={entry.date}>{formatPlacedDate(entry.date)}</time>
                    </p>
                  </div>
                  {entry.note && (
                    <p className="mt-2 max-w-xl whitespace-pre-wrap break-words border-l-2 border-blue/50 bg-mist px-3 py-2 text-sm leading-6 text-midnight">
                      {entry.note}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* The maker's own photos of this ring */}
      {order.photos.length > 0 && (
        <section
          className="on-dark bg-midnight p-6 text-paper md:p-8"
          aria-labelledby="track-photos-heading"
        >
          <h2 id="track-photos-heading" className="font-display text-2xl md:text-3xl">
            From the bench
          </h2>
          <p className="mt-2 max-w-xl text-[15px] leading-6 text-paper/80">
            Photos of your order as it is made, shown only on this private page.
          </p>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {order.photos.map((photo) => (
              <li key={photo.url}>
                <img
                  src={photo.url}
                  alt={photo.caption ?? "Your order at the bench"}
                  width={photo.width}
                  height={photo.height}
                  loading="lazy"
                  className="aspect-[4/5] w-full bg-blue object-cover"
                />
                {photo.caption && (
                  <p className="mt-3 break-words text-[15px] leading-6">{photo.caption}</p>
                )}
                <p className="mt-1 text-[13px] text-aqua">
                  <time dateTime={photo.date}>{formatPlacedDate(photo.date)}</time>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Tracking / shipment */}
      {order.tracking && (
        <section
          className="border border-line bg-paper p-6 md:p-8"
          aria-labelledby="track-shipment-heading"
        >
          <h2
            id="track-shipment-heading"
            className="font-display text-2xl text-midnight md:text-3xl"
          >
            Tracking details
          </h2>
          <dl className="mt-5 grid grid-cols-1 gap-5 text-sm sm:grid-cols-3">
            {order.tracking.carrier && (
              <div>
                <dt className="text-[13px] font-medium text-blue">Carrier</dt>
                <dd className="mt-1 text-midnight">{order.tracking.carrier}</dd>
              </div>
            )}
            {order.tracking.trackingNumber && (
              <div>
                <dt className="text-[13px] font-medium text-blue">Tracking number</dt>
                <dd className="mt-1 break-all font-sans tabular-nums text-midnight">
                  {order.tracking.trackingNumber}
                </dd>
              </div>
            )}
            {order.tracking.expectedDeliveryDate && (
              <div>
                <dt className="text-[13px] font-medium text-blue">Expected delivery</dt>
                <dd className="mt-1 text-midnight">
                  {formatTrackingDate(order.tracking.expectedDeliveryDate)}
                </dd>
              </div>
            )}
          </dl>
          {trackingUrl && (
            <a
              href={trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary mt-6"
            >
              Track shipment
            </a>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={onTrackAnother}
          className="inline-flex min-h-[48px] items-center justify-center border border-blue px-6 text-sm font-medium text-blue transition-colors hover:bg-mist"
        >
          Track another order
        </button>
        <p className="text-xs leading-5 text-stone">
          For privacy, this page only shows order progress and never your address, phone or payment
          details.
        </p>
      </div>
    </div>
  );
}

export function TrackPage() {
  const { token } = useParams<{ token?: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<TrackingOrder | null>(null);
  const [tokenLoading, setTokenLoading] = useState<boolean>(Boolean(token));
  const [tokenNotice, setTokenNotice] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<{ message: string; retryable: boolean } | null>(
    null,
  );
  const [reloadKey, setReloadKey] = useState(0);

  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);

  useDocumentTitle(
    order ? `Order ${order.orderNumber} tracking | Jerlia` : "Track your order | Jerlia",
    { noindex: true },
  );

  useEffect(() => {
    if (!token) {
      setTokenLoading(false);
      setTokenNotice(null);
      setTokenError(null);
      return;
    }
    let cancelled = false;
    setTokenLoading(true);
    setTokenNotice(null);
    setTokenError(null);
    setLookupError(null);
    setOrder(null);
    fetchTrackingOrderByToken(token)
      .then((result) => {
        if (!cancelled) setOrder(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof TrackingApiError && err.status === 401) {
          setTokenNotice(err.message);
        } else if (err instanceof TrackingApiError && err.status === 404) {
          setTokenNotice(
            "We couldn't find an order for this tracking link. Enter your order number and email to continue.",
          );
        } else {
          setTokenError({
            message:
              err instanceof Error
                ? err.message
                : "We couldn't load tracking information right now. Please try again.",
            retryable: true,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setTokenLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    if (lookupBusy) return;
    setLookupError(null);
    const trimmedNumber = normalizeOrderNumber(orderNumber);
    const trimmedEmail = email.trim();
    if (!trimmedNumber || !trimmedEmail) {
      setLookupError("Enter both your order number and email address.");
      return;
    }
    setLookupBusy(true);
    try {
      const result = await lookupTrackingOrder({
        orderNumber: trimmedNumber,
        email: trimmedEmail,
      });
      setOrder(result);
      setTokenNotice(null);
      setTokenError(null);
      setEmail("");
    } catch (err) {
      setLookupError(
        err instanceof Error
          ? err.message
          : "We couldn't load tracking information right now. Please try again.",
      );
    } finally {
      setLookupBusy(false);
    }
  }

  function handleTrackAnother() {
    setOrder(null);
    setLookupError(null);
    setTokenNotice(null);
    setTokenError(null);
    setOrderNumber("");
    setEmail("");
    if (token) navigate("/track", { replace: true });
  }

  return (
    <Layout>
      <main className="container-page py-12 md:py-20">
        <div className="max-w-3xl">
          <h1 className="font-display text-4xl leading-[1.04] text-midnight sm:text-5xl md:text-6xl">
            Track your order
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-stone">
            See where your order is, from the workshop to delivery.
          </p>
        </div>

        {tokenLoading ? (
          <p className="mt-8 text-sm text-stone" role="status">
            Loading your order…
          </p>
        ) : order ? (
          <TrackingResult order={order} onTrackAnother={handleTrackAnother} />
        ) : (
          <>
            {tokenError && (
              <div className="mt-8 max-w-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
                <p role="alert">{tokenError.message}</p>
                {tokenError.retryable && (
                  <button
                    type="button"
                    onClick={() => setReloadKey((k) => k + 1)}
                    className="mt-2 font-semibold underline underline-offset-4"
                  >
                    Try again
                  </button>
                )}
              </div>
            )}
            <LookupForm
              orderNumber={orderNumber}
              email={email}
              busy={lookupBusy}
              error={lookupError}
              notice={tokenNotice}
              onOrderNumberChange={setOrderNumber}
              onEmailChange={setEmail}
              onSubmit={(e) => void handleLookup(e)}
            />
          </>
        )}
      </main>
    </Layout>
  );
}

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Layout } from "../components/Layout";
import { BuildSteps } from "../components/BuildSteps";
import { EmptyState } from "../components/EmptyState";
import { EngravingPreview } from "../components/EngravingPreview";
import { ErrorState } from "../components/ErrorState";
import { LinkButton } from "../components/LinkButton";
import { ResponsiveImage } from "../components/ResponsiveImage";
import { SizePicker } from "../components/RingOptionPickers";
import { StoneDrawing } from "../components/graphics/StoneDrawing";
import { addToCart, lineKey, readCart, type SelectedOption } from "../lib/cart";
import { labelForMetal, labelForShape } from "../lib/catalog";
import { fetchStoreSettings, type StoreSettings } from "../lib/checkoutApi";
import { ENGRAVING_MAX_LENGTH, validateEngravingInput } from "../lib/engraving";
import { flyToBag } from "../lib/flyToBag";
import { formatPriceCents } from "../lib/format";
import { buildRingDetailHref } from "../lib/productFilterRules";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { clearBuild, settingPriceCents, stoneFits } from "../lib/ringBuild";
import { readSavedSize } from "../lib/ringSize";
import { parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import { stoneGradeText, stoneName } from "../lib/stones";
import { useBuildParts } from "../lib/useBuildParts";
import { useDocumentTitle } from "../lib/useDocumentTitle";

function Part({
  title,
  detail,
  cents,
  to,
}: {
  title: string;
  detail: string;
  cents: number;
  to: string;
}) {
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-[15px] font-medium leading-6 text-midnight">{title}</p>
        <p className="text-[13px] leading-5 text-stone">{detail}</p>
        <Link
          to={to}
          className="inline-flex min-h-[44px] items-center text-sm font-medium text-blue underline decoration-blue/50 underline-offset-4 hover:text-midnight"
        >
          Change
        </Link>
      </div>
      <p className="shrink-0 text-[15px] font-medium tabular-nums text-midnight">
        {formatPriceCents(cents)}
      </p>
    </li>
  );
}

export function BuildRingPage() {
  useDocumentTitle("Your finished ring | Jerlia", { noindex: true });
  const navigate = useNavigate();
  const parts = useBuildParts();
  const { product, setting, stone, stoneCents } = parts;
  const [sizeId, setSizeId] = useState<number | null>(null);
  const [engraving, setEngraving] = useState("");
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetchStoreSettings()
      .then(setStore)
      .catch(() => undefined);
  }, []);

  // Start on the size this visitor saved in the size guide, if we have it.
  useEffect(() => {
    const saved = readSavedSize();
    const match = product?.variants.find(
      (variant) => saved && Number(variant.ringSize) === Number(saved) && variant.stock > 0,
    );
    setSizeId(match?.id ?? null);
  }, [product]);

  if (parts.error || parts.loading) {
    return (
      <Layout>
        <main className="container-page pb-16 pt-4">
          {parts.error ? (
            <ErrorState message={parts.error} onRetry={parts.retry} />
          ) : (
            <p className="py-16 text-center text-sm text-stone">Loading your ring…</p>
          )}
        </main>
      </Layout>
    );
  }

  if (!product || !setting || !stone || stoneCents === null || !stoneFits(product, stone)) {
    const wrongStone = product && stone;
    return (
      <Layout>
        <main className="container-page pb-16 pt-4">
          <BuildSteps current={2} parts={parts} />
          <div className="mt-8">
            <EmptyState
              title={
                wrongStone
                  ? "This stone does not fit this setting"
                  : "Your ring is not finished yet"
              }
              message={
                wrongStone
                  ? "Choose another stone and we will show you only the ones that fit."
                  : product
                    ? "Choose a stone and you will see the finished ring here."
                    : "Choose a setting and a stone and you will see them together here."
              }
              action={
                <LinkButton to={product ? "/build/stone" : "/rings?setting=true"}>
                  {product ? "Choose a stone" : "Choose a setting"}
                </LinkButton>
              }
            />
          </div>
        </main>
      </Layout>
    );
  }

  const sizes = [...product.variants].sort((a, b) => Number(a.ringSize) - Number(b.ringSize));
  const size = sizes.find((variant) => variant.id === sizeId) ?? null;
  // Without a size, the best-stocked size holds a piece until it is confirmed.
  const held = size ?? [...sizes].sort((a, b) => b.stock - a.stock)[0];
  const soldOut = !held || held.stock <= 0;
  const text = validateEngravingInput(engraving);
  const settingCents = settingPriceCents(product, setting);
  const sizeCents = size?.priceAdjustment ?? 0;
  const engravingCents = text.normalized ? (store?.engravingPriceCents ?? 0) : 0;
  const total = settingCents + stoneCents + sizeCents + engravingCents;

  const metalText = [
    setting.purity ?? product.purity,
    labelForMetal(setting.metal ?? product.metal).toLowerCase(),
  ]
    .filter(Boolean)
    .join(" ");
  const real = product.images.filter((image) => !isPlaceholderRingImage(image.url));
  const tagged = real.filter((image) => image.metal === setting.metal);
  const photo = (tagged[0] ?? real[0])?.url ?? product.onHandImageUrl;
  const measured = stoneSizeMm(stone.shape, parseCarat(stone.carat));
  const otherStone = product.shape !== null && product.shape !== stone.shape;

  function addRing(): boolean {
    if (!product || !setting || !stone || soldOut || text.invalid) return false;
    const chosen: Record<string, string | null> = {
      METAL_COLOUR: setting.metal,
      PURITY: setting.purity,
    };
    const selectedOptions: SelectedOption[] = product.optionGroups.flatMap((group) => {
      const value = chosen[group.kind];
      return value ? [{ kind: group.kind, value }] : [];
    });
    const item = {
      variantId: held.id,
      sizeToConfirm: !size,
      quantity: 1,
      selectedOptions,
      stone,
      engravingText: text.normalized,
    };
    const count = () => readCart().find((line) => lineKey(line) === lineKey(item))?.quantity ?? 0;
    const before = count();
    addToCart(item, held.stock);
    if (count() === before) {
      setMessage({ ok: false, text: "You already have all we can make of this ring in your bag." });
      return false;
    }
    setMessage({
      ok: true,
      text: size
        ? `Your ring is in your bag, in size ${size.ringSize}.`
        : "Your ring is in your bag. We will contact you to confirm the size.",
    });
    return true;
  }

  return (
    <Layout>
      <main className="container-page pb-16 pt-4">
        <BuildSteps current={2} parts={parts} />
        <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
          <div className="self-start lg:sticky lg:top-24">
            <div className="grid grid-cols-2 gap-2">
              <div className="aspect-square bg-mist">
                {photo ? (
                  <ResponsiveImage
                    src={photo}
                    alt={product.name}
                    width={900}
                    height={900}
                    sizes="(min-width: 1024px) 30vw, 50vw"
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="flex aspect-square flex-col items-center justify-center overflow-hidden bg-mist text-blue [--mm:9] sm:[--mm:18]">
                {measured ? (
                  <StoneDrawing shape={stone.shape} size={measured} pxPerMm="var(--mm)" />
                ) : null}
              </div>
            </div>
            <p className="mt-3 text-[13px] leading-5 text-stone">
              {otherStone
                ? `The photo shows this setting with ${/^[aeio]/i.test(labelForShape(product.shape)) ? "an" : "a"} ${labelForShape(product.shape).toLowerCase()} stone. Yours will be made with the stone drawn beside it.`
                : "The photo shows this setting. The stone in yours may be larger or smaller; it is drawn beside it."}
            </p>
          </div>

          <div className="min-w-0">
            <h1 className="font-display text-[28px] leading-[1.15] text-midnight sm:text-[32px]">
              Your finished ring
            </h1>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              <Part
                title={product.name}
                detail={`Setting${metalText ? `, ${metalText}` : ""}`}
                cents={settingCents}
                to={buildRingDetailHref(product.slug, { metal: setting.metal })}
              />
              <Part
                title={stoneName(stone).replace(/^./, (letter) => letter.toUpperCase())}
                detail={stoneGradeText(stone) || "Centre stone"}
                cents={stoneCents}
                to="/build/stone"
              />
            </ul>

            <div className="mt-5">
              <SizePicker
                variants={sizes}
                selectedId={sizeId}
                onSelect={(id) => {
                  setSizeId(id);
                  setMessage(null);
                }}
                guide={
                  <Link
                    to="/ring-size-guide"
                    className="inline-flex min-h-[44px] items-center text-sm font-medium text-blue underline decoration-blue/50 underline-offset-4 hover:text-midnight"
                  >
                    Find your size
                  </Link>
                }
              />
            </div>

            <div className="mt-5">
              <label htmlFor="ring-engraving" className="label">
                Engraving (optional)
                {store?.engravingPriceCents
                  ? ` +${formatPriceCents(store.engravingPriceCents)}`
                  : ""}
              </label>
              <input
                id="ring-engraving"
                type="text"
                value={engraving}
                maxLength={ENGRAVING_MAX_LENGTH}
                placeholder="A & J 2026"
                autoComplete="off"
                aria-invalid={text.invalid}
                aria-describedby="ring-engraving-help"
                onChange={(event) => {
                  setEngraving(event.target.value);
                  setMessage(null);
                }}
                className="input-base mt-2"
              />
              <p
                id="ring-engraving-help"
                className={`mt-2 text-[13px] leading-5 ${text.invalid ? "text-danger" : "text-stone"}`}
              >
                {text.invalid
                  ? "Use letters, numbers, spaces and basic punctuation only."
                  : `Up to ${ENGRAVING_MAX_LENGTH} characters.`}
              </p>
              {text.normalized && !text.invalid ? (
                <EngravingPreview text={text.trimmed} metal={setting.metal ?? product.metal} />
              ) : null}
            </div>

            <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-[15px] text-midnight">
              {sizeCents !== 0 ? (
                <div className="flex justify-between gap-4">
                  <dt>Size {size?.ringSize}</dt>
                  <dd className="tabular-nums">{formatPriceCents(sizeCents)}</dd>
                </div>
              ) : null}
              {engravingCents > 0 ? (
                <div className="flex justify-between gap-4">
                  <dt>Engraving</dt>
                  <dd className="tabular-nums">{formatPriceCents(engravingCents)}</dd>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-4">
                <dt className="font-medium">Total</dt>
                <dd className="font-display text-3xl tabular-nums" aria-live="polite">
                  {formatPriceCents(total)}
                </dd>
              </div>
            </dl>
            <p className="mt-1 text-[13px] leading-5 text-stone">
              Shipping and import duty are shown at checkout.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={soldOut || text.invalid}
                onClick={(event) => {
                  if (addRing()) flyToBag(event.currentTarget, photo ?? undefined);
                }}
                className="btn-primary w-full"
              >
                {soldOut ? "Out of stock" : "Add to bag"}
              </button>
              <button
                type="button"
                disabled={soldOut || text.invalid}
                onClick={() => {
                  if (addRing()) navigate("/checkout");
                }}
                className="btn-secondary w-full"
              >
                Buy now
              </button>
            </div>
            {message ? (
              <div
                role="status"
                className="mt-4 border border-l-2 border-line border-l-blue bg-mist px-4 py-2 text-sm text-midnight"
              >
                <p className="py-1.5">{message.text}</p>
                {message.ok ? (
                  <p className="flex flex-wrap gap-x-6">
                    <Link to="/cart" className="text-link inline-flex min-h-[44px] items-center">
                      View bag
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        clearBuild();
                        navigate("/rings?setting=true");
                      }}
                      className="text-link inline-flex min-h-[44px] items-center"
                    >
                      Build another ring
                    </button>
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </Layout>
  );
}

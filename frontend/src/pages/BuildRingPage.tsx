import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { Layout } from "../components/Layout";
import { BuildSteps } from "../components/BuildSteps";
import { BuildWaiting } from "../components/BuildStates";
import { Crumbs } from "../components/Crumbs";
import { DropHintDialog } from "../components/DropHintDialog";
import { EmptyState } from "../components/EmptyState";
import { EngravingBox } from "../components/EngravingBox";
import { LinkButton } from "../components/LinkButton";
import { ResponsiveImage } from "../components/ResponsiveImage";
import { RingSizeGuideModal } from "../components/RingSizeGuideModal";
import { ShapeIcon } from "../components/ShapeIcon";
import { StonePhoto } from "../components/StonePhoto";
import { StyleIcon } from "../components/StyleIcon";
import { HandPhoto } from "../components/graphics/HandPhoto";
import { addToCart, lineKey, readCart, type SelectedOption } from "../lib/cart";
import { labelForMetal, labelForShape } from "../lib/catalog";
import { productPath } from "../lib/categories";
import { fetchStoreSettings, type StoreSettings } from "../lib/checkoutApi";
import { validateEngravingInput } from "../lib/engraving";
import { flyToBag } from "../lib/flyToBag";
import { formatPriceCents } from "../lib/format";
import { buildRingDetailHref } from "../lib/productFilterRules";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { clearBuild, settingPriceCents, stoneFits, updateBuild } from "../lib/ringBuild";
import { diameterForSize, readSavedSize } from "../lib/ringSize";
import { parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import { ringPicture } from "../lib/stonePictures";
import { stoneGradeText, stoneHref, stoneName, stoneTypeLabel } from "../lib/stones";
import { useBuildParts } from "../lib/useBuildParts";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const TILE = "relative overflow-hidden rounded-lg bg-mist";
const NOTE =
  "absolute bottom-2 left-2 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-midnight sm:text-[13px]";

/** Captions that need more room than a phone gives three pictures in a row. */
const SMALL = "hidden sm:block";

/** One half of the ring: what it is, its price, and the way back to it. */
function Part({
  icon,
  title,
  detail,
  cents,
  change,
  view,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  cents: number;
  change: string;
  view: string;
}) {
  const link =
    "inline-flex min-h-[44px] items-center text-sm text-stone underline underline-offset-4 hover:text-blue";
  return (
    <li className="flex items-center gap-4 rounded-lg bg-mist px-4 pb-1 pt-3">
      <span className="shrink-0 text-midnight">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium leading-5 text-midnight">{title}</p>
        <p className="text-[13px] leading-5 text-stone">{detail}</p>
        <p className="flex items-center gap-3">
          <Link to={change} className={link} aria-label={`Change ${title}`}>
            Change
          </Link>
          <span aria-hidden="true" className="h-3.5 w-px bg-field" />
          <Link to={view} className={link} aria-label={`View details of ${title}`}>
            View details
          </Link>
        </p>
      </div>
      <p className="shrink-0 text-base font-semibold tabular-nums text-midnight tabular-nums">
        {formatPriceCents(cents)}
      </p>
    </li>
  );
}

export function BuildRingPage() {
  useDocumentTitle("Your finished ring | Aaveri", { noindex: true });
  const navigate = useNavigate();
  const parts = useBuildParts();
  const { product, setting, stone, stoneCents } = parts;
  const [sizeId, setSizeId] = useState<number | null>(null);
  const engraving = parts.engraving;
  const [guideOpen, setGuideOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const guideButton = useRef<HTMLButtonElement | null>(null);
  const hintButton = useRef<HTMLButtonElement | null>(null);
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetchStoreSettings()
      .then(setStore)
      .catch(() => undefined);
  }, []);

  // Start on the size this visitor saved in the size guide, if we have it.
  useEffect(() => {
    let chosen: string | null = null;
    try {
      chosen = sessionStorage.getItem("aaveri-build-size");
    } catch {
      chosen = null;
    }
    const saved = chosen ?? readSavedSize();
    const match = product?.variants.find(
      (variant) => saved && Number(variant.ringSize) === Number(saved) && variant.stock > 0,
    );
    setSizeId(match?.id ?? null);
  }, [product]);

  if (parts.error || parts.loading) {
    return (
      <Layout hideBackLink>
        <main className="container-page pb-16 pt-2">
          <BuildWaiting parts={parts} />
        </main>
      </Layout>
    );
  }

  if (!product || !setting || !stone || stoneCents === null || !stoneFits(product, stone)) {
    const wrongStone = product && stone;
    return (
      <Layout hideBackLink>
        <main className="container-page pb-16 pt-2">
          <Crumbs trail={[{ label: "Settings", to: "/rings?setting=true" }]} here="Your ring" />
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
                  : parts.withdrawnSetting
                    ? "The setting you saved is no longer in the collection. Choose another setting and a stone to see your ring here."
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
  const metal = setting.metal ?? product.metal;
  const weight = parseCarat(stone.carat) ?? 2;
  const ring = ringPicture(stone.shape, metal, weight);
  const shapeName = labelForShape(stone.shape).toLowerCase();
  const article = /^[aeio]/.test(shapeName) ? "an" : "a";
  const title = `${product.name.replace(/ (lab.grown )?(diamond )?(engagement )?ring$/i, "")} set with ${article} ${shapeName} ${stoneTypeLabel(stone.type).toLowerCase()}`;
  const stoneList = `/build/stone?type=${stone.type}&shape=${stone.shape}`;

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
    <Layout hideBackLink>
      <main className="container-page pb-16 pt-2">
        <Crumbs trail={[{ label: "Stones", to: stoneList }]} here="Your ring" />
        <BuildSteps current={2} parts={parts} />
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
          <div className="grid grid-cols-3 gap-2 self-start sm:grid-cols-2 sm:gap-3 lg:sticky lg:top-24">
            <figure className={`${TILE} col-span-3 aspect-square sm:col-span-1`}>
              <img
                src={ring.url}
                alt={`${article === "an" ? "An" : "A"} ${shapeName} stone on a ${labelForMetal(metal).toLowerCase()} band`}
                width={640}
                height={640}
                className="h-full w-full object-cover"
              />
              <figcaption className={NOTE}>Shown with {ring.carat} ct</figcaption>
            </figure>
            <div className={`${TILE}`}>
              <StonePhoto
                shape={stone.shape}
                carat={stone.carat}
                colour={stone.colour}
                alt={stoneName(stone)}
              />
              <span className={`${NOTE} ${SMALL}`}>Your {weight} ct stone</span>
            </div>
            <figure className={`${TILE} aspect-square`}>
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
              <figcaption className={`${NOTE} ${SMALL}`}>Your setting</figcaption>
            </figure>
            {measured ? (
              <figure className={`${TILE} aspect-square`}>
                <HandPhoto
                  shape={stone.shape}
                  stone={measured}
                  inside={diameterForSize(Number(size?.ringSize ?? 7))}
                  metal={metal}
                  label={`A ${stoneName(stone)} on a ring finger, to scale.`}
                />
                <figcaption className={`${NOTE} ${SMALL}`}>
                  On a size {size ? Number(size.ringSize) : 7} finger
                </figcaption>
              </figure>
            ) : null}
            <p className="col-span-full text-[13px] leading-5 text-stone">
              The ring and loose stone pictures are computer-made, on a plain band. Your setting is
              the one in the photo, made to hold your stone.
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex items-start justify-between gap-4">
              <h1 className="min-w-0 font-display text-[28px] leading-[1.15] text-midnight sm:text-[32px]">
                {title}
              </h1>
              <button
                ref={hintButton}
                type="button"
                onClick={() => setHintOpen(true)}
                className="flex min-h-[44px] shrink-0 flex-col items-center gap-1 text-xs font-medium text-midnight hover:text-blue"
              >
                <svg
                  width="30"
                  height="30"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 9.5 12 3l9 6.5V20H3V9.5Zm0 0 9 6 9-6M9.5 9l2.5 3 2.5-3-1-1.5h-3L9.5 9Z" />
                </svg>
                Drop a hint
              </button>
            </div>

            <ul className="mt-5 space-y-2">
              <Part
                icon={<StyleIcon style={product.style} className="h-11 w-11" />}
                title={product.name}
                detail={metalText.replace(/^./, (letter) => letter.toUpperCase())}
                cents={settingCents}
                change={`/rings?setting=true&shape=${stone.shape}`}
                view={buildRingDetailHref(product.slug, { metal: setting.metal })}
              />
              <Part
                icon={<ShapeIcon shape={stone.shape} className="h-11 w-11" />}
                title={stoneName(stone).replace(/^./, (letter) => letter.toUpperCase())}
                detail={stoneGradeText(stone) || "Centre stone"}
                cents={stoneCents}
                change={stoneList}
                view={stoneHref(stone)}
              />
            </ul>

            <div className="mt-2">
              <EngravingBox
                value={engraving}
                onChange={(value) => {
                  updateBuild({ engraving: value });
                  setMessage(null);
                }}
                priceCents={store?.engravingPriceCents ?? 0}
                metal={metal}
              />
            </div>

            <div className="mt-5 flex items-end gap-4">
              <div className="min-w-0 flex-1">
                <label htmlFor="build-size" className="label">
                  Ring size (US)
                </label>
                <select
                  id="build-size"
                  value={sizeId ?? ""}
                  onChange={(event) => {
                    setSizeId(event.target.value ? Number(event.target.value) : null);
                    setMessage(null);
                  }}
                  className="input-base mt-1.5 w-full !bg-white"
                >
                  <option value="">I will confirm it later</option>
                  {sizes.map((variant) => (
                    <option key={variant.id} value={variant.id} disabled={variant.stock <= 0}>
                      {Number(variant.ringSize)}
                      {variant.stock <= 0 ? " (out of stock)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <button
                ref={guideButton}
                type="button"
                onClick={() => setGuideOpen(true)}
                className="min-h-[48px] shrink-0 text-sm font-medium text-blue underline decoration-blue/50 underline-offset-4 hover:text-midnight"
              >
                Find my ring size
              </button>
            </div>

            <dl className="mt-6 border-t border-line pt-5 text-[15px] text-midnight">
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
              <div className="mt-1 text-center">
                <dt className="font-medium">Total price</dt>
                <dd className="mt-1 font-display text-4xl tabular-nums" aria-live="polite">
                  {formatPriceCents(total)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              disabled={soldOut || text.invalid}
              onClick={(event) => {
                if (addRing()) flyToBag(event.currentTarget, ring.url);
              }}
              className="btn-primary mt-4 min-h-[56px] w-full !rounded-full text-base"
            >
              {soldOut ? "Out of stock" : "Add to bag"}
            </button>
            <button
              type="button"
              disabled={soldOut || text.invalid}
              onClick={() => {
                if (addRing()) navigate("/checkout");
              }}
              className="btn-secondary mt-2 min-h-[52px] w-full !rounded-full"
            >
              Buy now
            </button>
            {message ? (
              <div
                role="status"
                className="mt-4 rounded-lg bg-mist px-4 py-2 text-sm text-midnight"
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
            <p className="mt-4 text-center text-[13px] leading-5 text-stone">
              Shipping and import duty are shown at checkout.
            </p>
          </div>
        </div>
      </main>
      <RingSizeGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        returnFocusRef={guideButton}
      />
      <DropHintDialog
        open={hintOpen}
        onClose={() => setHintOpen(false)}
        productName={title}
        url={`${window.location.origin}${productPath(product)}`}
        returnFocusRef={hintButton}
      />
    </Layout>
  );
}

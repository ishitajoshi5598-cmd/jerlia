import { useNavigate, useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { BuildSteps } from "../components/BuildSteps";
import { BuildWaiting } from "../components/BuildStates";
import { Crumbs } from "../components/Crumbs";
import { EmptyState } from "../components/EmptyState";
import { LinkButton } from "../components/LinkButton";
import { StoneMeasures } from "../components/StoneMeasures";
import { StonePhoto } from "../components/StonePhoto";
import { HandPhoto } from "../components/graphics/HandPhoto";
import { labelForShape } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import { stoneFits, updateBuild } from "../lib/ringBuild";
import { diameterForSize } from "../lib/ringSize";
import { parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import { ringPicture } from "../lib/stonePictures";
import {
  STONE_CLARITIES,
  STONE_COLOURS,
  STONE_TYPES,
  priceOfStone,
  readStone,
  stoneTitle,
} from "../lib/stones";
import { useBuildParts } from "../lib/useBuildParts";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const TILE = "overflow-hidden rounded-lg bg-mist";

/** One stone on its own: how big it is, what its grades mean, and its price. */
export function StoneViewPage() {
  useDocumentTitle("Your stone | Jerlia", { noindex: true });
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const parts = useBuildParts();
  const { product, setting, prices } = parts;
  const stone = readStone({
    type: params.get("type"),
    shape: params.get("shape"),
    carat: params.get("carat"),
    colour: params.get("colour"),
    clarity: params.get("clarity"),
  });
  const cents = stone && prices ? priceOfStone(prices, stone) : null;
  const size = stone ? stoneSizeMm(stone.shape, parseCarat(stone.carat)) : null;

  if (parts.error || parts.loading || !stone || cents === null || !size) {
    return (
      <Layout hideBackLink>
        <main className="container-page pb-16 pt-2">
          <Crumbs trail={[{ label: "Stones", to: "/build/stone" }]} here="Your stone" />
          <BuildSteps current={1} parts={parts} />
          {parts.error || parts.loading ? (
            <BuildWaiting parts={parts} />
          ) : (
            <div className="mt-8">
              <EmptyState
                title="This stone is no longer on our list"
                message="Choose another one and carry on with your ring."
                action={<LinkButton to="/build/stone">See the stones</LinkButton>}
              />
            </div>
          )}
        </main>
      </Layout>
    );
  }

  const fits = !product || stoneFits(product, stone);
  const kind = STONE_TYPES.find((type) => type.value === stone.type);
  const weight = parseCarat(stone.carat) ?? 1;
  const metal = setting?.metal ?? "YELLOW_GOLD";
  const ring = ringPicture(stone.shape, metal, weight);
  const list = `/build/stone?type=${stone.type}&shape=${stone.shape}`;
  const specs = [
    { label: "Stone", value: kind?.label },
    { label: "Shape", value: labelForShape(stone.shape) },
    { label: stone.type === "MOISSANITE" ? "Size, as a diamond" : "Carat", value: `${weight} ct` },
    ...(stone.colour
      ? [
          {
            label: "Colour",
            value: stone.colour,
            note: STONE_COLOURS.find((grade) => grade.value === stone.colour)?.note,
          },
          {
            label: "Clarity",
            value: stone.clarity,
            note: STONE_CLARITIES.find((grade) => grade.value === stone.clarity)?.note,
          },
        ]
      : []),
    {
      label: "Length and width",
      value: `about ${size.length.toFixed(1)} by ${size.width.toFixed(1)} mm`,
    },
  ];

  function addStone() {
    if (!stone) return;
    updateBuild({ stone, ...(setting ? { setting: { ...setting, shape: stone.shape } } : {}) });
    navigate(setting ? "/build/ring" : `/rings?setting=true&shape=${stone.shape}`);
  }

  return (
    <Layout hideBackLink>
      <main className="container-page pb-28 pt-2 lg:pb-16">
        <Crumbs trail={[{ label: "Stones", to: list }]} here={stoneTitle(stone)} />
        <BuildSteps current={1} parts={parts} />
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
          <div className="grid grid-cols-2 gap-2 self-start sm:gap-3">
            <div className={`${TILE} col-span-2 sm:col-span-1`}>
              <StonePhoto
                shape={stone.shape}
                carat={stone.carat}
                colour={stone.colour}
                alt={`${stoneTitle(stone)}, seen from above`}
              />
            </div>
            <div className={`${TILE} border border-line`}>
              <StoneMeasures shape={stone.shape} size={size} />
            </div>
            <figure className={`${TILE} relative aspect-square`}>
              <HandPhoto
                shape={stone.shape}
                stone={size}
                inside={diameterForSize(7)}
                metal={metal}
                label={`This stone on a US size 7 finger, to scale.`}
              />
              <figcaption className="absolute bottom-2 left-2 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-midnight sm:text-[13px]">
                {weight} ct on a size 7 finger
              </figcaption>
            </figure>
            <figure className={`${TILE} relative hidden aspect-square sm:block`}>
              <img
                src={ring.url}
                alt={`A ${labelForShape(stone.shape).toLowerCase()} stone on a plain band`}
                width={640}
                height={640}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <figcaption className="absolute bottom-2 left-2 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-midnight sm:text-[13px]">
                Set on a plain band, shown with {ring.carat} ct
              </figcaption>
            </figure>
          </div>

          <div className="min-w-0 self-start lg:sticky lg:top-24">
            <h1 className="font-display text-[28px] leading-[1.15] text-midnight sm:text-[34px]">
              {stoneTitle(stone)}
            </h1>
            <p className="mt-2 font-display text-2xl text-midnight sm:text-3xl">
              {formatPriceCents(cents)}
            </p>
            <p className="mt-2 text-[15px] leading-6 text-stone">{kind?.note}.</p>
            <dl className="mt-5 overflow-hidden rounded-lg border border-line bg-white">
              {specs.map((spec) => (
                <div
                  key={spec.label}
                  className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 border-t border-line px-4 py-3 first:border-t-0"
                >
                  <dt className="text-sm leading-6 text-stone">{spec.label}</dt>
                  <dd className="text-[15px] font-medium leading-6 text-midnight">
                    {spec.value}
                    {"note" in spec && spec.note ? (
                      <span className="block text-[13px] font-normal leading-5 text-stone">
                        {spec.note}
                      </span>
                    ) : null}
                  </dd>
                </div>
              ))}
            </dl>
            {fits ? null : (
              <p className="mt-4 text-sm leading-6 text-danger" role="status">
                This stone does not fit the setting you chose.{" "}
                <button
                  type="button"
                  className="text-link min-h-[44px]"
                  onClick={() => updateBuild({ setting: null })}
                >
                  Choose another setting
                </button>
              </p>
            )}
            <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-paper px-4 py-3 shadow-float lg:static lg:mt-6 lg:border-0 lg:p-0 lg:shadow-none">
              <p className="shrink-0 font-display text-xl text-midnight lg:hidden">
                {formatPriceCents(cents)}
              </p>
              <button
                type="button"
                onClick={addStone}
                disabled={!fits}
                className="btn-primary min-h-[56px] min-w-0 flex-1 !rounded-full text-base"
              >
                {setting ? "Complete your ring" : "Add a setting"}
              </button>
            </div>
            <p className="mt-4 text-[13px] leading-5 text-stone">
              Pictures are computer-made. We find your stone after you order, in the weight, colour
              and clarity shown here.
            </p>
          </div>
        </div>
      </main>
    </Layout>
  );
}

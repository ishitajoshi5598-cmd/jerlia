import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { formatPriceCents } from "../lib/format";
import { buildRingDetailHref } from "../lib/productFilterRules";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { settingPriceCents, stoneFits, updateBuild } from "../lib/ringBuild";
import { stoneSizeMm, parseCarat } from "../lib/stoneGeometry";
import { stoneName } from "../lib/stones";
import type { BuildParts } from "../lib/useBuildParts";
import { ResponsiveImage } from "./ResponsiveImage";
import { StoneDrawing } from "./graphics/StoneDrawing";
import { StoneTypeDialog } from "./StoneTypeDialog";

type Step = {
  title: string;
  detail: string;
  price?: string | null;
  picture?: ReactNode;
  to?: string;
  onClick?: () => void;
  onRemove?: () => void;
};

const ICONS: ReactNode[] = [
  <path key="setting" d="M12 21a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM9 3l3 5 3-5" />,
  <path key="stone" d="M7 4h10l4 5.5L12 21 3 9.5 7 4ZM3 9.5h18M9 9.5 12 21l3-11.5" />,
  <path key="ring" d="M12 21.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM9 2.5h6l2 2.8-5 4.2-5-4.2 2-2.8Z" />,
];

/** Setting, stone, finished ring: what has been chosen, its price, and what is next. */
export function BuildSteps({ current, parts }: { current: 0 | 1 | 2; parts: BuildParts }) {
  const [asking, setAsking] = useState(false);
  const { setting, stone, product, prices, stoneCents } = parts;

  const settingCents = product && setting ? settingPriceCents(product, setting) : null;
  const photos = (product?.images ?? []).filter((image) => !isPlaceholderRingImage(image.url));
  const photo = photos.find((image) => image.metal === setting?.metal) ?? photos[0];
  const stoneSize = stone ? stoneSizeMm(stone.shape, parseCarat(stone.carat)) : null;
  const ready = product !== null && stone !== null && stoneFits(product, stone);
  const total =
    ready && settingCents !== null && stoneCents !== null ? settingCents + stoneCents : null;

  const steps: Step[] = [
    setting
      ? {
          title: "Setting",
          detail: product?.name ?? "Loading…",
          price: settingCents === null ? null : formatPriceCents(settingCents),
          picture: photo ? (
            <ResponsiveImage
              src={photo.url}
              alt=""
              width={96}
              height={96}
              sizes="48px"
              className="h-full w-full object-cover"
            />
          ) : null,
          to: buildRingDetailHref(setting.slug, { metal: setting.metal }),
          onRemove: () => updateBuild({ setting: null }),
        }
      : {
          title: "Setting",
          detail: "Choose a setting",
          to: `/rings?setting=true${stone ? `&shape=${stone.shape}` : ""}`,
        },
    stone
      ? {
          title: "Stone",
          detail: stoneName(stone),
          price: stoneCents === null ? null : formatPriceCents(stoneCents),
          picture: stoneSize ? (
            <StoneDrawing shape={stone.shape} size={stoneSize} pxPerMm={3} simple />
          ) : null,
          to: "/build/stone",
          onRemove: () => updateBuild({ stone: null }),
        }
      : {
          title: "Stone",
          detail: "Choose a stone",
          onClick: prices?.length ? () => setAsking(true) : undefined,
        },
    {
      title: "Finished ring",
      detail: total === null ? "See them together" : "Setting and stone",
      price: total === null ? null : formatPriceCents(total),
      to: ready ? "/build/ring" : undefined,
    },
  ];

  return (
    <nav aria-label="Build your ring">
      <ol className="grid grid-cols-3 border border-line bg-white">
        {steps.map((step, index) => {
          const active = index === current;
          const body = (
            <>
              <span
                aria-hidden="true"
                className={`font-display text-2xl leading-none sm:text-4xl ${
                  active || step.picture ? "text-blue" : "text-stone"
                }`}
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium leading-tight text-midnight sm:text-[15px]">
                  {step.title}
                </span>
                <span className="mt-0.5 line-clamp-2 text-xs leading-tight text-stone sm:line-clamp-1 sm:text-[13px]">
                  {step.detail}
                </span>
                {step.price ? (
                  <span className="mt-0.5 block text-xs font-medium tabular-nums leading-tight text-midnight sm:text-[13px]">
                    {step.price}
                  </span>
                ) : null}
              </span>
              <span
                aria-hidden="true"
                className="hidden h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full text-blue md:flex"
              >
                {step.picture ?? (
                  <svg
                    width="30"
                    height="30"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeLinejoin="round"
                  >
                    {ICONS[index]}
                  </svg>
                )}
              </span>
            </>
          );
          const look =
            "flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left sm:gap-4 sm:pl-5 sm:pr-3";
          const link = `${look} transition-colors hover:bg-mist focus-visible:outline-offset-[-2px]`;
          return (
            <li
              key={step.title}
              aria-current={active ? "step" : undefined}
              className={`flex min-h-[68px] min-w-0 border-b-[3px] border-l border-l-line first:border-l-0 ${
                active
                  ? "border-b-blue bg-mist"
                  : step.picture
                    ? "border-b-champagne"
                    : "border-b-transparent"
              }`}
            >
              {step.to ? (
                <Link to={step.to} className={link}>
                  {body}
                </Link>
              ) : step.onClick ? (
                <button type="button" onClick={step.onClick} className={link}>
                  {body}
                </button>
              ) : (
                <div className={look}>{body}</div>
              )}
              {step.onRemove ? (
                <button
                  type="button"
                  onClick={step.onRemove}
                  aria-label={`Remove the ${step.title.toLowerCase()}`}
                  title="Remove"
                  className="hidden w-11 shrink-0 items-center justify-center text-stone transition-colors hover:text-blue lg:flex"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>
      {asking && prices ? (
        <StoneTypeDialog prices={prices} onClose={() => setAsking(false)} />
      ) : null}
    </nav>
  );
}

import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { formatPriceCents } from "../lib/format";
import { buildRingDetailHref } from "../lib/productFilterRules";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { clearBuild, settingPriceCents, stoneFits, updateBuild } from "../lib/ringBuild";
import { ringPicture, stonePicture } from "../lib/stonePictures";
import { stoneHref, stoneName } from "../lib/stones";
import type { BuildParts } from "../lib/useBuildParts";
import { ResponsiveImage } from "./ResponsiveImage";
import { StoneTypeDialog } from "./StoneTypeDialog";

type Step = {
  lead: string;
  title: string;
  /** What was chosen, once it is. */
  name?: string;
  price?: string | null;
  picture?: string | null;
  to?: string;
  onClick?: () => void;
  undo?: { label: string; run: () => void };
};

const ICONS: ReactNode[] = [
  <path key="setting" d="M12 21a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM9 3l3 5 3-5" />,
  <path key="stone" d="M7 4h10l4 5.5L12 21 3 9.5 7 4ZM3 9.5h18M9 9.5 12 21l3-11.5" />,
  <path key="ring" d="M12 21.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM9 2.5h6l2 2.8-5 4.2-5-4.2 2-2.8Z" />,
];

function Tick({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`items-center justify-center rounded-full bg-blue text-white ${className}`}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      >
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/** Setting, stone, ring: three arrows that fill in as the ring is built. */
export function BuildSteps({ current, parts }: { current: 0 | 1 | 2; parts: BuildParts }) {
  const [asking, setAsking] = useState(false);
  const { setting, stone, product, prices, stoneCents } = parts;

  const settingCents = product && setting ? settingPriceCents(product, setting) : null;
  const photos = (product?.images ?? []).filter((image) => !isPlaceholderRingImage(image.url));
  const photo =
    setting?.shape && product && setting.shape !== product.shape
      ? ringPicture(setting.shape, setting.metal).url
      : (photos.find((image) => image.metal === setting?.metal) ?? photos[0])?.url;
  const ready = product !== null && stone !== null && stoneFits(product, stone);
  const total =
    ready && settingCents !== null && stoneCents !== null ? settingCents + stoneCents : null;

  const steps: Step[] = [
    setting
      ? {
          lead: "Select your",
          title: "Setting",
          name: product?.name ?? "Loading…",
          price: settingCents === null ? null : formatPriceCents(settingCents),
          picture: photo,
          to: buildRingDetailHref(setting.slug, { metal: setting.metal }),
          undo: { label: "Remove", run: () => updateBuild({ setting: null }) },
        }
      : {
          lead: "Select your",
          title: "Setting",
          to: `/rings?setting=true${stone ? `&shape=${stone.shape}` : ""}`,
        },
    stone
      ? {
          lead: "Select your",
          title: "Stone",
          name: stoneName(stone),
          price: stoneCents === null ? null : formatPriceCents(stoneCents),
          picture: stonePicture(stone.shape),
          to: stoneHref(stone),
          undo: { label: "Remove", run: () => updateBuild({ stone: null }) },
        }
      : {
          lead: "Select your",
          title: "Stone",
          onClick: prices?.length ? () => setAsking(true) : undefined,
        },
    {
      lead: "Complete",
      title: "Ring",
      name: total === null ? undefined : "Setting and stone",
      price: total === null ? null : formatPriceCents(total),
      picture:
        total !== null && stone
          ? ringPicture(stone.shape, setting?.metal ?? null, parseFloat(stone.carat)).url
          : null,
      to: ready ? "/build/ring" : undefined,
      undo: total === null ? undefined : { label: "Clear", run: clearBuild },
    },
  ];

  return (
    <nav aria-label="Build your ring">
      <ol className="flex rounded-md bg-line/60 py-px">
        {steps.map((step, index) => {
          const active = index === current;
          const target =
            "text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none";
          const heading = (
            <>
              <span className="block whitespace-nowrap text-[11px] leading-tight text-stone sm:text-[13px]">
                {step.lead}
              </span>
              <span className="block text-[15px] font-semibold leading-tight text-midnight sm:text-lg">
                {step.title}
              </span>
            </>
          );
          return (
            <li
              key={step.title}
              aria-current={active ? "step" : undefined}
              style={{ zIndex: active ? 5 : 3 - index }}
              className={`step-arrow relative min-w-0 flex-1 p-px has-[:focus-visible]:bg-blue ${
                index > 0 ? "-ml-3 sm:-ml-4" : ""
              } ${active ? "-my-1 bg-midnight !p-0.5" : "bg-line"}`}
            >
              <div
                className={`step-arrow relative flex h-full min-h-[56px] items-center gap-2 pr-6 transition-colors sm:min-h-[66px] sm:gap-3 sm:pr-10 ${
                  index > 0 ? "pl-4 sm:pl-9" : "pl-2 sm:pl-4"
                } ${active ? "bg-white" : "bg-paper hover:bg-mist"}`}
              >
                {step.name ? <Tick className="flex h-6 w-6 shrink-0 sm:hidden" /> : null}
                <span
                  aria-hidden="true"
                  className={`font-display text-[26px] leading-none text-midnight sm:block sm:text-[34px] ${
                    step.name ? "hidden" : ""
                  }`}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 shrink-0">
                  {step.to ? (
                    <Link to={step.to} className={target}>
                      {heading}
                    </Link>
                  ) : step.onClick ? (
                    <button type="button" onClick={step.onClick} className={target}>
                      {heading}
                    </button>
                  ) : (
                    heading
                  )}
                </span>
                {step.name ? (
                  <span className="ml-auto hidden min-w-0 text-right text-[13px] leading-5 lg:block">
                    <span className="block truncate font-medium text-midnight">{step.name}</span>
                    <span className="block whitespace-nowrap text-stone">
                      {step.undo ? (
                        <button
                          type="button"
                          onClick={step.undo.run}
                          aria-label={`${step.undo.label} the ${step.title.toLowerCase()}`}
                          className="relative z-10 underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] hover:text-blue"
                        >
                          {step.undo.label}
                        </button>
                      ) : null}
                      {step.price ? (
                        <span className="ml-2 border-l border-field pl-2 font-medium tabular-nums text-midnight">
                          {step.price}
                        </span>
                      ) : null}
                    </span>
                  </span>
                ) : null}
                <span
                  aria-hidden="true"
                  className={`relative ml-auto hidden h-12 w-12 shrink-0 sm:block ${step.name ? "lg:ml-0" : ""}`}
                >
                  <span
                    className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full border bg-white text-stone ${
                      step.name ? "border-blue" : "border-line"
                    }`}
                  >
                    {step.picture ? (
                      <ResponsiveImage
                        src={step.picture}
                        alt=""
                        width={96}
                        height={96}
                        sizes="48px"
                        className={`h-full w-full object-cover ${index === 1 ? "scale-75" : ""}`}
                      />
                    ) : (
                      <svg
                        width="26"
                        height="26"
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
                  {step.name ? (
                    <Tick className="absolute -bottom-0.5 -left-1 flex h-5 w-5" />
                  ) : null}
                </span>
              </div>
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

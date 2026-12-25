import { Link } from "react-router";
import { labelForShape } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import { formatStoneSize, parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import { stoneHref, stoneTitle, type StonePrice } from "../lib/stones";
import { StonePhoto } from "./StonePhoto";

/** One stone from the price list: picture, price and its grades in a row. */
export function StoneCard({ stone, shape }: { stone: StonePrice; shape: string }) {
  const { priceCents, ...grade } = stone;
  const chosen = { ...grade, shape };
  const size = stoneSizeMm(shape, parseCarat(stone.carat));
  const specs = [
    { label: "Carat", value: String(parseCarat(stone.carat)) },
    ...(stone.colour
      ? [
          { label: "Colour", value: stone.colour },
          { label: "Clarity", value: stone.clarity },
        ]
      : []),
    ...(size ? [{ label: "Size, mm", value: formatStoneSize(size).replace(" mm", "") }] : []),
  ];
  return (
    <li>
      <Link
        to={stoneHref(chosen)}
        aria-label={`${stoneTitle(chosen)}, ${formatPriceCents(priceCents)}`}
        className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white transition-colors hover:border-midnight"
      >
        <StonePhoto shape={shape} carat={stone.carat} colour={stone.colour} />
        <span className="flex items-baseline justify-between gap-2 px-3 pt-3 sm:px-4">
          <span className="text-sm text-midnight sm:text-[15px]">{labelForShape(shape)}</span>
          <span className="text-[15px] font-semibold tabular-nums text-midnight sm:text-base">
            {formatPriceCents(priceCents)}
          </span>
        </span>
        <span className="mt-auto flex flex-wrap justify-between gap-y-2 px-3 pb-3 pt-3 sm:flex-nowrap sm:divide-x sm:divide-line sm:px-2">
          {specs.map((spec) => (
            <span
              key={spec.label}
              className="w-1/2 whitespace-nowrap sm:w-auto sm:flex-1 sm:px-1 sm:text-center"
            >
              <span className="block text-[13px] font-medium leading-5 text-midnight">
                {spec.value}
              </span>
              <span className="block text-xs leading-4 text-stone">{spec.label}</span>
            </span>
          ))}
        </span>
      </Link>
    </li>
  );
}

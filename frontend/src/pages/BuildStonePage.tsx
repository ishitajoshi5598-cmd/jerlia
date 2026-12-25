import { useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { BuildSteps } from "../components/BuildSteps";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { LinkButton } from "../components/LinkButton";
import { ShapeIcon } from "../components/ShapeIcon";
import { StoneDrawing } from "../components/graphics/StoneDrawing";
import { labelForShape } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import { caratsForSetting, shapesForSetting, updateBuild } from "../lib/ringBuild";
import { parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import {
  STONE_CARATS,
  STONE_CLARITIES,
  STONE_COLOURS,
  STONE_SHAPES,
  STONE_TYPES,
  closestStone,
  isStoneType,
  priceOfStone,
  stoneGradeText,
  stoneName,
  type ChosenStone,
  type StoneGrade,
} from "../lib/stones";
import { useBuildParts } from "../lib/useBuildParts";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const START: ChosenStone = {
  type: "LAB_DIAMOND",
  shape: "ROUND",
  carat: "1ct",
  colour: "G-H",
  clarity: "VS",
};

function Choice({
  selected,
  disabled = false,
  onClick,
  className = "",
  children,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-[48px] border px-2 text-[15px] font-medium text-midnight transition-colors disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:text-stone disabled:line-through ${
        selected
          ? "border-blue bg-mist shadow-[inset_0_0_0_1px_rgb(var(--color-blue))]"
          : "border-line bg-white hover:border-blue"
      } ${className}`}
    >
      {children}
    </button>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <p className="label">{title}</p>
      {children}
      {note ? <p className="mt-2 text-[13px] leading-5 text-stone">{note}</p> : null}
    </div>
  );
}

export function BuildStonePage() {
  useDocumentTitle("Choose your stone | Jerlia", { canonicalPath: "/build/stone" });
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const parts = useBuildParts();
  const { product, prices } = parts;
  const [picked, setPicked] = useState<Partial<ChosenStone>>({});

  const typeWanted = params.get("type");
  const shapeWanted = params.get("shape");
  const caratWanted = params.get("carat");
  const shapes = product ? shapesForSetting(product) : STONE_SHAPES;
  const carats = (product && caratsForSetting(product)) ?? STONE_CARATS;

  // What the customer touched wins, then the link, then the stone they had.
  const wish = {
    ...START,
    ...parts.stone,
    ...(isStoneType(typeWanted) ? { type: typeWanted } : {}),
    ...(shapeWanted ? { shape: shapeWanted } : {}),
    ...(caratWanted && STONE_CARATS.includes(caratWanted) ? { carat: caratWanted } : {}),
    ...picked,
  };
  const types = STONE_TYPES.filter((type) => prices?.some((price) => price.type === type.value));
  const type = types.some((entry) => entry.value === wish.type) ? wish.type : types[0]?.value;
  const grade = prices && type ? closestStone(prices, { ...wish, type }, carats) : null;
  const stone: ChosenStone | null = grade
    ? { ...grade, shape: shapes.includes(wish.shape) ? wish.shape : shapes[0] }
    : null;

  const cents = stone && prices ? priceOfStone(prices, stone) : null;
  const size = stone ? stoneSizeMm(stone.shape, parseCarat(stone.carat)) : null;
  const sold = (change: Partial<StoneGrade>) =>
    Boolean(stone && prices && priceOfStone(prices, { ...stone, ...change }) !== null);
  const pick = (change: Partial<ChosenStone>) => {
    if (stone) setPicked({ ...stone, ...change });
  };
  const colour = STONE_COLOURS.find((entry) => entry.value === stone?.colour);
  const clarity = STONE_CLARITIES.find((entry) => entry.value === stone?.clarity);

  function addStone() {
    if (!stone) return;
    updateBuild({ stone });
    navigate(product ? "/build/ring" : `/rings?setting=true&shape=${stone.shape}`);
  }

  return (
    <Layout>
      <main className="container-page pb-28 pt-4 lg:pb-16">
        <BuildSteps current={1} parts={parts} />
        {parts.error ? (
          <ErrorState message={parts.error} onRetry={parts.retry} />
        ) : parts.loading ? (
          <p className="py-16 text-center text-sm text-stone" aria-live="polite">
            Loading the stones…
          </p>
        ) : !stone ? (
          <div className="mt-8">
            <EmptyState
              title="No stones to choose yet"
              message="Our stone list is being prepared. Rings that come with their stone are ready now."
              action={<LinkButton to="/rings">See the rings</LinkButton>}
            />
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-2 lg:gap-12">
            <figure className="flex flex-col items-center justify-center self-start bg-mist px-4 py-6 text-blue [--mm:13] sm:[--mm:20] lg:sticky lg:top-24 lg:min-h-[560px] lg:[--mm:25]">
              {size ? (
                <>
                  <div className="flex h-[185px] items-center sm:h-[290px] lg:h-[360px]">
                    <StoneDrawing shape={stone.shape} size={size} pxPerMm="var(--mm)" />
                  </div>
                  <span
                    className="dim mt-4 min-w-[110px]"
                    style={{ width: `calc(${size.width}px * var(--mm))` }}
                  >
                    {size.width.toFixed(1)} mm
                  </span>
                </>
              ) : null}
              <figcaption className="mt-4 text-center text-[13px] leading-5 text-stone">
                {size
                  ? `About ${size.length.toFixed(1)} mm long and ${size.width.toFixed(1)} mm wide. Drawn larger than life; each stone varies a little.`
                  : "Each stone varies a little."}
              </figcaption>
            </figure>

            <div className="min-w-0">
              <h1 className="font-display text-[28px] leading-[1.15] text-midnight sm:text-4xl">
                Choose your stone
              </h1>
              <p className="mt-2 text-[15px] leading-6 text-stone" aria-live="polite">
                {stoneName(stone)}
                {stoneGradeText(stone) ? `, ${stoneGradeText(stone)}` : ""}
              </p>
              <p className="mt-1 font-display text-2xl text-midnight sm:text-3xl">
                {formatPriceCents(cents ?? 0)}
              </p>

              <div className="mt-6 space-y-6">
                <Group
                  title="Stone"
                  note={STONE_TYPES.find((entry) => entry.value === stone.type)?.note}
                >
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {types.map((entry) => (
                      <Choice
                        key={entry.value}
                        selected={entry.value === stone.type}
                        onClick={() =>
                          pick({
                            type: entry.value,
                            colour: stone.colour || START.colour,
                            clarity: stone.clarity || START.clarity,
                          })
                        }
                      >
                        {entry.label}
                      </Choice>
                    ))}
                  </div>
                </Group>

                <Group
                  title="Shape"
                  note={
                    product && shapes.length < STONE_SHAPES.length
                      ? "The shapes your setting can hold."
                      : undefined
                  }
                >
                  <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {shapes.map((shape) => (
                      <Choice
                        key={shape}
                        selected={shape === stone.shape}
                        onClick={() => pick({ shape })}
                        className="flex flex-col items-center justify-center gap-1.5 py-2.5"
                      >
                        <ShapeIcon shape={shape} className="h-8 w-8 text-blue" />
                        <span className="text-xs leading-tight">{labelForShape(shape)}</span>
                      </Choice>
                    ))}
                  </div>
                </Group>

                <Group
                  title={
                    stone.type === "MOISSANITE" ? "Size, as a diamond of this weight" : "Carat"
                  }
                >
                  <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {STONE_CARATS.filter((carat) => carats.includes(carat)).map((carat) => (
                      <Choice
                        key={carat}
                        selected={carat === stone.carat}
                        disabled={
                          !prices?.some((row) => row.type === stone.type && row.carat === carat)
                        }
                        onClick={() => pick({ carat })}
                      >
                        {carat}
                      </Choice>
                    ))}
                  </div>
                </Group>

                {stone.type === "MOISSANITE" ? null : (
                  <div className="grid gap-6 sm:grid-cols-2">
                    <Group title="Colour" note={colour?.note}>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {STONE_COLOURS.map((entry) => (
                          <Choice
                            key={entry.value}
                            selected={entry.value === stone.colour}
                            disabled={!sold({ colour: entry.value })}
                            onClick={() => pick({ colour: entry.value })}
                          >
                            {entry.value}
                          </Choice>
                        ))}
                      </div>
                    </Group>
                    <Group title="Clarity" note={clarity?.note}>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {STONE_CLARITIES.map((entry) => (
                          <Choice
                            key={entry.value}
                            selected={entry.value === stone.clarity}
                            disabled={!sold({ clarity: entry.value })}
                            onClick={() => pick({ clarity: entry.value })}
                          >
                            {entry.value}
                          </Choice>
                        ))}
                      </div>
                    </Group>
                  </div>
                )}
              </div>

              <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-paper px-4 py-3 shadow-float lg:static lg:mt-8 lg:border-0 lg:p-0 lg:shadow-none">
                <p className="shrink-0 font-display text-xl text-midnight lg:hidden">
                  {formatPriceCents(cents ?? 0)}
                </p>
                <button type="button" onClick={addStone} className="btn-primary min-w-0 flex-1">
                  {product ? "Add this stone" : "Choose a setting"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </Layout>
  );
}

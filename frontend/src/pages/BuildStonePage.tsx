import { useState } from "react";
import { useSearchParams } from "react-router";
import { Layout } from "../components/Layout";
import { BuildSteps } from "../components/BuildSteps";
import { BuildWaiting } from "../components/BuildStates";
import { Crumbs } from "../components/Crumbs";
import { EmptyState } from "../components/EmptyState";
import { LinkButton } from "../components/LinkButton";
import { ShapeRow } from "../components/ShapeRow";
import { StoneCard } from "../components/StoneCard";
import { StoneFilters } from "../components/StoneFilters";
import { caratsForSetting, shapesForSetting } from "../lib/ringBuild";
import { STONE_SORTS, filterStones, readStoneFilter } from "../lib/stoneList";
import { STONE_CARATS, STONE_SHAPES, STONE_TYPES } from "../lib/stones";
import { useBuildParts } from "../lib/useBuildParts";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PAGE_SIZE = 12;

/** Step two: every stone on the price list, in the cut the customer wants. */
export function BuildStonePage() {
  useDocumentTitle("Choose your stone | Jerlia", { canonicalPath: "/build/stone" });
  const parts = useBuildParts();
  const { product, prices } = parts;
  const [params, setParams] = useSearchParams();
  const [shown, setShown] = useState(PAGE_SIZE);

  const shapes = product ? shapesForSetting(product) : STONE_SHAPES;
  const types = STONE_TYPES.filter((type) => prices?.some((price) => price.type === type.value));
  const wanted = readStoneFilter(params, {
    type: parts.stone?.type ?? types[0]?.value ?? "LAB_DIAMOND",
    shape: parts.setting?.shape ?? parts.stone?.shape ?? shapes[0] ?? "ROUND",
  });
  const filter = {
    ...wanted,
    type: types.some((type) => type.value === wanted.type)
      ? wanted.type
      : (types[0]?.value ?? wanted.type),
    shape: shapes.includes(wanted.shape) ? wanted.shape : (shapes[0] ?? wanted.shape),
  };
  const fitting = (product && caratsForSetting(product)) ?? STONE_CARATS;
  const carats = STONE_CARATS.filter(
    (carat) =>
      fitting.includes(carat) &&
      prices?.some((row) => row.type === filter.type && row.carat === carat),
  );
  const stones = filterStones(prices ?? [], filter, carats);
  const kind = STONE_TYPES.find((type) => type.value === filter.type);

  const change = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setShown(PAGE_SIZE);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const reset = () => {
    setShown(PAGE_SIZE);
    setParams({ type: filter.type, shape: filter.shape }, { replace: true });
  };

  return (
    <Layout hideBackLink>
      <main className="container-page pb-16 pt-2">
        <Crumbs trail={[{ label: "Settings", to: "/rings?setting=true" }]} here="Stones" />
        <BuildSteps current={1} parts={parts} />
        {parts.withdrawnSetting ? (
          <p
            className="mx-auto mt-6 max-w-xl border border-line bg-mist px-4 py-3 text-center text-sm text-midnight"
            role="status"
          >
            The setting you saved is no longer in the collection. Choose another one to continue.
          </p>
        ) : null}
        {parts.error || parts.loading ? (
          <BuildWaiting parts={parts} />
        ) : types.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="No stones to choose yet"
              message="Our stone list is being prepared. Rings that come with their stone are ready now."
              action={<LinkButton to="/rings">See the rings</LinkButton>}
            />
          </div>
        ) : (
          <>
            <div className="mx-auto mt-8 max-w-2xl text-center">
              <h1 className="font-display text-[30px] leading-[1.1] text-midnight sm:text-[40px]">
                Select your centre stone
              </h1>
              <p className="mt-2 text-[15px] leading-6 text-stone">{kind?.note}.</p>
            </div>

            <div
              role="group"
              aria-label="Kind of stone"
              className="mx-auto mt-6 flex max-w-xl rounded-lg bg-mist p-0.5"
            >
              {types.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  aria-pressed={type.value === filter.type}
                  onClick={() =>
                    change({
                      type: type.value,
                      from: null,
                      to: null,
                      min: null,
                      max: null,
                      ...(type.value === "MOISSANITE" ? { colour: null, clarity: null } : {}),
                    })
                  }
                  className={`min-h-[48px] flex-1 rounded-md border px-1 text-[13px] font-medium leading-tight text-midnight transition-colors sm:text-[15px] ${
                    type.value === filter.type
                      ? "border-midnight bg-white shadow-[inset_0_0_0_1px_rgb(var(--color-midnight))]"
                      : "border-transparent hover:bg-white"
                  }`}
                >
                  {type.plural}
                </button>
              ))}
            </div>

            <div className="mt-6">
              <ShapeRow
                shapes={shapes}
                selected={filter.shape}
                onSelect={(shape) => change({ shape })}
              />
              {product && shapes.length < STONE_SHAPES.length ? (
                <p className="mt-1 text-center text-[13px] leading-5 text-stone">
                  These are the shapes your setting can hold.
                </p>
              ) : null}
            </div>

            <div className="mt-5 border-y border-line py-6">
              <StoneFilters filter={filter} carats={carats} onChange={change} />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4">
              <p className="text-sm font-medium text-midnight" aria-live="polite">
                {stones.length} {stones.length === 1 ? "stone" : "stones"}
              </p>
              <button
                type="button"
                onClick={reset}
                className="inline-flex min-h-[44px] items-center text-sm text-stone underline underline-offset-4 hover:text-blue"
              >
                Reset filters
              </button>
              <label htmlFor="stone-sort" className="sr-only">
                Sort stones
              </label>
              <select
                id="stone-sort"
                value={filter.sort}
                onChange={(event) => change({ sort: event.target.value })}
                className="ml-auto min-h-[44px] rounded-full border border-field bg-white px-4 text-sm text-midnight"
              >
                {STONE_SORTS.map((sort) => (
                  <option key={sort.value} value={sort.value}>
                    {sort.label}
                  </option>
                ))}
              </select>
            </div>

            {stones.length === 0 ? (
              <EmptyState
                title="No stones match all of that"
                message="Widen the carat, quality or budget and more stones will come through."
                action={
                  <button type="button" onClick={reset} className="btn-primary">
                    Reset filters
                  </button>
                }
              />
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                {stones.slice(0, shown).map((stone) => (
                  <StoneCard
                    key={`${stone.carat}|${stone.colour}|${stone.clarity}`}
                    stone={stone}
                    shape={filter.shape}
                  />
                ))}
              </ul>
            )}
            {stones.length > shown ? (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setShown(shown + PAGE_SIZE)}
                  className="btn-secondary !rounded-full px-10"
                >
                  Show more stones
                </button>
              </div>
            ) : null}
            <p className="mx-auto mt-8 max-w-2xl text-center text-[13px] leading-5 text-stone">
              Pictures are computer-made and show the sizes to scale. We find your stone after you
              order, in the weight, colour and clarity you choose.
            </p>
          </>
        )}
      </main>
    </Layout>
  );
}

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router";
import { API_BASE } from "../lib/apiBase";
import { formatPriceCents } from "../lib/format";
import { categoryRules } from "../lib/categories";
import {
  categorySuggestions,
  searchHref,
  splitMatch,
  suggestionHref,
  termHref,
  type SuggestedRing,
  type Suggestions,
} from "../lib/searchSuggestions";
import { ResponsiveImage } from "./ResponsiveImage";
import { ShapeIcon } from "./ShapeIcon";

function Typed({ text, query }: { text: string; query: string }) {
  const [before, match, after] = splitMatch(text, query);
  return (
    <>
      {before}
      <strong className="font-semibold text-blue">{match}</strong>
      {after}
    </>
  );
}

function PiecePicture({ piece }: { piece: SuggestedRing }) {
  return (
    <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden bg-mist text-blue">
      {piece.imageUrl ? (
        <ResponsiveImage
          src={piece.imageUrl}
          alt=""
          width={64}
          height={64}
          sizes="64px"
          loading="eager"
          className="h-16 w-16 object-cover"
        />
      ) : (
        <ShapeIcon shape={piece.shape ?? "ROUND"} className="h-8 w-8" />
      )}
    </span>
  );
}

/** Search with suggestions: categories, kinds of piece, then pieces with photo and price. */
export function SearchBox({
  id,
  floating = false,
  onDone,
}: {
  id: string;
  /** Over the page (header) instead of pushing it down (phone menu). */
  floating?: boolean;
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; data: Suggestions } | null>(null);
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);
  const typed = query.trim();

  useEffect(() => {
    if (!typed) {
      setResult(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/products/suggest?${new URLSearchParams({ q: typed })}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error("Suggestions unavailable");
        setResult({ query: typed, data: (await res.json()) as Suggestions });
        setActive(-1);
      } catch {
        // Suggestions only help; pressing Search still works without them.
        if (!controller.signal.aborted) setResult(null);
      }
    }, 150);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [typed]);

  const data = typed ? result?.data : null;
  const terms = data?.terms ?? [];
  const pieces = data?.rings ?? [];
  const categories = typed ? categorySuggestions(typed) : [];
  const links = [
    ...categories.map((category) => category.path),
    ...terms.map(termHref),
    ...pieces.map(suggestionHref),
    ...(pieces.length > 0 ? [searchHref(typed)] : []),
  ];
  const optionId = (index: number) => `${id}-option-${index}`;

  function go(href: string) {
    navigate(href);
    onDone();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    go(links[active] ?? searchHref(query));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (query) setQuery("");
      else onDone();
      return;
    }
    if ((event.key !== "ArrowDown" && event.key !== "ArrowUp") || links.length === 0) return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    // One stop past either end returns to the typed text.
    const next = ((active + 1 + step + links.length + 1) % (links.length + 1)) - 1;
    setActive(next);
    listRef.current
      ?.querySelector(`#${CSS.escape(optionId(next))}`)
      ?.scrollIntoView({ block: "nearest" });
  }

  const option = (index: number) => ({
    id: optionId(index),
    role: "option",
    "aria-selected": index === active,
    tabIndex: -1,
    onClick: onDone,
    onMouseEnter: () => setActive(index),
  });
  const rowClass = (index: number) => (index === active ? "bg-mist" : "");

  const termOffset = categories.length;
  const pieceOffset = termOffset + terms.length;
  const totalOffset = pieceOffset + pieces.length;

  const results = data ? (
    <div
      ref={listRef}
      id={`${id}-list`}
      role="listbox"
      aria-label="Suggestions"
      className={floating && terms.length > 0 ? "lg:grid lg:grid-cols-[15rem_1fr] lg:gap-10" : ""}
    >
      {categories.length > 0 ? (
        <div
          role="group"
          aria-label="Categories"
          className={floating && terms.length > 0 ? "lg:col-start-1 lg:row-start-1" : ""}
        >
          {categories.map((category, index) => (
            <Link
              key={category.slug}
              to={category.path}
              {...option(index)}
              className={`-mx-3 flex min-h-[44px] items-center justify-between gap-4 px-3 text-[15px] font-medium text-midnight ${rowClass(index)}`}
            >
              <span>
                <Typed text={category.name} query={typed} />
              </span>
              <span className="text-sm font-normal text-stone">Shop all</span>
            </Link>
          ))}
        </div>
      ) : null}
      {terms.length > 0 ? (
        <div
          role="group"
          aria-label="Kinds of piece"
          className={floating && categories.length > 0 ? "lg:col-start-1 lg:row-start-2" : ""}
        >
          {terms.map((term, termIndex) => {
            const index = termOffset + termIndex;
            return (
              <Link
                key={termHref(term)}
                to={termHref(term)}
                {...option(index)}
                className={`-mx-3 flex min-h-[44px] items-center justify-between gap-4 px-3 text-[15px] text-midnight ${rowClass(index)}`}
              >
                <span>
                  <Typed text={term.label} query={typed} />{" "}
                  <span className="text-stone">{term.kind}</span>
                </span>
                <span className="text-sm text-stone">{term.count}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
      {pieces.length > 0 ? (
        <div
          role="group"
          aria-label="Pieces"
          className={
            terms.length > 0 || categories.length > 0
              ? `mt-3 border-t border-line pt-3 ${
                  floating ? "lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:border-t-0 lg:pt-0" : ""
                }`
              : ""
          }
        >
          {pieces.map((piece, pieceIndex) => {
            const index = pieceOffset + pieceIndex;
            return (
              <Link
                key={piece.id}
                to={suggestionHref(piece)}
                {...option(index)}
                className={`-mx-3 flex items-center gap-4 px-3 py-2 text-midnight ${rowClass(index)}`}
              >
                <PiecePicture piece={piece} />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[15px] leading-5">
                    <Typed text={piece.name} query={typed} />
                  </span>
                  <span className="mt-1 block text-sm text-stone">
                    {categoryRules(piece.categorySlug).name}
                    <span aria-hidden="true" className="px-1.5 text-stone/60">
                      /
                    </span>
                    {piece.isSetting ? "Setting from " : ""}
                    {formatPriceCents(piece.basePrice)}
                  </span>
                </span>
              </Link>
            );
          })}
          <Link
            to={searchHref(typed)}
            {...option(totalOffset)}
            className={`-mx-3 flex min-h-[44px] items-center px-3 text-[15px] font-medium text-blue ${rowClass(totalOffset)}`}
          >
            {data.total === 1 ? "See this piece in the shop" : `See all ${data.total} results`}
          </Link>
        </div>
      ) : null}
    </div>
  ) : null;

  const empty = Boolean(data && categories.length === 0 && terms.length === 0 && pieces.length === 0);

  return (
    <div>
      <form onSubmit={onSubmit} className="flex max-w-2xl gap-2" role="search">
        <label htmlFor={id} className="sr-only">
          Search the shop
        </label>
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Try oval, diamond or rose gold"
          maxLength={100}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={links.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          className="input-base"
          autoFocus={floating}
        />
        <button type="submit" className="btn-primary shrink-0 px-5">
          Search
        </button>
      </form>
      <p className="sr-only" role="status">
        {data ? `${data.total} results found` : ""}
      </p>
      {data ? (
        <div
          className={
            floating
              ? "absolute inset-x-0 top-full max-h-[calc(100dvh-16rem)] overflow-y-auto border-y border-line bg-white shadow-[0_24px_40px_-24px_rgb(var(--color-midnight)/0.45)] [scrollbar-width:none]"
              : "mt-3 border-b border-line pb-2"
          }
        >
          <div className={floating ? "container-page py-4" : ""}>
            {empty ? (
              <p className="py-3 text-[15px] leading-6 text-stone">
                No pieces match "{typed}". Try a category, a shape, a stone or a metal.
              </p>
            ) : (
              results
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

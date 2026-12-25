import { useEffect, useState } from "react";
import { Link } from "react-router";
import { formatShape } from "../lib/catalog";
import { diameterForSize, readScreenScale } from "../lib/ringSize";
import { formatStoneSize, parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import { HandDrawing } from "./graphics/HandDrawing";
import { HandPhoto, hasHandPhoto } from "./graphics/HandPhoto";

type CaratOption = { value: string; label: string };

type Props = {
  shape: string | null;
  stone: string;
  carats: CaratOption[];
  selected: CaratOption | null;
  onSelect: (value: string) => void;
  /** The chosen or saved ring size. */
  size: string | null;
  metal: string;
};

const SKIN_TONES = 6;
const USUAL_SIZE = "7";
const METAL_COLORS: Record<string, string> = {
  YELLOW_GOLD: "var(--ink-yellow)",
  WHITE_GOLD: "var(--ink-white)",
  ROSE_GOLD: "var(--ink-rose)",
  PLATINUM: "var(--ink-platinum)",
  SILVER: "var(--ink-silver)",
};

/** How large the chosen stone really is: on a finger, beside a coin, in mm. */
export function TrueSizeSection({ shape, stone, carats, selected, onSelect, size, metal }: Props) {
  const [scale, setScale] = useState<number | null>(null);
  const [real, setReal] = useState(false);
  const [tone, setTone] = useState(3);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const update = () => setScale(readScreenScale());
    update();
    window.addEventListener("resize", update); // Browser zoom changes the scale.
    return () => window.removeEventListener("resize", update);
  }, []);

  const measured = stoneSizeMm(shape, parseCarat(selected?.value), stone);
  if (!shape || !selected || !measured) return null;

  const weights = [...carats].sort(
    (a, b) => (parseCarat(a.value) ?? 0) - (parseCarat(b.value) ?? 0),
  );
  const wearer = size ?? USUAL_SIZE;
  const inside = diameterForSize(Number(wearer));
  const shapeName = formatShape(shape).toLowerCase();
  const about = formatStoneSize(measured);
  const canPhoto = hasHandPhoto(shape, stone);
  const photo = canPhoto && !drawn;

  return (
    <section aria-labelledby="true-size-heading" className="mt-14 bg-white sm:mt-20 lg:mt-28">
      <div className="container-page grid gap-10 py-14 md:py-20 lg:grid-cols-12 lg:py-20 lg:items-center lg:gap-12">
        <div className="lg:col-span-5">
          <h2 id="true-size-heading" className="section-title">
            How it sits on your hand
          </h2>
          <p className="mt-4 max-w-md text-base leading-7 text-stone" aria-live="polite">
            A {parseCarat(selected.value)} carat {shapeName} is about {about}. It is shown here on a
            US size {wearer} finger{size ? "" : ", a common size"}.
          </p>
          {carats.length > 1 ? (
            <div className="mt-6">
              <p className="label">Try another weight</p>
              <div
                className="mt-2 flex flex-wrap gap-2"
                role="group"
                aria-label="Carat in the drawing"
              >
                {weights.map((option) => {
                  const active = option.value === selected.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelect(option.value)}
                      className={`min-h-[44px] min-w-[44px] border-b px-2 text-[15px] tabular-nums transition-colors duration-300 ${
                        active
                          ? "border-midnight text-midnight shadow-[inset_0_-1px_0_rgb(var(--color-midnight))]"
                          : "border-line text-stone hover:border-midnight hover:text-midnight"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          {canPhoto ? (
            <div className="mt-6 flex gap-2" role="group" aria-label="Kind of picture">
              {[
                { label: "Photo", value: false },
                { label: "Drawing", value: true },
              ].map((view) => (
                <button
                  key={view.label}
                  type="button"
                  aria-pressed={drawn === view.value}
                  onClick={() => setDrawn(view.value)}
                  className={`min-h-[44px] border-b px-2 text-[15px] transition-colors duration-300 ${
                    drawn === view.value
                      ? "border-midnight text-midnight shadow-[inset_0_-1px_0_rgb(var(--color-midnight))]"
                      : "border-line text-stone hover:border-midnight hover:text-midnight"
                  }`}
                >
                  {view.label}
                </button>
              ))}
            </div>
          ) : null}
          {photo ? null : (
            <div className="mt-6 max-w-[320px]">
              <label htmlFor="skin-tone" className="label">
                Skin tone
              </label>
              <div className="mt-1 flex items-center gap-3 text-[13px] text-stone">
                <span aria-hidden="true">Lighter</span>
                <input
                  id="skin-tone"
                  type="range"
                  min={1}
                  max={SKIN_TONES}
                  step={1}
                  value={tone}
                  aria-valuetext={`Tone ${tone} of ${SKIN_TONES}, from lighter to darker`}
                  onChange={(event) => setTone(Number(event.target.value))}
                  className="range min-w-0 flex-1"
                />
                <span aria-hidden="true">Darker</span>
              </div>
            </div>
          )}
          <div className="mt-4">
            {scale ? (
              <button
                type="button"
                className="btn-secondary"
                aria-pressed={real}
                onClick={() => setReal((value) => !value)}
              >
                {real ? "Make it larger" : "Show it at real size"}
              </button>
            ) : (
              <Link to="/ring-size-guide" className="link-more">
                Set your screen to see it at real size
              </Link>
            )}
          </div>
          <p className="mt-4 max-w-md text-[13px] leading-5 text-stone">
            {photo
              ? "The hand is a photo and the ring on it is computer-made: the centre stone on a plain 2 mm band."
              : "The drawing shows the centre stone on a plain 2 mm band."}{" "}
            Each stone is cut a little differently, so sizes are approximate.
          </p>
        </div>
        <div
          className={`flex min-w-0 overflow-hidden sm:mr-0 sm:justify-center lg:col-span-7 ${
            photo ? "" : "-mr-5"
          } ${real ? "max-w-full" : ""}`}
        >
          {photo ? (
            <HandPhoto
              shape={shape}
              stone={measured}
              inside={inside}
              metal={metal}
              pxPerMm={real ? scale : null}
              label={`A ${about} ${shapeName} diamond ring on the ring finger of a woman's left hand, to scale.`}
            />
          ) : (
            <HandDrawing
              shape={shape}
              stone={measured}
              inside={inside}
              metalColor={METAL_COLORS[metal] ?? METAL_COLORS.YELLOW_GOLD}
              skin={`var(--skin-${tone})`}
              pxPerMm={real ? scale : null}
              label={`Line drawing to scale: a ${about} ${shapeName} stone on a finger ${inside.toFixed(1)} mm wide, beside a US quarter.`}
            />
          )}
        </div>
      </div>
    </section>
  );
}

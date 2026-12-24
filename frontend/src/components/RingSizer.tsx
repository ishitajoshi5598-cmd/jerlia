import { useEffect, useState } from "react";
import { Link } from "react-router";
import { SIZE_OPTIONS } from "../lib/catalog";
import {
  CARD_CORNER_MM,
  CARD_SHORT_MM,
  MAX_PX_PER_MM,
  MIN_PX_PER_MM,
  RING_SIZE_EVENT,
  adviseSize,
  diameterForSize,
  formatUsSize,
  readSavedSize,
  readScreenScale,
  saveScreenScale,
  saveSize,
  sizeForCircumference,
} from "../lib/ringSize";
import { Stepper } from "./Stepper";

const SMALLEST = Number(SIZE_OPTIONS[0]);
const LARGEST = Number(SIZE_OPTIONS[SIZE_OPTIONS.length - 1]);

/** The size saved on this device, kept in step with every other sizer. */
export function useSavedSize(): string | null {
  const [size, setSize] = useState<string | null>(readSavedSize);
  useEffect(() => {
    const update = () => setSize(readSavedSize());
    window.addEventListener(RING_SIZE_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(RING_SIZE_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return size;
}

/** What to order for a measurement, and the button that remembers it. */
export function SizeAdviceLine({ measured }: { measured: number }) {
  const saved = useSavedSize();
  const advice = adviseSize(measured);
  if (!advice.size) {
    return (
      <p className="text-[15px] leading-6 text-midnight">
        That is a US {formatUsSize(measured)}. We make sizes {SMALLEST} to {LARGEST} at the moment.{" "}
        <Link to="/contact" className="text-link">
          Ask us about yours
        </Link>
        .
      </p>
    );
  }
  const done = saved === advice.size;
  return (
    <div>
      <p className="font-display text-2xl leading-tight text-midnight">Order US size {advice.size}</p>
      <p className="mt-1.5 max-w-md text-[15px] leading-6 text-stone">
        {advice.between
          ? `You measure ${formatUsSize(measured)}, between two of our sizes. The larger one will pass your knuckle.`
          : `You measure ${formatUsSize(measured)}, which is a match.`}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2" aria-live="polite">
        {done ? (
          <p className="inline-flex min-h-[48px] items-center text-[15px] font-medium text-blue">
            Size {advice.size} is saved on this device
          </p>
        ) : (
          <button type="button" className="btn-primary" onClick={() => saveSize(advice.size)}>
            Save size {advice.size}
          </button>
        )}
        <Link to={`/rings?size=${advice.size}`} className="link-more">
          See rings in size {advice.size}
        </Link>
      </div>
    </div>
  );
}

/** A first guess that is close on most screens, before the card is matched. */
function guessScale(): number {
  return window.matchMedia("(pointer: coarse)").matches ? 6.1 : 3.9;
}

/**
 * Turns the visitor's own screen into a ring gauge. A bank card is the same
 * width everywhere, so matching one tells us how large a millimetre is here;
 * after that a circle can be drawn at the true inside size of any ring.
 */
export function RingSizer() {
  const [scale, setScale] = useState(() => readScreenScale() ?? guessScale());
  const [step, setStep] = useState<"card" | "ring">(() => (readScreenScale() ? "ring" : "card"));
  const [size, setSize] = useState(() => Number(readSavedSize() ?? 7));

  const matching = step === "card";
  const across = diameterForSize(size);
  const circle = across * scale;

  return (
    <section
      id="on-screen"
      aria-labelledby="sizer-heading"
      className="scroll-mt-24 border-y border-line bg-mist"
    >
      <div className="container-page grid gap-x-12 gap-y-7 py-12 md:py-16 lg:grid-cols-12 lg:grid-rows-[auto_1fr]">
        <div className="lg:col-span-5">
          <h2 id="sizer-heading" className="section-title">
            {matching ? "First, set your screen" : "Now lay your ring on it"}
          </h2>
          <p className="mt-4 max-w-md text-base leading-7 text-stone">
            {matching
              ? "Hold any bank card upright against the screen. Change the outline until both sides line up with the edges of the card."
              : "Take a ring that fits the right finger. Change the circle until it just fills the inside of the ring, with no gap showing."}
          </p>
        </div>

        <div className="-mx-5 flex h-[320px] items-center justify-center overflow-hidden border-y border-line bg-white sm:mx-0 sm:h-[380px] sm:border-x lg:col-span-7 lg:col-start-6 lg:row-span-2 lg:row-start-1 lg:h-[460px]">
          {matching ? (
            <div
              className="mt-10 h-full shrink-0 border border-b-0 border-blue bg-paper"
              style={{
                width: `${CARD_SHORT_MM * scale}px`,
                borderTopLeftRadius: `${CARD_CORNER_MM * scale}px`,
                borderTopRightRadius: `${CARD_CORNER_MM * scale}px`,
              }}
            >
              <p className="dim mx-5 mt-8">short side of the card</p>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div
                className="rounded-full border border-blue bg-mist"
                style={{ width: `${circle}px`, height: `${circle}px` }}
              />
              {/* The measurement hangs from the circle it belongs to. */}
              <div
                className="mt-4 h-[9px] border-x border-blue bg-[linear-gradient(rgb(var(--color-blue)),rgb(var(--color-blue)))] bg-[length:100%_1px] bg-center bg-no-repeat"
                style={{ width: `${circle}px` }}
              />
              <p className="mt-2 text-[13px] tabular-nums text-blue">{across.toFixed(1)} mm across</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:row-start-2">
          {matching ? (
            <>
              <Stepper
                id="screen-scale"
                label="Width of the outline"
                valueText={`${(CARD_SHORT_MM * scale).toFixed(0)} pixels wide`}
                min={MIN_PX_PER_MM}
                max={MAX_PX_PER_MM}
                step={0.02}
                value={scale}
                onChange={setScale}
                smaller="Make the outline narrower"
                larger="Make the outline wider"
              />
              <button
                type="button"
                className="btn-primary mt-6 w-full sm:w-auto"
                onClick={() => {
                  saveScreenScale(scale);
                  setStep("ring");
                }}
              >
                It matches my card
              </button>
              <p className="mt-4 max-w-md text-[13px] leading-5 text-stone">
                The card only touches the outside of your screen. Nothing on it is read or stored.
              </p>
            </>
          ) : (
            <>
              <Stepper
                id="ring-circle"
                label="Size of the circle"
                valueText={`US size ${formatUsSize(size)}`}
                min={3}
                max={13}
                step={0.25}
                value={size}
                onChange={setSize}
                smaller="Make the circle smaller"
                larger="Make the circle larger"
              />
              <div className="mt-7">
                <SizeAdviceLine measured={size} />
              </div>
              <button
                type="button"
                className="mt-3 inline-flex min-h-[44px] items-center text-[13px] text-stone underline decoration-stone/50 underline-offset-4 hover:text-blue"
                onClick={() => {
                  saveScreenScale(null);
                  setStep("card");
                }}
              >
                Set the screen again
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** For a strip of paper: the length round the finger, typed in millimetres. */
export function StripMeasure() {
  const [text, setText] = useState("");
  const length = Number(text.replace(",", "."));
  const usable = Number.isFinite(length) && length >= 35 && length <= 80;
  return (
    <div>
      <label htmlFor="strip-length" className="label">
        Length of the strip in millimetres
      </label>
      <div className="mt-1.5 flex max-w-[220px] items-center gap-3">
        <input
          id="strip-length"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          maxLength={5}
          onChange={(event) => setText(event.target.value.replace(/[^\d.,]/g, ""))}
          aria-describedby="strip-help"
          className="input-base text-base"
        />
        <span aria-hidden="true" className="text-[15px] text-stone">
          mm
        </span>
      </div>
      <div className="mt-5" aria-live="polite">
        {usable ? (
          <SizeAdviceLine measured={sizeForCircumference(length)} />
        ) : (
          <p id="strip-help" className="text-[13px] leading-5 text-stone">
            {length > 0 && text.length > 1
              ? "That does not look like a finger. Most measure between 45 and 65 mm."
              : "Most fingers measure between 45 and 65 mm."}
          </p>
        )}
      </div>
    </div>
  );
}

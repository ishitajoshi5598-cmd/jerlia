import { useState } from "react";
import { ENGRAVING_MAX_LENGTH, validateEngravingInput } from "../lib/engraving";
import { formatPriceCents } from "../lib/format";
import { EngravingPreview } from "./EngravingPreview";

/** Engraving is off until the customer ticks it; the text box and preview follow. */
export function EngravingBox({
  value,
  onChange,
  priceCents,
  metal,
  plain = false,
}: {
  value: string;
  onChange: (value: string) => void;
  priceCents: number;
  metal: string;
  /** A line in the panel, without the tinted box. */
  plain?: boolean;
}) {
  const [ticked, setTicked] = useState(false);
  const wanted = ticked || value !== "";
  const text = validateEngravingInput(value);
  return (
    <div className={plain ? "border-y border-line py-2" : "rounded-lg bg-mist px-4 py-2"}>
      <label className="flex min-h-[48px] cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={wanted}
          onChange={(event) => {
            setTicked(event.target.checked);
            if (!event.target.checked) onChange("");
          }}
          className="h-5 w-5 shrink-0 accent-midnight"
        />
        <span className="text-[15px] font-medium leading-6 text-midnight">Add engraving</span>
        <span className="ml-auto text-[13px] leading-5 text-stone">
          {priceCents > 0 ? `+${formatPriceCents(priceCents)}` : "Optional"}
        </span>
      </label>
      {wanted ? (
        <div className="pb-3 pt-1">
          <label htmlFor="engraving-text" className="block text-[13px] leading-5 text-stone">
            Your words inside the band
          </label>
          <input
            id="engraving-text"
            type="text"
            value={value}
            maxLength={ENGRAVING_MAX_LENGTH}
            placeholder="A & J 2026"
            autoComplete="off"
            aria-invalid={text.invalid}
            aria-describedby="engraving-help"
            onChange={(event) => {
              setTicked(true);
              onChange(event.target.value);
            }}
            className="input-base mt-1 !bg-white"
          />
          <p
            id="engraving-help"
            className={`mt-2 text-[13px] leading-5 ${text.invalid ? "text-danger" : "text-stone"}`}
          >
            {text.invalid
              ? "Use letters, numbers, spaces and basic punctuation only."
              : `${value.length} of ${ENGRAVING_MAX_LENGTH} characters`}
          </p>
          {text.normalized && !text.invalid ? (
            <EngravingPreview text={text.trimmed} metal={metal} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

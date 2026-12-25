import { ENGRAVING_MAX_LENGTH, validateEngravingInput } from "../lib/engraving";
import { formatPriceCents } from "../lib/format";
import { EngravingPreview } from "./EngravingPreview";

/** A few words inside the band, with the price and a preview. */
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
  const text = validateEngravingInput(value);
  return (
    <div className={plain ? "border-y border-line py-4" : "rounded-lg bg-mist p-4"}>
      <div className="flex items-center gap-4">
        <label htmlFor="build-engraving" className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-6 text-midnight">
            Add engraving
          </span>
          <span className="block text-[13px] leading-5 text-stone">
            Your personal touch{priceCents > 0 ? `, +${formatPriceCents(priceCents)}` : ""}
          </span>
        </label>
        <input
          id="build-engraving"
          type="text"
          value={value}
          maxLength={ENGRAVING_MAX_LENGTH}
          placeholder="A & J 2026"
          autoComplete="off"
          aria-invalid={text.invalid}
          aria-describedby="build-engraving-help"
          onChange={(event) => onChange(event.target.value)}
          className={`input-base w-[52%] shrink-0 ${
            plain ? "!border-0 !border-b !bg-transparent !px-0" : "!bg-white"
          }`}
        />
      </div>
      <p
        id="build-engraving-help"
        className={text.invalid ? "mt-2 text-[13px] leading-5 text-danger" : "sr-only"}
      >
        {text.invalid
          ? "Use letters, numbers, spaces and basic punctuation only."
          : `Up to ${ENGRAVING_MAX_LENGTH} characters.`}
      </p>
      {text.normalized && !text.invalid ? (
        <EngravingPreview text={text.trimmed} metal={metal} />
      ) : null}
    </div>
  );
}

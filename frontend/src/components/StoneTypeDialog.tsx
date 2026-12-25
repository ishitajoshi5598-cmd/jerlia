import { ChoiceDialog } from "./ChoiceDialog";
import { stonePaths } from "../lib/stoneGeometry";
import type { StoneChoice } from "../lib/ringSteps";

const DRAWINGS: Record<string, { shape: string; width: number; length: number }> = {
  DIAMOND: { shape: "ROUND", width: 8, length: 8 },
  SAPPHIRE: { shape: "OVAL", width: 7, length: 9 },
  EMERALD: { shape: "EMERALD", width: 6.6, length: 9 },
  RUBY: { shape: "CUSHION", width: 8, length: 8 },
};

function StoneFigure({ stone }: { stone: string }) {
  const drawing = DRAWINGS[stone];
  const paths = drawing ? stonePaths(drawing.shape, drawing) : null;
  return (
    <svg
      width="56"
      height="56"
      viewBox="-5 -5 10 10"
      strokeLinejoin="round"
      aria-hidden="true"
      className="stroke-midnight"
      fill="none"
    >
      {paths ? (
        <>
          <path
            d={paths.outline}
            strokeWidth={0.2}
            style={{ fill: `var(--gem-${stone.toLowerCase()})` }}
          />
          <path d={paths.facets} strokeWidth={0.1} opacity={0.7} />
        </>
      ) : (
        <>
          <circle r="4" strokeWidth={0.2} />
          <circle r="3.1" strokeWidth={0.2} />
        </>
      )}
    </svg>
  );
}

/** Asks for the centre stone before the customer looks through the rings. */
export function StoneTypeDialog({
  choices,
  selected,
  onChoose,
  onClose,
}: {
  choices: StoneChoice[];
  selected: string;
  onChoose: (stone: string) => void;
  onClose: () => void;
}) {
  return (
    <ChoiceDialog
      title="Which centre stone would you like?"
      intro="We will show you the rings made with it. You can change this at any time."
      onClose={onClose}
    >
      <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        {choices.map((choice) => (
          <li key={choice.value}>
            <button
              type="button"
              aria-pressed={selected === choice.value}
              onClick={() => onChoose(choice.value)}
              className={`flex h-full w-full flex-col items-center border px-2 pb-4 pt-5 text-center transition-colors ${
                selected === choice.value
                  ? "border-blue bg-mist"
                  : "border-line bg-white hover:border-blue"
              }`}
            >
              <StoneFigure stone={choice.value} />
              <span className="mt-3 text-[15px] font-medium text-midnight">{choice.label}</span>
              <span className="mt-0.5 text-[13px] text-stone">
                {choice.count} {choice.count === 1 ? "ring" : "rings"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChoose("")} className="btn-secondary mt-5 w-full">
        Show me every ring
      </button>
    </ChoiceDialog>
  );
}

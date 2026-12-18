import { formatEngravingLine, formatOptionSnapshotLabel, type OrderOptionSnapshot } from "../lib/orderOptions";

type Props = {
  options: OrderOptionSnapshot[];
  engravingText?: string | null;
  className?: string;
};

/** Compact read-only list of chosen options and engraving for a cart/order line. */
export function LineOptions({ options, engravingText, className = "" }: Props) {
  const engraving = formatEngravingLine(engravingText);
  if (options.length === 0 && !engraving) return null;
  return (
    <div className={`mt-1 space-y-0.5 text-xs leading-5 text-ink-500 ${className}`}>
      {options.map((option) => (
        <p key={`${option.kind}-${option.value}`}>{formatOptionSnapshotLabel(option)}</p>
      ))}
      {engraving && <p>{engraving}</p>}
    </div>
  );
}

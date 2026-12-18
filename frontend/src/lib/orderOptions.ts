export type OrderOptionSnapshot = {
  kind: string;
  groupLabel: string | null;
  value: string;
  label: string;
  priceAdjustmentCents: number;
};

/** Parses order item option snapshots (JSON from the API) defensively. */
export function parseOrderOptions(value: unknown): OrderOptionSnapshot[] {
  if (!Array.isArray(value)) return [];
  const result: OrderOptionSnapshot[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    if (typeof raw.label !== "string" || typeof raw.kind !== "string") continue;
    result.push({
      kind: raw.kind,
      groupLabel: typeof raw.groupLabel === "string" ? raw.groupLabel : null,
      value: typeof raw.value === "string" ? raw.value : "",
      label: raw.label,
      priceAdjustmentCents: typeof raw.priceAdjustmentCents === "number" ? raw.priceAdjustmentCents : 0,
    });
  }
  return result;
}

export function formatOptionSnapshotLabel(option: OrderOptionSnapshot): string {
  return option.groupLabel ? `${option.groupLabel}: ${option.label}` : option.label;
}

export function formatEngravingLine(engravingText: string | null | undefined): string | null {
  if (!engravingText) return null;
  return `Engraving: “${engravingText}”`;
}

import type { Shape, StoneType } from "@prisma/client";

/** What a customer can choose for a centre stone. Prices live in StonePrice. */
export const STONE_CARATS = ["1ct", "1.5ct", "2ct", "2.5ct", "3ct", "3.5ct", "4ct"] as const;
export const STONE_COLOURS = ["D-F", "G-H", "I-J"] as const;
export const STONE_CLARITIES = ["VVS", "VS", "SI"] as const;

/** Every cut but toi et moi, which is two stones. */
export const STONE_SHAPES = [
  "ROUND",
  "OVAL",
  "PEAR",
  "EMERALD",
  "RADIANT",
  "MARQUISE",
  "CUSHION",
  "ELONGATED_CUSHION",
  "ELONGATED_HEXAGON",
  "PRINCESS",
  "ASSCHER",
] as const satisfies readonly Shape[];

const TYPE_LABELS: Record<StoneType, string> = {
  LAB_DIAMOND: "lab diamond",
  NATURAL_DIAMOND: "natural diamond",
  MOISSANITE: "moissanite",
};

export type StoneGrade = {
  type: StoneType;
  carat: string;
  /** Empty for moissanite, which is not graded like a diamond. */
  colour: string;
  clarity: string;
};
export type ChosenStone = StoneGrade & { shape: Shape };

export function isValidGrade(grade: StoneGrade): boolean {
  if (!(STONE_CARATS as readonly string[]).includes(grade.carat)) return false;
  if (grade.type === "MOISSANITE") return grade.colour === "" && grade.clarity === "";
  return (
    (STONE_COLOURS as readonly string[]).includes(grade.colour) &&
    (STONE_CLARITIES as readonly string[]).includes(grade.clarity)
  );
}

export function gradeKey(grade: StoneGrade): string {
  return [grade.type, grade.carat, grade.colour, grade.clarity].join("|");
}

export function stoneKey(stone: ChosenStone | null | undefined): string {
  return stone ? `${gradeKey(stone)}|${stone.shape}` : "";
}

/** For example "1.5ct oval lab diamond, G-H colour, VS clarity". */
export function describeStone(stone: ChosenStone): string {
  const shape = stone.shape.toLowerCase().replace(/_/g, " ");
  const name = `${stone.carat}${stone.type === "MOISSANITE" ? " size" : ""} ${shape} ${TYPE_LABELS[stone.type]}`;
  return stone.type === "MOISSANITE"
    ? name
    : `${name}, ${stone.colour} colour, ${stone.clarity} clarity`;
}

type SettingLike = {
  shape: Shape | null;
  settingShapes: Shape[];
  optionGroups: { kind: string; options: { value: string; enabled?: boolean }[] }[];
};

/** The cuts a setting is made for: those the owner ticked, or the ring's own. */
export function shapesForSetting(setting: SettingLike): Shape[] {
  if (setting.settingShapes.length > 0) return setting.settingShapes;
  return setting.shape ? [setting.shape] : [];
}

/** A setting limits the weight only when it lists its own. */
export function settingTakesCarat(setting: SettingLike, carat: string): boolean {
  const carats = setting.optionGroups
    .filter((group) => group.kind === "CARAT")
    .flatMap((group) => group.options)
    .filter((option) => option.enabled !== false);
  return carats.length === 0 || carats.some((option) => option.value === carat);
}

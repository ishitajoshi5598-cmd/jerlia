/**
 * Pure parsing and ordering rules for the raw demo ring photo folder.
 * No filesystem or database access lives here so it can be unit-tested.
 */

export type RawShape = {
  shape: string;
  label: string;
  slug: string;
};

/** Maps the source folder name to the Prisma Shape enum value, display label and slug part. */
export const RAW_SHAPES: Record<string, RawShape> = {
  Asscher: { shape: "ASSCHER", label: "Asscher", slug: "asscher" },
  Cushion: { shape: "CUSHION", label: "Cushion", slug: "cushion" },
  "Elongated Cushion": {
    shape: "ELONGATED_CUSHION",
    label: "Elongated Cushion",
    slug: "elongated-cushion",
  },
  "Elongated Hexagon": {
    shape: "ELONGATED_HEXAGON",
    label: "Elongated Hexagon",
    slug: "elongated-hexagon",
  },
  Emerald: { shape: "EMERALD", label: "Emerald", slug: "emerald" },
  Marquise: { shape: "MARQUISE", label: "Marquise", slug: "marquise" },
  Oval: { shape: "OVAL", label: "Oval", slug: "oval" },
  Pear: { shape: "PEAR", label: "Pear", slug: "pear" },
  Princess: { shape: "PRINCESS", label: "Princess", slug: "princess" },
  Radiant: { shape: "RADIANT", label: "Radiant", slug: "radiant" },
  Round: { shape: "ROUND", label: "Round", slug: "round" },
  "Toi et Moi (Pear + Emerald)": {
    shape: "TOI_ET_MOI",
    label: "Toi et Moi",
    slug: "toi-et-moi",
  },
};

export type RawRingFolder = {
  shape: RawShape;
  name: string;
  nameSlug: string;
  slug: string;
  productName: string;
};

export type RawPhotoView = "front" | "angled" | null;
export type RawPhotoSetting = "high" | "low" | null;

export type ParsedRawPhoto = {
  filename: string;
  view: RawPhotoView;
  setting: RawPhotoSetting;
  settingLabel: "high set" | "low set" | null;
  lifestyle: boolean;
};

const HIGH_SET_TOKEN = /(?:^|[-_])(?:HS|HIGH_SET|HIGHSET)(?:$|[-_])/i;
const LOW_SET_TOKEN = /(?:^|[-_])(?:LS|LOW_SET|LOWSET)(?:$|[-_])/i;

export function parseShapeFolder(folderName: string): RawShape {
  const shape = RAW_SHAPES[folderName];
  if (!shape) throw new Error(`Unknown raw ring shape folder: ${folderName}`);
  return shape;
}

/** Parses `ring-<name>-yellow-gold` into a display name, slug and product name. */
export function parseRingFolder(shapeFolderName: string, ringFolderName: string): RawRingFolder {
  const shape = parseShapeFolder(shapeFolderName);
  const match = /^ring-(.+)-yellow-gold$/i.exec(ringFolderName);
  if (!match) throw new Error(`Unexpected raw ring folder: ${ringFolderName}`);

  const nameSlug = match[1].toLowerCase();
  const name = nameSlug
    .split("-")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");

  return {
    shape,
    name,
    nameSlug,
    slug: `demo-raw-${nameSlug}-${shape.slug}`,
    productName: `DEMO – ${name} ${shape.label} Ring`,
  };
}

/** Parses front/angled, high/low set and lifestyle markers from a photo filename. */
export function parseRawPhoto(filename: string): ParsedRawPhoto {
  const lifestyle = /lifestyle/i.test(filename);

  let view: RawPhotoView;
  if (/_FP_/i.test(filename)) view = "front";
  else if (/_PP_/i.test(filename)) view = "angled";
  else if (lifestyle && /front/i.test(filename)) view = "front";
  else if (lifestyle && /angle/i.test(filename)) view = "angled";
  else view = null;

  let setting: RawPhotoSetting = null;
  if (HIGH_SET_TOKEN.test(filename)) setting = "high";
  else if (LOW_SET_TOKEN.test(filename)) setting = "low";

  return {
    filename,
    view,
    setting,
    settingLabel: setting ? `${setting} set` : null,
    lifestyle,
  };
}

/**
 * Orders photos: high set (or unlabelled) before low set, lifestyle last;
 * within each group front view before angled view, then filename order.
 * Returns a new array and never mutates its input.
 */
export function sortRawPhotos(photos: ParsedRawPhoto[]): ParsedRawPhoto[] {
  const rank = (photo: ParsedRawPhoto): number => {
    const group =
      photo.lifestyle ? 2 : photo.setting === "low" ? 1 : 0;
    const view = photo.view === "front" ? 0 : photo.view === "angled" ? 1 : 2;
    return group * 10 + view;
  };

  return [...photos].sort((a, b) => {
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return a.filename.localeCompare(b.filename);
  });
}

/** Builds the gallery alt text for a parsed photo. */
export function rawPhotoAltText(ring: RawRingFolder, photo: ParsedRawPhoto): string {
  const base = `${ring.name} ${ring.shape.label.toLowerCase()} ring`;
  if (photo.lifestyle) return base;

  const viewLabel = photo.view === "front" ? "front view" : photo.view === "angled" ? "angled view" : "view";
  return `${base} in yellow gold, ${viewLabel}${photo.settingLabel ? `, ${photo.settingLabel}` : ""}`;
}

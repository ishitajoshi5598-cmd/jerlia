import { Prisma, Style, type HomeSettings } from "@prisma/client";
import { prisma } from "./prisma";

export type StyleTileSetting = {
  style: Style;
  name: string;
  imageUrl: string | null;
};

export const STYLE_TILE_ORDER: Style[] = ["SOLITAIRE", "HALO", "VINTAGE", "BAND", "STACKABLE"];

export const DEFAULT_STYLE_TILES: StyleTileSetting[] = [
  { style: "SOLITAIRE", name: "Solitaire", imageUrl: null },
  { style: "HALO", name: "Halo", imageUrl: null },
  { style: "VINTAGE", name: "Vintage", imageUrl: null },
  { style: "BAND", name: "Band", imageUrl: null },
  { style: "STACKABLE", name: "Stackable", imageUrl: null },
];

export type GalleryTileSetting = {
  id: string;
  imageUrl: string | null;
  linkUrl: string | null;
  label: string | null;
  enabled: boolean;
};

export const MAX_GALLERY_TILES = 4;

export type HomeSettingsContent = Omit<
  HomeSettings,
  "id" | "styleTiles" | "galleryTiles" | "createdAt" | "updatedAt"
> & {
  styleTiles: StyleTileSetting[];
  galleryTiles: GalleryTileSetting[];
};

export const HOME_SETTINGS_DEFAULTS: HomeSettingsContent = {
  announcementEnabled: true,
  announcementText: "Insured shipping to the USA · Duties included at checkout",
  announcementLinkLabel: null,
  announcementLinkUrl: null,
  heroImageUrl: null,
  heroVideoUrl: null,
  heroPosterUrl: null,
  heroImageFocusX: "center",
  heroImageFocusY: "center",
  heroLabel: "Jerlia fine rings",
  heroHeadline: "Rings made to be kept",
  heroLine:
    "Quietly elegant rings in precious metals and considered stones — made for everyday wear, and for keeping.",
  heroPrimaryCtaLabel: "Shop rings",
  heroSecondaryCtaLabel: "Find your size",
  statementLead: "Jewellery should feel personal,",
  statementItalic: "not performative.",
  statementBody:
    "Every Jerlia ring is designed with intention — a considered setting, a stone with depth, and a band shaped to be worn every day. Handcrafted in India and made to be kept.",
  styleTiles: DEFAULT_STYLE_TILES,
  galleryTiles: [],
  craftImageUrl: null,
  craftLabel: "Craftsmanship",
  craftHeadline: "The art of the setting",
  craftParagraphOne:
    "Every ring begins with a sketch — proportion, setting and stone considered together so the piece sits comfortably and looks right from every angle.",
  craftParagraphTwo:
    "Our artisans set each stone by hand, finishing every surface with care. The result is a ring that feels considered in the hand and made to be worn for years.",
  craftCtaLabel: "Learn more",
  valuesImageUrl: null,
  valuesHeadline: "Made with care, shipped with confidence",
  valuesItemOne: "Handcrafted in India",
  valuesItemTwo: "Insured shipping to the USA",
  valuesItemThree: "Duties included at checkout",
  aboutTitle: "About Jerlia",
  aboutDraft:
    "Jerlia was founded on a simple belief: fine jewellery should feel personal, considered and made to last. Each ring is designed in-house and handcrafted in India by artisans who care about every setting, surface and stone.\n\nWe work in precious metals and thoughtfully chosen stones, making pieces meant for everyday wear and for keeping. Our collections are released slowly, with attention to proportion, comfort and detail.\n\nThis page is a working draft and will be expanded as our story grows.",
};

export function parseStyleTiles(value: Prisma.JsonValue): StyleTileSetting[] {
  if (!Array.isArray(value)) return DEFAULT_STYLE_TILES;
  const tiles: StyleTileSetting[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const style = record.style;
    const name = record.name;
    const imageUrl = record.imageUrl;
    if (typeof style !== "string" || !STYLE_TILE_ORDER.includes(style as Style)) continue;
    if (seen.has(style)) continue;
    if (typeof name !== "string" || name.trim().length === 0) continue;
    if (imageUrl !== null && typeof imageUrl !== "string") continue;
    seen.add(style);
    tiles.push({
      style: style as Style,
      name: name.trim(),
      imageUrl: imageUrl && imageUrl.trim().length > 0 ? imageUrl.trim() : null,
    });
  }

  return tiles.length >= 4 ? tiles : DEFAULT_STYLE_TILES;
}

export function parseGalleryTiles(value: Prisma.JsonValue): GalleryTileSetting[] {
  if (!Array.isArray(value)) return [];
  const tiles: GalleryTileSetting[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    if (!id || seen.has(id)) continue;
    const imageUrl =
      typeof record.imageUrl === "string" && record.imageUrl.trim().length > 0
        ? record.imageUrl.trim()
        : null;
    const linkUrl =
      typeof record.linkUrl === "string" && record.linkUrl.trim().length > 0
        ? record.linkUrl.trim()
        : null;
    const label =
      typeof record.label === "string" && record.label.trim().length > 0
        ? record.label.trim()
        : null;
    if (tiles.length >= MAX_GALLERY_TILES) break;
    seen.add(id);
    tiles.push({
      id,
      imageUrl,
      linkUrl,
      label,
      enabled: record.enabled !== false,
    });
  }

  return tiles;
}

export async function getHomeSettings(): Promise<HomeSettings> {
  return prisma.homeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      ...HOME_SETTINGS_DEFAULTS,
      styleTiles: HOME_SETTINGS_DEFAULTS.styleTiles as unknown as Prisma.InputJsonValue,
      galleryTiles: HOME_SETTINGS_DEFAULTS.galleryTiles as unknown as Prisma.InputJsonValue,
    },
  });
}

export function serializeHomeSettings(row: HomeSettings): HomeSettingsContent & { updatedAt: string } {
  return {
    announcementEnabled: row.announcementEnabled,
    announcementText: row.announcementText,
    announcementLinkLabel: row.announcementLinkLabel,
    announcementLinkUrl: row.announcementLinkUrl,
    heroImageUrl: row.heroImageUrl,
    heroVideoUrl: row.heroVideoUrl,
    heroPosterUrl: row.heroPosterUrl,
    heroImageFocusX: row.heroImageFocusX,
    heroImageFocusY: row.heroImageFocusY,
    heroLabel: row.heroLabel,
    heroHeadline: row.heroHeadline,
    heroLine: row.heroLine,
    heroPrimaryCtaLabel: row.heroPrimaryCtaLabel,
    heroSecondaryCtaLabel: row.heroSecondaryCtaLabel,
    statementLead: row.statementLead,
    statementItalic: row.statementItalic,
    statementBody: row.statementBody,
    styleTiles: parseStyleTiles(row.styleTiles),
    galleryTiles: parseGalleryTiles(row.galleryTiles),
    craftImageUrl: row.craftImageUrl,
    craftLabel: row.craftLabel,
    craftHeadline: row.craftHeadline,
    craftParagraphOne: row.craftParagraphOne,
    craftParagraphTwo: row.craftParagraphTwo,
    craftCtaLabel: row.craftCtaLabel,
    valuesImageUrl: row.valuesImageUrl,
    valuesHeadline: row.valuesHeadline,
    valuesItemOne: row.valuesItemOne,
    valuesItemTwo: row.valuesItemTwo,
    valuesItemThree: row.valuesItemThree,
    aboutTitle: row.aboutTitle,
    aboutDraft: row.aboutDraft,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type HomeSettingsUpdate = Partial<HomeSettingsContent>;

export async function updateHomeSettings(input: HomeSettingsUpdate): Promise<HomeSettings> {
  await getHomeSettings();
  const data: Prisma.HomeSettingsUpdateInput = {};
  const textKeys = [
    "announcementEnabled",
    "announcementText",
    "announcementLinkLabel",
    "announcementLinkUrl",
    "heroImageUrl",
    "heroVideoUrl",
    "heroPosterUrl",
    "heroImageFocusX",
    "heroImageFocusY",
    "heroLabel",
    "heroHeadline",
    "heroLine",
    "heroPrimaryCtaLabel",
    "heroSecondaryCtaLabel",
    "statementLead",
    "statementItalic",
    "statementBody",
    "craftImageUrl",
    "craftLabel",
    "craftHeadline",
    "craftParagraphOne",
    "craftParagraphTwo",
    "craftCtaLabel",
    "valuesImageUrl",
    "valuesHeadline",
    "valuesItemOne",
    "valuesItemTwo",
    "valuesItemThree",
    "aboutTitle",
    "aboutDraft",
  ] as const;

  for (const key of textKeys) {
    if (input[key] !== undefined) {
      (data as Record<string, unknown>)[key] = input[key];
    }
  }
  if (input.styleTiles !== undefined) {
    data.styleTiles = input.styleTiles as unknown as Prisma.InputJsonValue;
  }
  if (input.galleryTiles !== undefined) {
    data.galleryTiles = input.galleryTiles as unknown as Prisma.InputJsonValue;
  }

  return prisma.homeSettings.update({ where: { id: 1 }, data });
}

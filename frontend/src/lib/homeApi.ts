import { API_BASE } from "./apiBase";

export type StyleValue = "SOLITAIRE" | "HALO" | "VINTAGE" | "BAND" | "STACKABLE";

export type StyleTileSetting = {
  style: StyleValue;
  name: string;
  imageUrl: string | null;
};

export type GalleryTileSetting = {
  id: string;
  imageUrl: string | null;
  linkUrl: string | null;
  label: string | null;
  enabled: boolean;
};

export type HeroImageFocusX = "left" | "center" | "right";
export type HeroImageFocusY = "top" | "center" | "bottom";

export type HomeSettings = {
  announcementEnabled: boolean;
  announcementText: string;
  announcementLinkLabel: string | null;
  announcementLinkUrl: string | null;
  heroImageUrl: string | null;
  heroVideoUrl: string | null;
  heroPosterUrl: string | null;
  heroImageFocusX: HeroImageFocusX;
  heroImageFocusY: HeroImageFocusY;
  heroLabel: string;
  heroHeadline: string;
  heroLine: string;
  heroPrimaryCtaLabel: string;
  heroSecondaryCtaLabel: string;
  statementLead: string;
  statementItalic: string;
  statementBody: string;
  styleTiles: StyleTileSetting[];
  galleryTiles: GalleryTileSetting[];
  craftImageUrl: string | null;
  craftLabel: string;
  craftHeadline: string;
  craftParagraphOne: string;
  craftParagraphTwo: string;
  craftCtaLabel: string;
  valuesImageUrl: string | null;
  valuesHeadline: string;
  valuesItemOne: string;
  valuesItemTwo: string;
  valuesItemThree: string;
  aboutTitle: string;
  aboutDraft: string;
  updatedAt?: string;
};

export type PublicReview = {
  id: number;
  name: string;
  city: string | null;
  rating: number;
  text: string;
  createdAt: string;
};

export type HomeContent = {
  settings: HomeSettings;
  reviews: PublicReview[];
};

export type AboutPageContent = {
  title: string;
  content: string;
  updatedAt?: string;
};

export const DEFAULT_HOME_SETTINGS: HomeSettings = {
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
  styleTiles: [
    { style: "SOLITAIRE", name: "Solitaire", imageUrl: null },
    { style: "HALO", name: "Halo", imageUrl: null },
    { style: "VINTAGE", name: "Vintage", imageUrl: null },
    { style: "BAND", name: "Band", imageUrl: null },
    { style: "STACKABLE", name: "Stackable", imageUrl: null },
  ],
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

export const DEFAULT_HOME_CONTENT: HomeContent = {
  settings: DEFAULT_HOME_SETTINGS,
  reviews: [],
};

export const DEFAULT_ABOUT_PAGE: AboutPageContent = {
  title: DEFAULT_HOME_SETTINGS.aboutTitle,
  content: DEFAULT_HOME_SETTINGS.aboutDraft,
};

const STYLE_VALUES: StyleValue[] = ["SOLITAIRE", "HALO", "VINTAGE", "BAND", "STACKABLE"];
const HERO_FOCUS_X_VALUES: HeroImageFocusX[] = ["left", "center", "right"];
const HERO_FOCUS_Y_VALUES: HeroImageFocusY[] = ["top", "center", "bottom"];

function normalizeFocusValue<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return typeof value === "string" && (allowed as string[]).includes(value) ? (value as T) : fallback;
}

function normalizeStyleTiles(value: unknown): StyleTileSetting[] {
  if (!Array.isArray(value)) return DEFAULT_HOME_SETTINGS.styleTiles;
  const tiles: StyleTileSetting[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const style = record.style;
    const name = record.name;
    const imageUrl = record.imageUrl;
    if (typeof style !== "string" || !STYLE_VALUES.includes(style as StyleValue)) continue;
    if (typeof name !== "string" || !name.trim() || seen.has(style)) continue;
    seen.add(style);
    tiles.push({
      style: style as StyleValue,
      name: name.trim(),
      imageUrl: typeof imageUrl === "string" && imageUrl.trim() ? imageUrl.trim() : null,
    });
  }
  return tiles.length >= 4 ? tiles : DEFAULT_HOME_SETTINGS.styleTiles;
}

function normalizeGalleryTiles(value: unknown): GalleryTileSetting[] {
  if (!Array.isArray(value)) return [];
  const tiles: GalleryTileSetting[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    if (!id || seen.has(id) || tiles.length >= 4) continue;
    const imageUrl = record.imageUrl;
    const linkUrl = record.linkUrl;
    const label = record.label;
    seen.add(id);
    tiles.push({
      id,
      imageUrl: typeof imageUrl === "string" && imageUrl.trim() ? imageUrl.trim() : null,
      linkUrl: typeof linkUrl === "string" && linkUrl.trim() ? linkUrl.trim() : null,
      label: typeof label === "string" && label.trim() ? label.trim() : null,
      enabled: record.enabled !== false,
    });
  }
  return tiles;
}

function normalizeSettings(value: unknown): HomeSettings {
  if (!value || typeof value !== "object") return DEFAULT_HOME_SETTINGS;
  const record = value as Record<string, unknown>;
  const merged = { ...DEFAULT_HOME_SETTINGS } as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_HOME_SETTINGS)) {
    if (
      key === "styleTiles" ||
      key === "galleryTiles" ||
      key === "heroImageFocusX" ||
      key === "heroImageFocusY"
    ) {
      continue;
    }
    if (record[key] !== undefined) merged[key] = record[key];
  }
  merged.styleTiles = normalizeStyleTiles(record.styleTiles);
  merged.galleryTiles = normalizeGalleryTiles(record.galleryTiles);
  merged.heroImageFocusX = normalizeFocusValue(
    record.heroImageFocusX,
    HERO_FOCUS_X_VALUES,
    DEFAULT_HOME_SETTINGS.heroImageFocusX
  );
  merged.heroImageFocusY = normalizeFocusValue(
    record.heroImageFocusY,
    HERO_FOCUS_Y_VALUES,
    DEFAULT_HOME_SETTINGS.heroImageFocusY
  );
  return merged as unknown as HomeSettings;
}

export async function fetchHomeContent(): Promise<HomeContent> {
  const res = await fetch(`${API_BASE}/api/home`);
  if (!res.ok) throw new Error("Unable to load home page content.");
  const data = (await res.json()) as { settings?: unknown; reviews?: unknown };
  const reviews = Array.isArray(data.reviews)
    ? (data.reviews as PublicReview[]).filter(
        (review) =>
          review &&
          typeof review.id === "number" &&
          typeof review.name === "string" &&
          typeof review.text === "string" &&
          typeof review.rating === "number"
      )
    : [];
  return { settings: normalizeSettings(data.settings), reviews };
}

export async function fetchAboutPage(): Promise<AboutPageContent> {
  const res = await fetch(`${API_BASE}/api/about`);
  if (!res.ok) throw new Error("Unable to load the about page.");
  const data = (await res.json()) as { page?: { title?: unknown; content?: unknown; updatedAt?: unknown } };
  const page = data.page ?? {};
  return {
    title: typeof page.title === "string" && page.title.trim() ? page.title : DEFAULT_ABOUT_PAGE.title,
    content:
      typeof page.content === "string" && page.content.trim() ? page.content : DEFAULT_ABOUT_PAGE.content,
    updatedAt: typeof page.updatedAt === "string" ? page.updatedAt : undefined,
  };
}

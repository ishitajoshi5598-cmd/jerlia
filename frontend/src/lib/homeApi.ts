import { API_BASE } from "./apiBase";
import { SHAPE_OPTIONS } from "./catalog";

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

export type BudgetTile = {
  id: string;
  label: string;
  minPriceCents: number | null;
  maxPriceCents: number | null;
};

export type PublicBudgetTile = BudgetTile & {
  count: number;
  href: string;
};

export type GiftGuideLink = {
  id: string;
  title: string;
  text: string;
  url: string;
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
  createRingLabel: string;
  createRingHeading: string;
  createRingCtaLabel: string;
  styleTiles: StyleTileSetting[];
  galleryTiles: GalleryTileSetting[];
  budgetTiles: BudgetTile[];
  craftImageUrl: string | null;
  craftLabel: string;
  craftHeadline: string;
  craftParagraphOne: string;
  craftParagraphTwo: string;
  craftCtaLabel: string;
  journeyPromiseEnabled: boolean;
  valuesImageUrl: string | null;
  valuesHeadline: string;
  valuesItemOne: string;
  valuesItemTwo: string;
  valuesItemThree: string;
  engravingEnabled: boolean;
  engravingLabel: string;
  engravingHeading: string;
  engravingLine: string;
  engravingCtaLabel: string;
  giftGuideImageUrl: string | null;
  giftGuideLabel: string;
  giftGuideHeading: string;
  giftGuideLinks: GiftGuideLink[];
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
  budgetTiles: PublicBudgetTile[];
  builderShapes: string[];
};

export type AboutPageContent = {
  title: string;
  content: string;
  updatedAt?: string;
};

export const DEFAULT_BUDGET_TILES: BudgetTile[] = [
  { id: "under-1500", label: "Under $1,500", minPriceCents: null, maxPriceCents: 150000 },
  { id: "1500-2500", label: "$1,500 – $2,500", minPriceCents: 150000, maxPriceCents: 250000 },
  { id: "2500-plus", label: "$2,500 & above", minPriceCents: 250000, maxPriceCents: null },
];

export const DEFAULT_GIFT_GUIDE_LINKS: GiftGuideLink[] = [
  {
    id: "proposal",
    title: "The proposal",
    text: "A ring for the question you have been waiting to ask.",
    url: "/rings?style=SOLITAIRE",
  },
  {
    id: "anniversary",
    title: "An anniversary",
    text: "Mark the years with something made to be kept.",
    url: "/rings?stone=DIAMOND",
  },
  {
    id: "just-because",
    title: "Just because",
    text: "For the days that deserve a little more sparkle.",
    url: "/rings?style=HALO",
  },
];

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
  createRingLabel: "CREATE YOUR RING",
  createRingHeading: "Three choices. One ring that's yours.",
  createRingCtaLabel: "SEE YOUR RINGS",
  styleTiles: [
    { style: "SOLITAIRE", name: "Solitaire", imageUrl: null },
    { style: "HALO", name: "Halo", imageUrl: null },
    { style: "VINTAGE", name: "Vintage", imageUrl: null },
    { style: "BAND", name: "Band", imageUrl: null },
    { style: "STACKABLE", name: "Stackable", imageUrl: null },
  ],
  galleryTiles: [],
  budgetTiles: DEFAULT_BUDGET_TILES,
  craftImageUrl: null,
  craftLabel: "Craftsmanship",
  craftHeadline: "The art of the setting",
  craftParagraphOne:
    "Every ring begins with a sketch — proportion, setting and stone considered together so the piece sits comfortably and looks right from every angle.",
  craftParagraphTwo:
    "Our artisans set each stone by hand, finishing every surface with care. The result is a ring that feels considered in the hand and made to be worn for years.",
  craftCtaLabel: "Learn more",
  journeyPromiseEnabled: true,
  valuesImageUrl: null,
  valuesHeadline: "Made with care, shipped with confidence",
  valuesItemOne: "Handcrafted in India",
  valuesItemTwo: "Insured shipping to the USA",
  valuesItemThree: "Duties included at checkout",
  engravingEnabled: true,
  engravingLabel: "ENGRAVING",
  engravingHeading: "Engrave a name, a date, a promise.",
  engravingLine: "A few words inside the band, finished by hand — yours alone.",
  engravingCtaLabel: "SHOP ENGRAVABLE RINGS",
  giftGuideImageUrl: null,
  giftGuideLabel: "GIFT GUIDE",
  giftGuideHeading: "For the moments that matter",
  giftGuideLinks: DEFAULT_GIFT_GUIDE_LINKS,
  aboutTitle: "About Jerlia",
  aboutDraft:
    "Jerlia was founded on a simple belief: fine jewellery should feel personal, considered and made to last. Each ring is designed in-house and handcrafted in India by artisans who care about every setting, surface and stone.\n\nWe work in precious metals and thoughtfully chosen stones, making pieces meant for everyday wear and for keeping. Our collections are released slowly, with attention to proportion, comfort and detail.\n\nThis page is a working draft and will be expanded as our story grows.",
};

export const DEFAULT_HOME_CONTENT: HomeContent = {
  settings: DEFAULT_HOME_SETTINGS,
  reviews: [],
  budgetTiles: [],
  builderShapes: [],
};

export const DEFAULT_ABOUT_PAGE: AboutPageContent = {
  title: DEFAULT_HOME_SETTINGS.aboutTitle,
  content: DEFAULT_HOME_SETTINGS.aboutDraft,
};

const STYLE_VALUES: StyleValue[] = ["SOLITAIRE", "HALO", "VINTAGE", "BAND", "STACKABLE"];
const SHAPE_VALUES = SHAPE_OPTIONS.map((option) => option.value) as string[];
const HERO_FOCUS_X_VALUES: HeroImageFocusX[] = ["left", "center", "right"];
const HERO_FOCUS_Y_VALUES: HeroImageFocusY[] = ["top", "center", "bottom"];
const ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const LINK_URL_PATTERN = /^(?:\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;
const MAX_PRICE_CENTS = 10_000_000_000;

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

function isValidPriceBound(value: unknown, allowZero: boolean): value is number | null {
  if (value === null) return true;
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= (allowZero ? 0 : 1) &&
    value <= MAX_PRICE_CENTS
  );
}

function cloneDefaultBudgetTiles(): BudgetTile[] {
  return DEFAULT_BUDGET_TILES.map((tile) => ({ ...tile }));
}

function cloneDefaultGiftGuideLinks(): GiftGuideLink[] {
  return DEFAULT_GIFT_GUIDE_LINKS.map((link) => ({ ...link }));
}

function normalizeBudgetTiles(value: unknown): BudgetTile[] {
  if (!Array.isArray(value) || value.length !== DEFAULT_BUDGET_TILES.length) {
    return cloneDefaultBudgetTiles();
  }
  const tiles: BudgetTile[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") return cloneDefaultBudgetTiles();
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const label = typeof record.label === "string" ? record.label.trim() : "";
    const minPriceCents = record.minPriceCents;
    const maxPriceCents = record.maxPriceCents;
    if (!id || id.length > 64 || !ID_PATTERN.test(id) || seen.has(id)) {
      return cloneDefaultBudgetTiles();
    }
    if (!label || label.length > 60) return cloneDefaultBudgetTiles();
    if (!isValidPriceBound(minPriceCents, true) || !isValidPriceBound(maxPriceCents, false)) {
      return cloneDefaultBudgetTiles();
    }
    if (minPriceCents === null && maxPriceCents === null) return cloneDefaultBudgetTiles();
    if (minPriceCents !== null && maxPriceCents !== null && minPriceCents >= maxPriceCents) {
      return cloneDefaultBudgetTiles();
    }
    seen.add(id);
    tiles.push({ id, label, minPriceCents, maxPriceCents });
  }
  return tiles;
}

function normalizeGiftGuideLinks(value: unknown): GiftGuideLink[] {
  if (!Array.isArray(value) || value.length !== DEFAULT_GIFT_GUIDE_LINKS.length) {
    return cloneDefaultGiftGuideLinks();
  }
  const links: GiftGuideLink[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") return cloneDefaultGiftGuideLinks();
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const title = typeof record.title === "string" ? record.title.trim() : "";
    const text = typeof record.text === "string" ? record.text.trim() : "";
    const url = typeof record.url === "string" ? record.url.trim() : "";
    if (!id || id.length > 64 || !ID_PATTERN.test(id) || seen.has(id)) {
      return cloneDefaultGiftGuideLinks();
    }
    if (!title || title.length > 60 || !text || text.length > 160) {
      return cloneDefaultGiftGuideLinks();
    }
    if (!url || url.length > 300 || !LINK_URL_PATTERN.test(url)) {
      return cloneDefaultGiftGuideLinks();
    }
    seen.add(id);
    links.push({ id, title, text, url });
  }
  return links;
}

function normalizeSettings(value: unknown): HomeSettings {
  if (!value || typeof value !== "object") return DEFAULT_HOME_SETTINGS;
  const record = value as Record<string, unknown>;
  const merged = { ...DEFAULT_HOME_SETTINGS } as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_HOME_SETTINGS)) {
    if (
      key === "styleTiles" ||
      key === "galleryTiles" ||
      key === "budgetTiles" ||
      key === "giftGuideLinks" ||
      key === "heroImageFocusX" ||
      key === "heroImageFocusY"
    ) {
      continue;
    }
    if (record[key] === undefined) continue;
    if (
      (key === "journeyPromiseEnabled" || key === "engravingEnabled") &&
      typeof record[key] !== "boolean"
    ) {
      continue;
    }
    merged[key] = record[key];
  }
  merged.styleTiles = normalizeStyleTiles(record.styleTiles);
  merged.galleryTiles = normalizeGalleryTiles(record.galleryTiles);
  merged.budgetTiles = normalizeBudgetTiles(record.budgetTiles);
  merged.giftGuideLinks = normalizeGiftGuideLinks(record.giftGuideLinks);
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

function normalizePublicBudgetTiles(value: unknown): PublicBudgetTile[] {
  if (!Array.isArray(value)) return [];
  const tiles: PublicBudgetTile[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const label = typeof record.label === "string" ? record.label.trim() : "";
    const count = record.count;
    const href = record.href;
    const minPriceCents = record.minPriceCents;
    const maxPriceCents = record.maxPriceCents;
    if (!id || seen.has(id) || !label) continue;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1) continue;
    if (typeof href !== "string" || !href.startsWith("/rings")) continue;
    if (!isValidPriceBound(minPriceCents, true) || !isValidPriceBound(maxPriceCents, false)) continue;
    if (minPriceCents === null && maxPriceCents === null) continue;
    if (minPriceCents !== null && maxPriceCents !== null && minPriceCents >= maxPriceCents) continue;
    seen.add(id);
    tiles.push({ id, label, minPriceCents, maxPriceCents, count, href });
  }
  return tiles.slice(0, 3);
}

function normalizeBuilderShapes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const shapes: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || !SHAPE_VALUES.includes(item) || seen.has(item)) continue;
    seen.add(item);
    shapes.push(item);
  }
  return shapes;
}

export async function fetchHomeContent(): Promise<HomeContent> {
  const res = await fetch(`${API_BASE}/api/home`);
  if (!res.ok) throw new Error("Unable to load home page content.");
  const data = (await res.json()) as {
    settings?: unknown;
    reviews?: unknown;
    budgetTiles?: unknown;
    builderShapes?: unknown;
  };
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
  return {
    settings: normalizeSettings(data.settings),
    reviews,
    budgetTiles: normalizePublicBudgetTiles(data.budgetTiles),
    builderShapes: normalizeBuilderShapes(data.builderShapes),
  };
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

import { Prisma, Style, type HomeSettings } from "@prisma/client";
import {
  DEFAULT_ANNOUNCEMENT_MESSAGES,
  DEFAULT_FAQS,
  DEFAULT_HERO_SLIDES,
  DEFAULT_JERLIA_WAY,
  DEFAULT_PRODUCT_TABS,
  DEFAULT_SIGNATURE,
  DEFAULT_TRUST_ITEMS,
  parseAnnouncementMessages,
  parseFaqs,
  parseHeroSlides,
  parseJerliaWay,
  parseMomentsMosaic,
  parseProductTabs,
  parseTrustItems,
  type AnnouncementMessage,
  type FaqItem,
  type HeroSlide,
  type JerliaWayStep,
  type MomentPhoto,
  type ProductTab,
} from "./homeContent";
import {
  DEFAULT_BUDGET_TILES,
  DEFAULT_GIFT_GUIDE_LINKS,
  parseBudgetTiles,
  parseGiftGuideLinks,
  type BudgetTile,
  type GiftGuideLink,
} from "./homeSections";
import { prisma } from "./prisma";

export type StyleTileSetting = {
  style: Style;
  name: string;
  imageUrl: string | null;
};

export const STYLE_TILE_ORDER: Style[] = ["SOLITAIRE", "HALO", "VINTAGE", "BAND", "STACKABLE"];

export const DEFAULT_STYLE_TILES: StyleTileSetting[] = [
  {
    style: "SOLITAIRE",
    name: "Solitaire",
    imageUrl: "/uploads/mxsgbk4u-47cff40c34cfb139d27cbfbdf7388b99.jpg",
  },
  {
    style: "HALO",
    name: "Halo",
    imageUrl: "/uploads/mxsgbk30-ca5d5dc65650416139dce1a631d76cd1.jpg",
  },
  {
    style: "VINTAGE",
    name: "Vintage",
    imageUrl: "/uploads/mxsgbk9a-f2a7b9f9582265072268b94a62aea65a.jpg",
  },
  {
    style: "BAND",
    name: "Band",
    imageUrl: "/uploads/mxsgbkju-0932a45ae0a7e829c1d6a8beae94492f.jpg",
  },
  {
    style: "STACKABLE",
    name: "Stackable",
    imageUrl: "/uploads/mxsgbkbj-6bfea779cf2eeff781f9b36687f876da.jpg",
  },
];

export const DEFAULT_BADGE_TEXT = "MADE TO ORDER • HANDCRAFTED • INSURED TO THE USA •";
export const DEFAULT_QUOTE_TEXT = "Some things are meant to be kept.";
export const DEFAULT_QUOTE_IMAGE_URL =
  "/uploads/mxsgb962-b58a67f584fd8cfd4c44445ccc17e38f.jpg";
export const DEFAULT_NEWSLETTER_IMAGE_URL =
  "/uploads/mxsgbk4u-47cff40c34cfb139d27cbfbdf7388b99.jpg";
export const DEFAULT_GIFT_GUIDE_IMAGE_URL =
  "/uploads/mxsgbjuu-c223f02ab327920795bc3452b7081456.jpg";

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
  | "id"
  | "styleTiles"
  | "galleryTiles"
  | "budgetTiles"
  | "giftGuideLinks"
  | "announcementMessages"
  | "heroSlides"
  | "trustItems"
  | "productTabs"
  | "momentsMosaic"
  | "jerliaWay"
  | "faqs"
  | "createdAt"
  | "updatedAt"
> & {
  styleTiles: StyleTileSetting[];
  galleryTiles: GalleryTileSetting[];
  budgetTiles: BudgetTile[];
  giftGuideLinks: GiftGuideLink[];
  announcementMessages: AnnouncementMessage[];
  heroSlides: HeroSlide[];
  trustItems: string[];
  productTabs: ProductTab[];
  momentsMosaic: MomentPhoto[];
  jerliaWay: JerliaWayStep[];
  faqs: FaqItem[];
};

export const HOME_SETTINGS_DEFAULTS: HomeSettingsContent = {
  announcementMessages: DEFAULT_ANNOUNCEMENT_MESSAGES,
  heroSlides: DEFAULT_HERO_SLIDES,
  trustItems: DEFAULT_TRUST_ITEMS,
  signatureProductId: DEFAULT_SIGNATURE.signatureProductId,
  signatureImageUrl: DEFAULT_SIGNATURE.signatureImageUrl,
  signatureLabel: DEFAULT_SIGNATURE.signatureLabel,
  signatureStory: DEFAULT_SIGNATURE.signatureStory,
  signatureCtaLabel: DEFAULT_SIGNATURE.signatureCtaLabel,
  productTabs: DEFAULT_PRODUCT_TABS,
  momentsMosaic: [],
  jerliaWay: DEFAULT_JERLIA_WAY,
  faqs: DEFAULT_FAQS,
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
  heroHeadline: "Heirlooms, begun today.",
  heroLine:
    "Fine rings in precious metals and considered stones, made to order and kept for a lifetime.",
  heroPrimaryCtaLabel: "Shop rings",
  heroSecondaryCtaLabel: "Find your shape",
  badgeText: DEFAULT_BADGE_TEXT,
  quoteImageUrl: DEFAULT_QUOTE_IMAGE_URL,
  quoteText: DEFAULT_QUOTE_TEXT,
  newsletterImageUrl: DEFAULT_NEWSLETTER_IMAGE_URL,
  statementLead: "Jewellery should feel personal,",
  statementItalic: "not performative.",
  statementBody:
    "Every Jerlia ring is designed with intention — a considered setting, a stone with depth, and a band shaped to be worn every day. Handcrafted in India and made to be kept.",
  createRingLabel: "CREATE YOUR RING",
  createRingHeading: "Three choices. One ring that's yours.",
  createRingCtaLabel: "SEE YOUR RINGS",
  styleTiles: DEFAULT_STYLE_TILES,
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
  engravingHeading: "A few words, kept close.",
  engravingLine: "Add a name, a date or a promise inside the band, finished by hand.",
  engravingCtaLabel: "SHOP RINGS",
  giftGuideImageUrl: DEFAULT_GIFT_GUIDE_IMAGE_URL,
  giftGuideLabel: "GIFT GUIDE",
  giftGuideHeading: "A ring for every chapter",
  giftGuideLinks: DEFAULT_GIFT_GUIDE_LINKS,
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
      budgetTiles: HOME_SETTINGS_DEFAULTS.budgetTiles as unknown as Prisma.InputJsonValue,
      giftGuideLinks: HOME_SETTINGS_DEFAULTS.giftGuideLinks as unknown as Prisma.InputJsonValue,
      announcementMessages:
        HOME_SETTINGS_DEFAULTS.announcementMessages as unknown as Prisma.InputJsonValue,
      heroSlides: HOME_SETTINGS_DEFAULTS.heroSlides as unknown as Prisma.InputJsonValue,
      trustItems: HOME_SETTINGS_DEFAULTS.trustItems as unknown as Prisma.InputJsonValue,
      productTabs: HOME_SETTINGS_DEFAULTS.productTabs as unknown as Prisma.InputJsonValue,
      momentsMosaic: HOME_SETTINGS_DEFAULTS.momentsMosaic as unknown as Prisma.InputJsonValue,
      jerliaWay: HOME_SETTINGS_DEFAULTS.jerliaWay as unknown as Prisma.InputJsonValue,
      faqs: HOME_SETTINGS_DEFAULTS.faqs as unknown as Prisma.InputJsonValue,
      badgeText: HOME_SETTINGS_DEFAULTS.badgeText,
      quoteImageUrl: HOME_SETTINGS_DEFAULTS.quoteImageUrl,
      quoteText: HOME_SETTINGS_DEFAULTS.quoteText,
      newsletterImageUrl: HOME_SETTINGS_DEFAULTS.newsletterImageUrl,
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
    createRingLabel: row.createRingLabel,
    createRingHeading: row.createRingHeading,
    createRingCtaLabel: row.createRingCtaLabel,
    styleTiles: parseStyleTiles(row.styleTiles),
    galleryTiles: parseGalleryTiles(row.galleryTiles),
    budgetTiles: parseBudgetTiles(row.budgetTiles),
    craftImageUrl: row.craftImageUrl,
    craftLabel: row.craftLabel,
    craftHeadline: row.craftHeadline,
    craftParagraphOne: row.craftParagraphOne,
    craftParagraphTwo: row.craftParagraphTwo,
    craftCtaLabel: row.craftCtaLabel,
    journeyPromiseEnabled: row.journeyPromiseEnabled,
    valuesImageUrl: row.valuesImageUrl,
    valuesHeadline: row.valuesHeadline,
    valuesItemOne: row.valuesItemOne,
    valuesItemTwo: row.valuesItemTwo,
    valuesItemThree: row.valuesItemThree,
    engravingEnabled: row.engravingEnabled,
    engravingLabel: row.engravingLabel,
    engravingHeading: row.engravingHeading,
    engravingLine: row.engravingLine,
    engravingCtaLabel: row.engravingCtaLabel,
    giftGuideImageUrl: row.giftGuideImageUrl,
    giftGuideLabel: row.giftGuideLabel,
    giftGuideHeading: row.giftGuideHeading,
    giftGuideLinks: parseGiftGuideLinks(row.giftGuideLinks),
    announcementMessages: parseAnnouncementMessages(row.announcementMessages),
    heroSlides: parseHeroSlides(row.heroSlides),
    trustItems: parseTrustItems(row.trustItems),
    signatureProductId: row.signatureProductId,
    signatureImageUrl: row.signatureImageUrl,
    signatureLabel: row.signatureLabel,
    signatureStory: row.signatureStory,
    signatureCtaLabel: row.signatureCtaLabel,
    productTabs: parseProductTabs(row.productTabs),
    momentsMosaic: parseMomentsMosaic(row.momentsMosaic),
    jerliaWay: parseJerliaWay(row.jerliaWay),
    faqs: parseFaqs(row.faqs),
    badgeText: row.badgeText,
    quoteImageUrl: row.quoteImageUrl,
    quoteText: row.quoteText,
    newsletterImageUrl: row.newsletterImageUrl,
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
    "createRingLabel",
    "createRingHeading",
    "createRingCtaLabel",
    "craftImageUrl",
    "craftLabel",
    "craftHeadline",
    "craftParagraphOne",
    "craftParagraphTwo",
    "craftCtaLabel",
    "journeyPromiseEnabled",
    "valuesImageUrl",
    "valuesHeadline",
    "valuesItemOne",
    "valuesItemTwo",
    "valuesItemThree",
    "engravingEnabled",
    "engravingLabel",
    "engravingHeading",
    "engravingLine",
    "engravingCtaLabel",
    "giftGuideImageUrl",
    "giftGuideLabel",
    "giftGuideHeading",
    "signatureProductId",
    "signatureImageUrl",
    "signatureLabel",
    "signatureStory",
    "signatureCtaLabel",
    "badgeText",
    "quoteImageUrl",
    "quoteText",
    "newsletterImageUrl",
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
  if (input.budgetTiles !== undefined) {
    data.budgetTiles = input.budgetTiles as unknown as Prisma.InputJsonValue;
  }
  if (input.giftGuideLinks !== undefined) {
    data.giftGuideLinks = input.giftGuideLinks as unknown as Prisma.InputJsonValue;
  }
  const jsonKeys = [
    "announcementMessages",
    "heroSlides",
    "trustItems",
    "productTabs",
    "momentsMosaic",
    "jerliaWay",
    "faqs",
  ] as const;
  for (const key of jsonKeys) {
    if (input[key] !== undefined) {
      data[key] = input[key] as unknown as Prisma.InputJsonValue;
    }
  }

  return prisma.homeSettings.update({ where: { id: 1 }, data });
}

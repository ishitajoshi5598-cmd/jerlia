import { API_BASE } from "./apiBase";
import { SHAPE_OPTIONS } from "./catalog";
import type { Product } from "./types";

export type StyleValue =
  | "SOLITAIRE"
  | "HALO"
  | "VINTAGE"
  | "BAND"
  | "STACKABLE"
  | "THREE_STONE"
  | "SIDE_STONES"
  | "BEZEL"
  | "TWO_STONE"
  | "PENDANT"
  | "CHAIN"
  | "TENNIS"
  | "STUD"
  | "HOOP"
  | "HUGGIE"
  | "DROP";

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

export type AnnouncementMessage = {
  id: string;
  text: string;
  linkLabel: string | null;
  linkUrl: string | null;
};

export type HeroSlide = {
  id: string;
  imageUrl: string | null;
  videoUrl: string | null;
  posterUrl: string | null;
  focusX: HeroImageFocusX;
  focusY: HeroImageFocusY;
  label: string;
  headline: string;
  line: string;
  primaryCtaLabel: string;
  primaryCtaUrl: string;
  secondaryCtaLabel: string;
  secondaryCtaUrl: string;
};

export type ProductTabSource = "NEWEST" | "BEST_SELLERS" | "STYLE" | "PICKS" | "READY_TO_SHIP";

export type ProductTabSetting = {
  id: string;
  label: string;
  source: ProductTabSource;
  style: StyleValue | null;
  productIds: number[];
};

export type PublicProductTab = {
  id: string;
  label: string;
  products: Product[];
};

export type MomentPhoto = {
  id: string;
  imageUrl: string | null;
  linkUrl: string | null;
  alt: string;
};

export type JerliaWayStep = {
  id: string;
  title: string;
  text: string;
  imageUrl: string | null;
};

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type HomeSettings = {
  announcementEnabled: boolean;
  announcementText: string;
  announcementLinkLabel: string | null;
  announcementLinkUrl: string | null;
  announcementMessages: AnnouncementMessage[];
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
  heroSlides: HeroSlide[];
  trustItems: string[];
  signatureProductId: number | null;
  signatureImageUrl: string | null;
  signatureLabel: string;
  signatureStory: string;
  signatureCtaLabel: string;
  productTabs: ProductTabSetting[];
  momentsMosaic: MomentPhoto[];
  jerliaWay: JerliaWayStep[];
  faqs: FaqItem[];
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
  badgeText: string;
  quoteImageUrl: string | null;
  quoteText: string;
  newsletterImageUrl: string | null;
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

export type PublicShapeCount = {
  value: string;
  count: number;
  href: string;
};

export type PublicNavCount = {
  value: string;
  count: number;
  href: string;
};

export type PublicMenuCounts = {
  all: number;
  newArrivals: number;
  madeToOrder: number;
  readyToShip: number;
  styles: PublicNavCount[];
  metals: PublicNavCount[];
};

export type PublicCategoryCard = {
  slug: "rings" | "wedding-rings" | "necklaces" | "earrings" | "bracelets";
  name: string;
  path: string;
  sizeType: "RING" | "CHAIN_LENGTH" | "NONE";
  count: number;
  imageUrl: string | null;
};

export type HomeContent = {
  settings: HomeSettings;
  reviews: PublicReview[];
  budgetTiles: PublicBudgetTile[];
  builderShapes: string[];
  shapes: PublicShapeCount[];
  shapeProducts: Record<string, Product>;
  menu: PublicMenuCounts;
  productTabs: PublicProductTab[];
  signatureProduct: Product | null;
  categories: PublicCategoryCard[];
};

export type AboutPageContent = {
  title: string;
  content: string;
  updatedAt?: string;
};

export const DEFAULT_BUDGET_TILES: BudgetTile[] = [
  { id: "under-1500", label: "Under $1,500", minPriceCents: null, maxPriceCents: 150000 },
  { id: "1500-2500", label: "$1,500 to $2,500", minPriceCents: 150000, maxPriceCents: 250000 },
  { id: "2500-plus", label: "$2,500 & above", minPriceCents: 250000, maxPriceCents: null },
];

export const DEFAULT_GIFT_GUIDE_LINKS: GiftGuideLink[] = [
  {
    id: "proposal",
    title: "Proposal",
    text: "A solitaire for the question, made to order in about 15 days.",
    url: "/rings?style=SOLITAIRE",
  },
  {
    id: "anniversary",
    title: "Anniversary",
    text: "A diamond band or halo to mark the year.",
    url: "/rings?stone=DIAMOND",
  },
  {
    id: "just-because",
    title: "Just because",
    text: "A ring for no reason at all.",
    url: "/rings?style=HALO",
  },
];

export const DEFAULT_ANNOUNCEMENT_MESSAGES: AnnouncementMessage[] = [
  { id: "announcement-1", text: "Insured shipping to the USA", linkLabel: null, linkUrl: null },
  { id: "announcement-2", text: "Duties shown at checkout", linkLabel: null, linkUrl: null },
  { id: "announcement-3", text: "Made to order in about 15 days", linkLabel: null, linkUrl: null },
];

export const DEFAULT_BADGE_TEXT = "MADE TO ORDER • HANDCRAFTED • INSURED TO THE USA •";
export const DEFAULT_QUOTE_TEXT = "Some things are meant to be kept.";
export const DEFAULT_QUOTE_IMAGE_URL =
  "/uploads/mxsgb962-b58a67f584fd8cfd4c44445ccc17e38f.jpg";
export const DEFAULT_NEWSLETTER_IMAGE_URL =
  "/uploads/mxsgbk4u-47cff40c34cfb139d27cbfbdf7388b99.jpg";
export const DEFAULT_GIFT_GUIDE_IMAGE_URL =
  "/uploads/mxsgbjuu-c223f02ab327920795bc3452b7081456.jpg";

export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    id: "slide-1",
    imageUrl: "/uploads/mxsufd9x-5c09609becbf281457e6190622cfef74.jpg",
    videoUrl: null,
    posterUrl: null,
    focusX: "center",
    focusY: "center",
    label: "The collection",
    headline: "Rings made to order.",
    line: "Choose your metal, stone and size. We make the ring in about 15 days and ship it insured to the USA.",
    primaryCtaLabel: "Shop rings",
    primaryCtaUrl: "/rings",
    secondaryCtaLabel: "Find your shape",
    secondaryCtaUrl: "/shapes",
  },
  {
    id: "slide-2",
    imageUrl: "/uploads/mxsgbk4u-47cff40c34cfb139d27cbfbdf7388b99.jpg",
    videoUrl: null,
    posterUrl: null,
    focusX: "center",
    focusY: "center",
    label: "The solitaire",
    headline: "One stone, set by hand.",
    line: "A round or oval centre stone in a plain band, made in your size.",
    primaryCtaLabel: "Shop rings",
    primaryCtaUrl: "/rings",
    secondaryCtaLabel: "Find your shape",
    secondaryCtaUrl: "/shapes",
  },
  {
    id: "slide-3",
    imageUrl: "/uploads/mxsgbk30-ca5d5dc65650416139dce1a631d76cd1.jpg",
    videoUrl: null,
    posterUrl: null,
    focusX: "center",
    focusY: "center",
    label: "Made to order",
    headline: "Made for your hand.",
    line: "Pick the metal, carat and size. We handcraft the ring in about 15 days.",
    primaryCtaLabel: "Shop rings",
    primaryCtaUrl: "/rings",
    secondaryCtaLabel: "Find your shape",
    secondaryCtaUrl: "/shapes",
  },
];

export const DEFAULT_TRUST_ITEMS: string[] = [
  "Insured shipping to the USA",
  "Duties shown at checkout",
  "Made to order in about 15 days",
];

export const DEFAULT_PRODUCT_TABS: ProductTabSetting[] = [
  { id: "new-in", label: "New in", source: "NEWEST", style: null, productIds: [] },
  { id: "engagement", label: "Engagement", source: "STYLE", style: "SOLITAIRE", productIds: [] },
  { id: "bands", label: "Bands", source: "STYLE", style: "BAND", productIds: [] },
  { id: "ready-to-ship", label: "Ready to ship", source: "READY_TO_SHIP", style: null, productIds: [] },
];

export const DEFAULT_JERLIA_WAY: JerliaWayStep[] = [
  {
    id: "choose",
    title: "Choose",
    text: "Pick the ring, metal, carat and size that feel like yours.",
    imageUrl: "/uploads/mxsgbkbj-6bfea779cf2eeff781f9b36687f876da.jpg",
  },
  {
    id: "confirm",
    title: "We confirm within 24 hours",
    text: "Our team checks your size and stone before we begin.",
    imageUrl: "/uploads/mxsgbk9a-f2a7b9f9582265072268b94a62aea65a.jpg",
  },
  {
    id: "handmade",
    title: "Handmade in about {dispatchDays} days",
    text: "Each made-to-order ring is crafted by hand in India.",
    imageUrl: "/uploads/mxsgbkf1-3c47d850b9dc5248b4ef8129a9e15015.jpg",
  },
  {
    id: "delivery",
    title: "Insured delivery to you",
    text: "Shipped to the USA with insurance and duties shown at checkout.",
    imageUrl: "/uploads/mxsgbjuu-c223f02ab327920795bc3452b7081456.jpg",
  },
];

export const DEFAULT_FAQS: FaqItem[] = [
  {
    id: "faq-sizing",
    question: "How do I find my ring size?",
    answer:
      "Start with our ring size guide, or contact us before you order and we will help you choose a size.",
  },
  {
    id: "faq-timing",
    question: "How long does a made-to-order ring take?",
    answer:
      "Made-to-order rings are handmade in about {dispatchDays} days before they ship. The ring page shows the current dispatch estimate for that piece.",
  },
  {
    id: "faq-shipping",
    question: "How much is shipping and are duties included?",
    answer:
      "Insured shipping to the USA is added at checkout, and any duties are shown before you pay.",
  },
  {
    id: "faq-payment",
    question: "Which payment methods do you accept?",
    answer:
      "The payment methods available for your order are shown at checkout. Card details are handled by our payment provider.",
  },
];

export const DEFAULT_HOME_SETTINGS: HomeSettings = {
  announcementEnabled: true,
  announcementText: "Insured shipping to the USA, duties shown at checkout",
  announcementLinkLabel: null,
  announcementLinkUrl: null,
  announcementMessages: DEFAULT_ANNOUNCEMENT_MESSAGES,
  heroImageUrl: null,
  heroVideoUrl: null,
  heroPosterUrl: null,
  heroImageFocusX: "center",
  heroImageFocusY: "center",
  heroLabel: "Aaveri fine rings",
  heroHeadline: "Rings made to order.",
  heroLine:
    "Choose your metal, stone and size. We make the ring in about 15 days and ship it insured to the USA.",
  heroPrimaryCtaLabel: "Shop rings",
  heroSecondaryCtaLabel: "Find your shape",
  badgeText: DEFAULT_BADGE_TEXT,
  quoteImageUrl: DEFAULT_QUOTE_IMAGE_URL,
  quoteText: DEFAULT_QUOTE_TEXT,
  newsletterImageUrl: DEFAULT_NEWSLETTER_IMAGE_URL,
  heroSlides: DEFAULT_HERO_SLIDES,
  trustItems: DEFAULT_TRUST_ITEMS,
  signatureProductId: null,
  signatureImageUrl: null,
  signatureLabel: "THE SIGNATURE",
  signatureStory:
    "A hand-set stone, a considered setting, and a band shaped to sit comfortably every day.",
  signatureCtaLabel: "Discover the ring",
  productTabs: DEFAULT_PRODUCT_TABS,
  momentsMosaic: [],
  jerliaWay: DEFAULT_JERLIA_WAY,
  faqs: DEFAULT_FAQS,
  statementLead: "Jewellery should feel personal,",
  statementItalic: "not performative.",
  statementBody:
    "Every Aaveri ring is designed with intention. The setting is considered, the stone has depth, and the band is shaped for everyday wear. Each piece is handcrafted in India.",
  createRingLabel: "CREATE YOUR RING",
  createRingHeading: "Three choices. One ring that's yours.",
  createRingCtaLabel: "SEE YOUR RINGS",
  styleTiles: [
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
  ],
  galleryTiles: [],
  budgetTiles: DEFAULT_BUDGET_TILES,
  craftImageUrl: null,
  craftLabel: "Craftsmanship",
  craftHeadline: "The art of the setting",
  craftParagraphOne:
    "Every ring begins with a sketch: proportion, setting and stone considered together so the piece sits comfortably and looks right from every angle.",
  craftParagraphTwo:
    "Our artisans set each stone by hand, finishing every surface with care. The result is a ring that feels considered in the hand and made to be worn for years.",
  craftCtaLabel: "Learn more",
  journeyPromiseEnabled: true,
  valuesImageUrl: null,
  valuesHeadline: "Made with care, shipped with confidence",
  valuesItemOne: "Handcrafted in India",
  valuesItemTwo: "Insured shipping to the USA",
  valuesItemThree: "Duties shown at checkout",
  engravingEnabled: true,
  engravingLabel: "ENGRAVING",
  engravingHeading: "A few words, kept close.",
  engravingLine: "Add a name, a date or a promise inside the band, finished by hand.",
  engravingCtaLabel: "SHOP RINGS",
  giftGuideImageUrl: DEFAULT_GIFT_GUIDE_IMAGE_URL,
  giftGuideLabel: "GIFT GUIDE",
  giftGuideHeading: "A ring for the occasion",
  giftGuideLinks: DEFAULT_GIFT_GUIDE_LINKS,
  aboutTitle: "About Aaveri",
  aboutDraft:
    "Aaveri makes rings to order in gold, platinum and silver, set with diamonds and coloured stones. Every ring is made in India and shipped insured to the USA.\n\nYou choose the metal, the stone size and your ring size, and we make the ring for you. Prices are in USD, and shipping and duties are shown at checkout before you pay.\n\nThe collection is small on purpose. If you are unsure about a size or a stone, contact us and we will answer before you order.",
};

export const DEFAULT_HOME_CONTENT: HomeContent = {
  settings: DEFAULT_HOME_SETTINGS,
  reviews: [],
  budgetTiles: [],
  builderShapes: [],
  shapes: [],
  shapeProducts: {},
  menu: {
    all: 0,
    newArrivals: 0,
    madeToOrder: 0,
    readyToShip: 0,
    styles: [],
    metals: [],
  },
  productTabs: [],
  signatureProduct: null,
  categories: [],
};

export const DEFAULT_ABOUT_PAGE: AboutPageContent = {
  title: DEFAULT_HOME_SETTINGS.aboutTitle,
  content: DEFAULT_HOME_SETTINGS.aboutDraft,
};

const STYLE_VALUES: StyleValue[] = [
  "SOLITAIRE",
  "HALO",
  "VINTAGE",
  "BAND",
  "STACKABLE",
  "THREE_STONE",
  "SIDE_STONES",
  "BEZEL",
  "TWO_STONE",
  "PENDANT",
  "CHAIN",
  "TENNIS",
  "STUD",
  "HOOP",
  "HUGGIE",
  "DROP",
];
const SHAPE_VALUES = SHAPE_OPTIONS.map((option) => option.value) as string[];
const HERO_FOCUS_X_VALUES: HeroImageFocusX[] = ["left", "center", "right"];
const HERO_FOCUS_Y_VALUES: HeroImageFocusY[] = ["top", "center", "bottom"];
const ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const LINK_URL_PATTERN = /^(?:\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;
const MAX_PRICE_CENTS = 10_000_000_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function textValue(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

function optionalTextValue(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

function mediaUrlValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function linkUrlValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= 300 && LINK_URL_PATTERN.test(trimmed) ? trimmed : null;
}

function normalizeFocusValue<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return typeof value === "string" && (allowed as string[]).includes(value) ? (value as T) : fallback;
}

function normalizeStyleTiles(value: unknown): StyleTileSetting[] {
  if (!Array.isArray(value)) return DEFAULT_HOME_SETTINGS.styleTiles;
  const tiles: StyleTileSetting[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item)) continue;
    const style = item.style;
    const name = item.name;
    const imageUrl = item.imageUrl;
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
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    if (!id || seen.has(id) || tiles.length >= 4) continue;
    const imageUrl = item.imageUrl;
    const linkUrl = item.linkUrl;
    const label = item.label;
    seen.add(id);
    tiles.push({
      id,
      imageUrl: typeof imageUrl === "string" && imageUrl.trim() ? imageUrl.trim() : null,
      linkUrl: typeof linkUrl === "string" && linkUrl.trim() ? linkUrl.trim() : null,
      label: typeof label === "string" && label.trim() ? label.trim() : null,
      enabled: item.enabled !== false,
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
    if (!isRecord(item)) return cloneDefaultBudgetTiles();
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const label = typeof item.label === "string" ? item.label.trim() : "";
    const minPriceCents = item.minPriceCents;
    const maxPriceCents = item.maxPriceCents;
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
    if (!isRecord(item)) return cloneDefaultGiftGuideLinks();
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const text = typeof item.text === "string" ? item.text.trim() : "";
    const url = typeof item.url === "string" ? item.url.trim() : "";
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

function normalizeAnnouncementMessages(value: unknown): AnnouncementMessage[] {
  if (!Array.isArray(value)) return DEFAULT_ANNOUNCEMENT_MESSAGES.map((item) => ({ ...item }));
  const messages: AnnouncementMessage[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item) || messages.length >= 3) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const text = textValue(item.text, 140);
    if (!id || !ID_PATTERN.test(id) || !text || seen.has(id)) continue;
    seen.add(id);
    const linkUrl = linkUrlValue(item.linkUrl);
    messages.push({
      id,
      text,
      linkLabel: linkUrl ? optionalTextValue(item.linkLabel, 60) : null,
      linkUrl,
    });
  }
  return messages.length > 0
    ? messages
    : DEFAULT_ANNOUNCEMENT_MESSAGES.map((item) => ({ ...item }));
}

function normalizeHeroSlides(value: unknown): HeroSlide[] {
  if (!Array.isArray(value)) return DEFAULT_HERO_SLIDES.map((slide) => ({ ...slide }));
  const slides: HeroSlide[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item) || slides.length >= 3) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const label = textValue(item.label, 60);
    const headline = textValue(item.headline, 120);
    const line = textValue(item.line, 300);
    const primaryCtaLabel = textValue(item.primaryCtaLabel, 40);
    const primaryCtaUrl = linkUrlValue(item.primaryCtaUrl);
    const secondaryCtaLabel = textValue(item.secondaryCtaLabel, 40);
    const secondaryCtaUrl = linkUrlValue(item.secondaryCtaUrl);
    if (
      !id ||
      !ID_PATTERN.test(id) ||
      !label ||
      !headline ||
      !line ||
      !primaryCtaLabel ||
      !primaryCtaUrl ||
      !secondaryCtaLabel ||
      !secondaryCtaUrl ||
      seen.has(id)
    ) {
      continue;
    }
    seen.add(id);
    slides.push({
      id,
      imageUrl: mediaUrlValue(item.imageUrl),
      videoUrl: mediaUrlValue(item.videoUrl),
      posterUrl: mediaUrlValue(item.posterUrl),
      focusX: normalizeFocusValue(item.focusX, HERO_FOCUS_X_VALUES, "center"),
      focusY: normalizeFocusValue(item.focusY, HERO_FOCUS_Y_VALUES, "center"),
      label,
      headline,
      line,
      primaryCtaLabel,
      primaryCtaUrl,
      secondaryCtaLabel,
      secondaryCtaUrl,
    });
  }
  return slides.length > 0 ? slides : DEFAULT_HERO_SLIDES.map((slide) => ({ ...slide }));
}

function normalizeTrustItems(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_TRUST_ITEMS];
  const items: string[] = [];
  for (const item of value) {
    if (items.length >= 6) break;
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (trimmed && trimmed.length <= 80) items.push(trimmed);
  }
  return items.length > 0 ? items : [...DEFAULT_TRUST_ITEMS];
}

function normalizeProductTabsSetting(value: unknown): ProductTabSetting[] {
  if (!Array.isArray(value)) return DEFAULT_PRODUCT_TABS.map((tab) => ({ ...tab }));
  const tabs: ProductTabSetting[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item) || tabs.length >= 4) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const label = textValue(item.label, 40);
    const source = item.source;
    if (
      !id ||
      !ID_PATTERN.test(id) ||
      !label ||
      seen.has(id) ||
      (source !== "NEWEST" &&
        source !== "BEST_SELLERS" &&
        source !== "STYLE" &&
        source !== "PICKS" &&
        source !== "READY_TO_SHIP")
    ) {
      continue;
    }
    const style =
      source === "STYLE" && typeof item.style === "string" && STYLE_VALUES.includes(item.style as StyleValue)
        ? (item.style as StyleValue)
        : null;
    if (source === "STYLE" && !style) continue;
    const productIds: number[] = [];
    if (Array.isArray(item.productIds)) {
      for (const raw of item.productIds) {
        if (typeof raw === "number" && Number.isInteger(raw) && raw > 0 && !productIds.includes(raw)) {
          productIds.push(raw);
        }
      }
    }
    if (source === "PICKS" && productIds.length === 0) continue;
    seen.add(id);
    tabs.push({ id, label, source, style, productIds });
  }
  return tabs.length > 0 ? tabs : DEFAULT_PRODUCT_TABS.map((tab) => ({ ...tab }));
}

function normalizeMomentsMosaic(value: unknown): MomentPhoto[] {
  if (!Array.isArray(value)) return [];
  const photos: MomentPhoto[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item) || photos.length >= 5) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    if (!id || !ID_PATTERN.test(id) || seen.has(id)) continue;
    seen.add(id);
    photos.push({
      id,
      imageUrl: mediaUrlValue(item.imageUrl),
      linkUrl: linkUrlValue(item.linkUrl),
      alt: optionalTextValue(item.alt, 120) ?? "Aaveri moment",
    });
  }
  return photos;
}

function normalizeJerliaWay(value: unknown): JerliaWayStep[] {
  if (!Array.isArray(value)) return DEFAULT_JERLIA_WAY.map((step) => ({ ...step }));
  const steps: JerliaWayStep[] = [];
  for (const item of value) {
    if (!isRecord(item)) return DEFAULT_JERLIA_WAY.map((step) => ({ ...step }));
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const title = textValue(item.title, 80);
    const text = textValue(item.text, 240);
    if (!id || !ID_PATTERN.test(id) || !title || !text) {
      return DEFAULT_JERLIA_WAY.map((step) => ({ ...step }));
    }
    steps.push({ id, title, text, imageUrl: mediaUrlValue(item.imageUrl) });
  }
  return steps.length === 4 ? steps : DEFAULT_JERLIA_WAY.map((step) => ({ ...step }));
}

function normalizeFaqs(value: unknown): FaqItem[] {
  if (!Array.isArray(value)) return DEFAULT_FAQS.map((item) => ({ ...item }));
  const faqs: FaqItem[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item) || faqs.length >= 8) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const question = textValue(item.question, 160);
    const answer = textValue(item.answer, 600);
    if (!id || !ID_PATTERN.test(id) || !question || !answer || seen.has(id)) continue;
    seen.add(id);
    faqs.push({ id, question, answer });
  }
  return faqs.length > 0 ? faqs : DEFAULT_FAQS.map((item) => ({ ...item }));
}

function normalizeSettings(value: unknown): HomeSettings {
  if (!isRecord(value)) return DEFAULT_HOME_SETTINGS;
  const record = value;
  const merged = { ...DEFAULT_HOME_SETTINGS } as Record<string, unknown>;
  const skip = new Set([
    "styleTiles",
    "galleryTiles",
    "budgetTiles",
    "giftGuideLinks",
    "announcementMessages",
    "heroSlides",
    "trustItems",
    "productTabs",
    "momentsMosaic",
    "jerliaWay",
    "faqs",
    "heroImageFocusX",
    "heroImageFocusY",
    "signatureProductId",
  ]);
  for (const key of Object.keys(DEFAULT_HOME_SETTINGS)) {
    if (skip.has(key)) continue;
    if (record[key] === undefined) continue;
    if (
      (key === "journeyPromiseEnabled" || key === "engravingEnabled" || key === "announcementEnabled") &&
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
  merged.announcementMessages = normalizeAnnouncementMessages(record.announcementMessages);
  merged.heroSlides = normalizeHeroSlides(record.heroSlides);
  merged.trustItems = normalizeTrustItems(record.trustItems);
  merged.productTabs = normalizeProductTabsSetting(record.productTabs);
  merged.momentsMosaic = normalizeMomentsMosaic(record.momentsMosaic);
  merged.jerliaWay = normalizeJerliaWay(record.jerliaWay);
  merged.faqs = normalizeFaqs(record.faqs);
  merged.signatureProductId =
    typeof record.signatureProductId === "number" &&
    Number.isInteger(record.signatureProductId) &&
    record.signatureProductId > 0
      ? record.signatureProductId
      : null;
  merged.signatureImageUrl = mediaUrlValue(record.signatureImageUrl);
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
    if (!isRecord(item)) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const label = typeof item.label === "string" ? item.label.trim() : "";
    const count = item.count;
    const href = item.href;
    const minPriceCents = item.minPriceCents;
    const maxPriceCents = item.maxPriceCents;
    if (!id || seen.has(id) || !label) continue;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1) continue;
    if (
      typeof href !== "string" ||
      !/^\/(?:rings|wedding-rings|necklaces|earrings|bracelets)(?:[?/]|$)/.test(href)
    ) {
      continue;
    }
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

function normalizeShapeCounts(value: unknown): PublicShapeCount[] {
  if (!Array.isArray(value)) return [];
  const shapes: PublicShapeCount[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item)) continue;
    const shapeValue = item.value;
    const count = item.count;
    if (typeof shapeValue !== "string" || !SHAPE_VALUES.includes(shapeValue)) continue;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1) continue;
    if (seen.has(shapeValue)) continue;
    seen.add(shapeValue);
    shapes.push({
      value: shapeValue,
      count,
      href: `/rings?shape=${encodeURIComponent(shapeValue)}`,
    });
  }
  return shapes;
}

const CATEGORY_CARD_SLUGS = ["rings", "wedding-rings", "necklaces", "earrings", "bracelets"] as const;
const CATEGORY_CARD_FALLBACK: Record<
  (typeof CATEGORY_CARD_SLUGS)[number],
  { name: string; path: string; sizeType: "RING" | "CHAIN_LENGTH" | "NONE" }
> = {
  rings: { name: "Rings", path: "/rings", sizeType: "RING" },
  "wedding-rings": { name: "Wedding rings", path: "/wedding-rings", sizeType: "RING" },
  necklaces: { name: "Necklaces", path: "/necklaces", sizeType: "CHAIN_LENGTH" },
  earrings: { name: "Earrings", path: "/earrings", sizeType: "NONE" },
  bracelets: { name: "Bracelets", path: "/bracelets", sizeType: "NONE" },
};

function normalizeCategories(value: unknown): PublicCategoryCard[] {
  const rows = Array.isArray(value) ? value : [];
  return CATEGORY_CARD_SLUGS.map((slug) => {
    const fallback = CATEGORY_CARD_FALLBACK[slug];
    const row = rows.find(
      (item): item is Record<string, unknown> => isRecord(item) && item.slug === slug
    );
    const name =
      row && typeof row.name === "string" && row.name.trim() ? row.name.trim() : fallback.name;
    const path =
      row && typeof row.path === "string" && row.path.startsWith("/") ? row.path : fallback.path;
    const count =
      row && typeof row.count === "number" && Number.isInteger(row.count) && row.count >= 0
        ? row.count
        : 0;
    const imageUrl =
      row && typeof row.imageUrl === "string" && row.imageUrl.trim() ? row.imageUrl.trim() : null;
    const sizeType =
      row &&
      (row.sizeType === "RING" || row.sizeType === "CHAIN_LENGTH" || row.sizeType === "NONE")
        ? row.sizeType
        : fallback.sizeType;
    return { slug, name, path, sizeType, count, imageUrl };
  });
}

function normalizeShapeProducts(value: unknown): Record<string, Product> {
  if (!isRecord(value)) return {};
  const products: Record<string, Product> = {};
  for (const [shape, product] of Object.entries(value)) {
    if (SHAPE_VALUES.includes(shape) && isProductLike(product)) {
      products[shape] = product;
    }
  }
  return products;
}

export async function fetchShapes(): Promise<PublicShapeCount[]> {
  const res = await fetch(`${API_BASE}/api/shapes`);
  if (!res.ok) throw new Error("Unable to load shapes.");
  const data = (await res.json()) as { shapes?: unknown };
  return normalizeShapeCounts(data.shapes);
}

const MENU_STYLE_VALUES = ["SOLITAIRE", "HALO", "THREE_STONE", "SIDE_STONES", "BEZEL", "TWO_STONE", "VINTAGE", "BAND", "STACKABLE"] as const;
const MENU_METAL_VALUES = ["YELLOW_GOLD", "WHITE_GOLD", "ROSE_GOLD"] as const;

function normalizeNavCounts(
  value: unknown,
  allowed: readonly string[],
  param: "style" | "metal"
): PublicNavCount[] {
  if (!Array.isArray(value)) return [];
  const items: PublicNavCount[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!isRecord(item)) continue;
    const itemValue = item.value;
    const count = item.count;
    if (typeof itemValue !== "string" || !allowed.includes(itemValue) || seen.has(itemValue)) {
      continue;
    }
    if (typeof count !== "number" || !Number.isInteger(count) || count < 1) continue;
    seen.add(itemValue);
    items.push({
      value: itemValue,
      count,
      href: `/rings?${param}=${encodeURIComponent(itemValue)}`,
    });
  }
  return items;
}

function normalizeMenuCounts(value: unknown): PublicMenuCounts {
  if (!isRecord(value)) return DEFAULT_HOME_CONTENT.menu;
  const record = value;
  const count = (key: string) => {
    const raw = record[key];
    return typeof raw === "number" && Number.isInteger(raw) && raw >= 0 ? raw : 0;
  };
  return {
    all: count("all"),
    newArrivals: count("newArrivals"),
    madeToOrder: count("madeToOrder"),
    readyToShip: count("readyToShip"),
    styles: normalizeNavCounts(record.styles, MENU_STYLE_VALUES, "style"),
    metals: normalizeNavCounts(record.metals, MENU_METAL_VALUES, "metal"),
  };
}

function isProductLike(value: unknown): value is Product {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "number" &&
    typeof value.name === "string" &&
    typeof value.slug === "string" &&
    typeof value.basePrice === "number" &&
    Array.isArray(value.images) &&
    Array.isArray(value.variants) &&
    Array.isArray(value.optionGroups) &&
    typeof value.metal === "string" &&
    typeof value.stone === "string" &&
    typeof value.style === "string"
  );
}

function normalizeResolvedProductTabs(value: unknown): PublicProductTab[] {
  if (!Array.isArray(value)) return [];
  const tabs: PublicProductTab[] = [];
  for (const item of value) {
    if (!isRecord(item) || tabs.length >= 4) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const label = typeof item.label === "string" ? item.label.trim() : "";
    if (!id || !label || !Array.isArray(item.products)) continue;
    const products = item.products.filter(isProductLike).slice(0, 8);
    if (products.length === 0) continue;
    tabs.push({ id, label, products });
  }
  return tabs;
}

export async function fetchHomeContent(): Promise<HomeContent> {
  const res = await fetch(`${API_BASE}/api/home`);
  if (!res.ok) throw new Error("Unable to load home page content.");
  const data = (await res.json()) as {
    settings?: unknown;
    reviews?: unknown;
    budgetTiles?: unknown;
    builderShapes?: unknown;
    shapes?: unknown;
    shapeProducts?: unknown;
    menu?: unknown;
    productTabs?: unknown;
    signatureProduct?: unknown;
    categories?: unknown;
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
    shapes: normalizeShapeCounts(data.shapes),
    shapeProducts: normalizeShapeProducts(data.shapeProducts),
    menu: normalizeMenuCounts(data.menu),
    productTabs: normalizeResolvedProductTabs(data.productTabs),
    signatureProduct: isProductLike(data.signatureProduct) ? data.signatureProduct : null,
    categories: normalizeCategories(data.categories),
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

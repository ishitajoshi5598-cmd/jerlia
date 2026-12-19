import type { Prisma } from "@prisma/client";
import type { Style } from "@prisma/client";

export const MAX_HERO_SLIDES = 3;
export const MAX_ANNOUNCEMENT_MESSAGES = 3;
export const MAX_TRUST_ITEMS = 6;
export const MAX_PRODUCT_TABS = 4;
export const MAX_MOSAIC_PHOTOS = 5;
export const MOSAIC_MIN_PHOTOS = 3;
export const JERLIA_WAY_STEP_COUNT = 4;
export const MAX_FAQS = 8;

const ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const LINK_URL_PATTERN = /^(?:\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;
const FOCUS_X = ["left", "center", "right"] as const;
const FOCUS_Y = ["top", "center", "bottom"] as const;
type FocusX = (typeof FOCUS_X)[number];
type FocusY = (typeof FOCUS_Y)[number];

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
  focusX: FocusX;
  focusY: FocusY;
  label: string;
  headline: string;
  line: string;
  primaryCtaLabel: string;
  primaryCtaUrl: string;
  secondaryCtaLabel: string;
  secondaryCtaUrl: string;
};

export type ProductTabSource = "NEWEST" | "BEST_SELLERS" | "STYLE" | "PICKS" | "READY_TO_SHIP";

export type ProductTab = {
  id: string;
  label: string;
  source: ProductTabSource;
  style: Style | null;
  productIds: number[];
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

export const DEFAULT_ANNOUNCEMENT_MESSAGES: AnnouncementMessage[] = [
  { id: "announcement-1", text: "Insured shipping to the USA", linkLabel: null, linkUrl: null },
  { id: "announcement-2", text: "Duties included at checkout", linkLabel: null, linkUrl: null },
  { id: "announcement-3", text: "Made to order in about 15 days", linkLabel: null, linkUrl: null },
];

export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    id: "slide-1",
    imageUrl: "/uploads/mxsufd9x-5c09609becbf281457e6190622cfef74.jpg",
    videoUrl: null,
    posterUrl: null,
    focusX: "center",
    focusY: "center",
    label: "The collection",
    headline: "Heirlooms, begun today.",
    line: "Fine rings in precious metals and considered stones, made to order and kept for a lifetime.",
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
    headline: "A single stone, held in light.",
    line: "Clean proportions and a hand-set centre stone, made to be worn every day.",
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
    headline: "Made for the moment.",
    line: "Choose the metal, the carat and the size. We handcraft your ring in about 15 days.",
    primaryCtaLabel: "Shop rings",
    primaryCtaUrl: "/rings",
    secondaryCtaLabel: "Find your shape",
    secondaryCtaUrl: "/shapes",
  },
];

export const DEFAULT_TRUST_ITEMS: string[] = [
  "Insured shipping to the USA",
  "Duties included at checkout",
  "Made to order in about 15 days",
  "Engraving available",
];

export const DEFAULT_SIGNATURE = {
  signatureProductId: null as number | null,
  signatureImageUrl: null as string | null,
  signatureLabel: "THE SIGNATURE",
  signatureStory:
    "A considered setting, a stone with depth, and a band shaped to be worn every day.",
  signatureCtaLabel: "Discover the ring",
};

export const DEFAULT_PRODUCT_TABS: ProductTab[] = [
  { id: "new-in", label: "New in", source: "NEWEST", style: null, productIds: [] },
  { id: "engagement", label: "Engagement", source: "STYLE", style: "SOLITAIRE", productIds: [] },
  { id: "bands", label: "Bands", source: "STYLE", style: "BAND", productIds: [] },
  { id: "ready-to-ship", label: "Ready to ship", source: "READY_TO_SHIP", style: null, productIds: [] },
];

export const DEFAULT_MOMENTS_MOSAIC: MomentPhoto[] = [];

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
    text: "Our team checks your size, engraving and stone before we begin.",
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
      "Insured shipping to the USA is included, and any applicable duties are shown at checkout before you pay.",
  },
  {
    id: "faq-engraving",
    question: "Can I add engraving?",
    answer:
      "Yes. Where engraving is available, you can add up to 20 characters on the ring page and preview it before adding the ring to your bag.",
  },
  {
    id: "faq-payment",
    question: "Which payment methods do you accept?",
    answer:
      "The payment methods available for your order are shown at checkout. Card details are handled by our payment provider.",
  },
];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

function optionalText(value: unknown, max: number): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.length <= max ? trimmed : null;
}

function optionalMediaUrl(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function optionalLinkUrl(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 300 || !LINK_URL_PATTERN.test(trimmed)) return null;
  return trimmed;
}

function validId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim();
  if (!id || id.length > 64 || !ID_PATTERN.test(id)) return null;
  return id;
}

function cloneAnnouncements(): AnnouncementMessage[] {
  return DEFAULT_ANNOUNCEMENT_MESSAGES.map((item) => ({ ...item }));
}

function cloneHeroSlides(): HeroSlide[] {
  return DEFAULT_HERO_SLIDES.map((slide) => ({ ...slide }));
}

function cloneTrustItems(): string[] {
  return [...DEFAULT_TRUST_ITEMS];
}

function cloneTabs(): ProductTab[] {
  return DEFAULT_PRODUCT_TABS.map((tab) => ({ ...tab, productIds: [...tab.productIds] }));
}

function cloneWay(): JerliaWayStep[] {
  return DEFAULT_JERLIA_WAY.map((step) => ({ ...step }));
}

function cloneFaqs(): FaqItem[] {
  return DEFAULT_FAQS.map((item) => ({ ...item }));
}

export function parseAnnouncementMessages(value: unknown): AnnouncementMessage[] {
  if (!Array.isArray(value) || value.length === 0) return cloneAnnouncements();
  const parsed: AnnouncementMessage[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (parsed.length >= MAX_ANNOUNCEMENT_MESSAGES) break;
    const record = asRecord(item);
    if (!record) return cloneAnnouncements();
    const id = validId(record.id);
    const text = cleanText(record.text, 140);
    if (!id || !text || seen.has(id)) return cloneAnnouncements();
    const linkLabel = optionalText(record.linkLabel, 60);
    const linkUrl = optionalLinkUrl(record.linkUrl);
    seen.add(id);
    parsed.push({ id, text, linkLabel, linkUrl });
  }
  return parsed.length > 0 ? parsed : cloneAnnouncements();
}

export function parseHeroSlides(value: unknown): HeroSlide[] {
  if (!Array.isArray(value) || value.length === 0) return cloneHeroSlides();
  const parsed: HeroSlide[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (parsed.length >= MAX_HERO_SLIDES) break;
    const record = asRecord(item);
    if (!record) return cloneHeroSlides();
    const id = validId(record.id);
    const label = cleanText(record.label, 60);
    const headline = cleanText(record.headline, 120);
    const line = cleanText(record.line, 300);
    const primaryCtaLabel = cleanText(record.primaryCtaLabel, 40);
    const primaryCtaUrl = optionalLinkUrl(record.primaryCtaUrl);
    const secondaryCtaLabel = cleanText(record.secondaryCtaLabel, 40);
    const secondaryCtaUrl = optionalLinkUrl(record.secondaryCtaUrl);
    if (
      !id ||
      !label ||
      !headline ||
      !line ||
      !primaryCtaLabel ||
      !primaryCtaUrl ||
      !secondaryCtaLabel ||
      !secondaryCtaUrl ||
      seen.has(id)
    ) {
      return cloneHeroSlides();
    }
    const videoUrl = optionalMediaUrl(record.videoUrl);
    const posterUrl = optionalMediaUrl(record.posterUrl);
    if (videoUrl && !posterUrl) return cloneHeroSlides();
    seen.add(id);
    parsed.push({
      id,
      imageUrl: optionalMediaUrl(record.imageUrl),
      videoUrl,
      posterUrl,
      focusX: (FOCUS_X as readonly string[]).includes(String(record.focusX))
        ? (record.focusX as FocusX)
        : "center",
      focusY: (FOCUS_Y as readonly string[]).includes(String(record.focusY))
        ? (record.focusY as FocusY)
        : "center",
      label,
      headline,
      line,
      primaryCtaLabel,
      primaryCtaUrl,
      secondaryCtaLabel,
      secondaryCtaUrl,
    });
  }
  return parsed.length > 0 ? parsed : cloneHeroSlides();
}

export function parseTrustItems(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) return cloneTrustItems();
  const items: string[] = [];
  for (const item of value) {
    if (items.length >= MAX_TRUST_ITEMS) break;
    if (typeof item !== "string") return cloneTrustItems();
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 80) return cloneTrustItems();
    items.push(trimmed);
  }
  return items.length > 0 ? items : cloneTrustItems();
}

export function parseProductTabs(value: unknown): ProductTab[] {
  if (!Array.isArray(value) || value.length === 0) return cloneTabs();
  const tabs: ProductTab[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (tabs.length >= MAX_PRODUCT_TABS) break;
    const record = asRecord(item);
    if (!record) return cloneTabs();
    const id = validId(record.id);
    const label = cleanText(record.label, 40);
    const source = record.source;
    if (!id || !label || seen.has(id)) return cloneTabs();
    if (
      source !== "NEWEST" &&
      source !== "BEST_SELLERS" &&
      source !== "STYLE" &&
      source !== "PICKS" &&
      source !== "READY_TO_SHIP"
    ) {
      return cloneTabs();
    }
    const style =
      source === "STYLE" && typeof record.style === "string"
        ? (record.style as Style)
        : null;
    if (source === "STYLE" && !style) return cloneTabs();
    const productIds: number[] = [];
    if (Array.isArray(record.productIds)) {
      for (const raw of record.productIds) {
        if (
          typeof raw === "number" &&
          Number.isInteger(raw) &&
          raw > 0 &&
          !productIds.includes(raw) &&
          productIds.length < 24
        ) {
          productIds.push(raw);
        }
      }
    }
    if (source === "PICKS" && productIds.length === 0) return cloneTabs();
    seen.add(id);
    tabs.push({ id, label, source, style, productIds });
  }
  return tabs.length > 0 ? tabs : cloneTabs();
}

export function parseMomentsMosaic(value: unknown): MomentPhoto[] {
  if (!Array.isArray(value)) return [];
  const photos: MomentPhoto[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (photos.length >= MAX_MOSAIC_PHOTOS) break;
    const record = asRecord(item);
    if (!record) continue;
    const id = validId(record.id);
    if (!id || seen.has(id)) continue;
    const imageUrl = optionalMediaUrl(record.imageUrl);
    seen.add(id);
    photos.push({
      id,
      imageUrl,
      linkUrl: optionalLinkUrl(record.linkUrl),
      alt: optionalText(record.alt, 120) ?? "Jerlia moment",
    });
  }
  return photos;
}

export function parseJerliaWay(value: unknown): JerliaWayStep[] {
  if (!Array.isArray(value) || value.length !== JERLIA_WAY_STEP_COUNT) {
    return cloneWay();
  }
  const steps: JerliaWayStep[] = [];
  for (const item of value) {
    const record = asRecord(item);
    if (!record) return cloneWay();
    const id = validId(record.id);
    const title = cleanText(record.title, 80);
    const text = cleanText(record.text, 240);
    if (!id || !title || !text) return cloneWay();
    steps.push({ id, title, text, imageUrl: optionalMediaUrl(record.imageUrl) });
  }
  return steps.length === JERLIA_WAY_STEP_COUNT ? steps : cloneWay();
}

export function parseFaqs(value: unknown): FaqItem[] {
  if (!Array.isArray(value) || value.length === 0) return cloneFaqs();
  const faqs: FaqItem[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (faqs.length >= MAX_FAQS) break;
    const record = asRecord(item);
    if (!record) continue;
    const id = validId(record.id);
    const question = cleanText(record.question, 160);
    const answer = cleanText(record.answer, 600);
    if (!id || !question || !answer || seen.has(id)) continue;
    seen.add(id);
    faqs.push({ id, question, answer });
  }
  return faqs.length > 0 ? faqs : cloneFaqs();
}

/** Only photos with images count, and the mosaic stays hidden below three. */
export function resolveVisibleMosaic(photos: MomentPhoto[]): MomentPhoto[] {
  const visible = photos.filter((photo) => Boolean(photo.imageUrl));
  return visible.length >= MOSAIC_MIN_PHOTOS ? visible : [];
}

export const parseJsonArray = (value: Prisma.JsonValue | unknown): unknown[] =>
  Array.isArray(value) ? value : [];

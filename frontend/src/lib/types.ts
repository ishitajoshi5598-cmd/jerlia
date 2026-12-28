export type ProductBadge = "NEW" | "BEST_SELLER" | "LIMITED";

export type ProductOptionGroupKind = "METAL_COLOUR" | "PURITY" | "CARAT";

export type ProductImage = { url: string; altText: string; sortOrder: number; metal?: string | null };
export type ProductVariant = { id: number; ringSize: string; stock: number; sku: string; priceAdjustment: number | null };
export type ProductOption = {
  value: string;
  label: string;
  priceAdjustment: number;
  sortOrder?: number;
};
export type ProductOptionGroup = {
  kind: ProductOptionGroupKind;
  label: string;
  sortOrder?: number;
  options: ProductOption[];
};
export type Product = {
  id: number;
  name: string;
  slug: string;
  description: string;
  basePrice: number; // cents
  metal: string;
  purity: string;
  stone: string;
  shape: string | null;
  style: string;
  weightGrams: string | null;
  sideStones: string | null;
  bandWidthMm: string | null;
  settingHeightMm: string | null;
  onHandImageUrl: string | null;
  videoUrl?: string | null;
  detailBoxes?: { title: string; text: string }[];
  /** Sold without its centre stone, which the customer chooses separately. */
  isSetting?: boolean;
  settingShapes?: string[];
  badge: ProductBadge | null;
  compareAtPrice: number | null;
  isFeatured: boolean;
  madeToOrder: boolean;
  dispatchDays: number;
  createdAt: string;
  category: { name: string; slug: string; sizeType?: "RING" | "CHAIN_LENGTH" | "NONE" };
  images: ProductImage[];
  variants: ProductVariant[];
  optionGroups: ProductOptionGroup[];
  pairsWith?: Product[];
};

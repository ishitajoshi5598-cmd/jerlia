export type ProductImage = { url: string; altText: string; sortOrder: number };
export type ProductVariant = { id: number; ringSize: string; stock: number; sku: string; priceAdjustment: number | null };
export type Product = {
  id: number;
  name: string;
  slug: string;
  description: string;
  basePrice: number; // cents
  metal: string;
  purity: string;
  stone: string;
  style: string;
  weightGrams: string;
  isFeatured: boolean;
  createdAt: string;
  category: { name: string; slug: string };
  images: ProductImage[];
  variants: ProductVariant[];
};


export type Metal = "YELLOW_GOLD" | "WHITE_GOLD" | "ROSE_GOLD" | "PLATINUM" | "SILVER";
export type Stone = "DIAMOND" | "RUBY" | "EMERALD" | "SAPPHIRE" | "NONE";
export type Style = "SOLITAIRE" | "HALO" | "BAND" | "VINTAGE" | "STACKABLE";

export type SeedProduct = {
  name: string;
  slug: string;
  description: string;
  basePrice: number; // cents (USD)
  metal: Metal;
  purity: string;
  stone: Stone;
  style: Style;
  weightGrams: string; // decimal string
  isFeatured: boolean;
  imageAccent: string; // hex color used by the placeholder SVG generator
};

// 16 varied rings: mix of metals, stones, styles, price points.
export const RING_PRODUCTS: SeedProduct[] = [
  {
    name: "Aurora Solitaire Diamond Ring",
    slug: "aurora-solitaire-diamond-ring",
    description:
      "A single diamond sits at the centre of a slim 18K yellow gold band, held high to catch the light with every gesture. Clean lines and a classic solitaire setting make it a ring to reach for today and treasure for years. Designed to be worn, loved, and kept.",
    basePrice: 129900,
    metal: "YELLOW_GOLD",
    purity: "18K",
    stone: "DIAMOND",
    style: "SOLITAIRE",
    weightGrams: "3.20",
    isFeatured: true,
    imageAccent: "#D4AF37",
  },
  {
    name: "Luna Halo Diamond Ring",
    slug: "luna-halo-diamond-ring",
    description:
      "A diamond sits at the heart of a delicate halo in luminous 18K white gold. The surrounding stones widen the sparkle without crowding your finger, giving a classic silhouette a little extra glow. A ring for marking an ordinary day or a once-in-a-lifetime one.",
    basePrice: 159900,
    metal: "WHITE_GOLD",
    purity: "18K",
    stone: "DIAMOND",
    style: "HALO",
    weightGrams: "3.80",
    isFeatured: true,
    imageAccent: "#C0C0C0",
  },
  {
    name: "Evelyn Vintage Emerald Ring",
    slug: "evelyn-vintage-emerald-ring",
    description:
      "A rich green emerald is framed by vintage-inspired detailing in warm 14K rose gold. The softly ornate setting gives the ring an heirloom feel while keeping it comfortable for everyday wear. A quiet, romantic choice for someone who loves pieces with a story.",
    basePrice: 189900,
    metal: "ROSE_GOLD",
    purity: "14K",
    stone: "EMERALD",
    style: "VINTAGE",
    weightGrams: "4.10",
    isFeatured: true,
    imageAccent: "#2E8B57",
  },
  {
    name: "Celeste Sapphire Halo Ring",
    slug: "celeste-sapphire-halo-ring",
    description:
      "A deep blue sapphire rests inside a fine halo on a platinum band. The cool tones and delicate framing make the ring feel polished and composed, whether worn alone or beside a band. A modern heirloom with a calm, confident presence.",
    basePrice: 219900,
    metal: "PLATINUM",
    purity: "950",
    stone: "SAPPHIRE",
    style: "HALO",
    weightGrams: "4.50",
    isFeatured: true,
    imageAccent: "#2F5DAA",
  },
  {
    name: "Aria Classic Band Ring",
    slug: "aria-classic-band-ring",
    description:
      "A clean 14K yellow gold band, polished to a soft shine and shaped for easy everyday wear. Its simple profile stacks beautifully with other rings and looks just as complete on its own. The kind of piece that becomes part of your daily ritual.",
    basePrice: 49900,
    metal: "YELLOW_GOLD",
    purity: "14K",
    stone: "NONE",
    style: "BAND",
    weightGrams: "2.60",
    isFeatured: false,
    imageAccent: "#D4AF37",
  },
  {
    name: "Nova Stackable Diamond Ring",
    slug: "nova-stackable-diamond-ring",
    description:
      "A slender 14K white gold ring dotted with petite diamonds, designed to sit lightly beside its companions. Wear it alone for a little shimmer or layer it with your favourite bands for an effortless stack. Small enough to feel delicate, bright enough to notice.",
    basePrice: 79900,
    metal: "WHITE_GOLD",
    purity: "14K",
    stone: "DIAMOND",
    style: "STACKABLE",
    weightGrams: "1.80",
    isFeatured: false,
    imageAccent: "#D9D9D9",
  },
  {
    name: "Rosie Ruby Solitaire Ring",
    slug: "rosie-ruby-solitaire-ring",
    description:
      "A vivid ruby solitaire set on a warm 18K rose gold band. The bold red centre gives the classic solitaire silhouette a confident, romantic edge. A ring for marking a moment that deserves a little colour.",
    basePrice: 149900,
    metal: "ROSE_GOLD",
    purity: "18K",
    stone: "RUBY",
    style: "SOLITAIRE",
    weightGrams: "3.40",
    isFeatured: false,
    imageAccent: "#B22222",
  },
  {
    name: "Ivy Emerald Band Ring",
    slug: "ivy-emerald-band-ring",
    description:
      "A sleek 18K yellow gold band accented with emerald stones for a subtle sweep of green. Its low, comfortable profile makes it easy to wear every day, while the stones add quiet interest up close. A refined take on the classic band.",
    basePrice: 99900,
    metal: "YELLOW_GOLD",
    purity: "18K",
    stone: "EMERALD",
    style: "BAND",
    weightGrams: "2.90",
    isFeatured: false,
    imageAccent: "#3C9D6A",
  },
  {
    name: "Opalina Vintage Diamond Ring",
    slug: "opalina-vintage-diamond-ring",
    description:
      "Ornate vintage-inspired milgrain detailing frames a diamond centrepiece in platinum. The fine texture and cool metal give the ring an antique character with a crisp, polished finish. Made for anyone drawn to old-world romance.",
    basePrice: 174900,
    metal: "PLATINUM",
    purity: "950",
    stone: "DIAMOND",
    style: "VINTAGE",
    weightGrams: "4.20",
    isFeatured: false,
    imageAccent: "#BFC5CC",
  },
  {
    name: "Serene Sapphire Solitaire Ring",
    slug: "serene-sapphire-solitaire-ring",
    description:
      "A calm, elegant sapphire solitaire set in cool 18K white gold. The uncluttered setting lets the deep blue stone take centre stage, with a slender band that feels light on the hand. Understated, timeless, and easy to love.",
    basePrice: 139900,
    metal: "WHITE_GOLD",
    purity: "18K",
    stone: "SAPPHIRE",
    style: "SOLITAIRE",
    weightGrams: "3.10",
    isFeatured: false,
    imageAccent: "#3A6EA5",
  },
  {
    name: "Petal Rose Gold Stackable Ring",
    slug: "petal-rose-gold-stackable-ring",
    description:
      "A delicate 14K rose gold band designed to stack beautifully with the rings you already love. Its soft blush tone and slim profile make it an easy layering piece, or a sweet standalone ring. A small everyday pleasure.",
    basePrice: 39900,
    metal: "ROSE_GOLD",
    purity: "14K",
    stone: "NONE",
    style: "STACKABLE",
    weightGrams: "1.50",
    isFeatured: false,
    imageAccent: "#E6A7A1",
  },
  {
    name: "Mira Silver Band Ring",
    slug: "mira-silver-band-ring",
    description:
      "A minimalist sterling silver band with a smooth, comfortable fit. Its clean profile works with everything from a stacked set to a single, simple ring. Everyday elegance, made to be lived in.",
    basePrice: 12900,
    metal: "SILVER",
    purity: "925",
    stone: "NONE",
    style: "BAND",
    weightGrams: "2.20",
    isFeatured: false,
    imageAccent: "#AEB4BA",
  },
  {
    name: "Dawn Diamond Halo Ring",
    slug: "dawn-diamond-halo-ring",
    description:
      "A radiant diamond halo ring in warm 18K yellow gold, designed to catch the light from every angle. The framed centre and bright band bring a soft glow to the hand, day or evening. A classic made for a new beginning.",
    basePrice: 169900,
    metal: "YELLOW_GOLD",
    purity: "18K",
    stone: "DIAMOND",
    style: "HALO",
    weightGrams: "3.90",
    isFeatured: false,
    imageAccent: "#E2C76B",
  },
  {
    name: "Ember Ruby Vintage Ring",
    slug: "ember-ruby-vintage-ring",
    description:
      "A romantic vintage setting showcases a glowing ruby in 14K yellow gold. Delicate detailing around the stone gives the ring depth and warmth, with a silhouette that feels collected rather than new. A ring to wear and pass on.",
    basePrice: 164900,
    metal: "YELLOW_GOLD",
    purity: "14K",
    stone: "RUBY",
    style: "VINTAGE",
    weightGrams: "4.00",
    isFeatured: false,
    imageAccent: "#C0392B",
  },
  {
    name: "Frost Platinum Stackable Ring",
    slug: "frost-platinum-stackable-ring",
    description:
      "A slim platinum stackable ring with a crisp, modern finish. Wear it solo for a clean metallic line or add it to a stack for a cool, collected look. Quietly versatile, and made for everyday.",
    basePrice: 89900,
    metal: "PLATINUM",
    purity: "950",
    stone: "NONE",
    style: "STACKABLE",
    weightGrams: "2.10",
    isFeatured: false,
    imageAccent: "#C7CCD1",
  },
  {
    name: "Noor Emerald Solitaire Ring",
    slug: "noor-emerald-solitaire-ring",
    description:
      "A striking emerald solitaire set on a luminous 18K white gold band. The rich green centre is held simply, letting the colour and depth of the stone take centre stage. A refined ring for someone who loves a little colour with their classics.",
    basePrice: 154900,
    metal: "WHITE_GOLD",
    purity: "18K",
    stone: "EMERALD",
    style: "SOLITAIRE",
    weightGrams: "3.30",
    isFeatured: false,
    imageAccent: "#2FA36B",
  },
];

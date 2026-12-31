import type { ReactNode } from "react";
import { Link } from "react-router";
import type { HomeSettings, PublicCategoryCard } from "../lib/homeApi";
import { categoryRules } from "../lib/categories";
import { CategoryDrawing } from "./CategoryDrawing";
import { MediaPlaceholder } from "./Atelier";
import { ResponsiveImage } from "./ResponsiveImage";

/**
 * Shop by category: four tiles, one per category. A real product photo when
 * the category has one, otherwise a drawn outline in the site's ink colour.
 */
const CATEGORY_SLUGS_WITH_PHOTO: string[] = ["rings", "wedding-rings", "necklaces", "earrings", "bracelets"];

export function ShopByCategorySection({ categories }: { categories: PublicCategoryCard[] }) {
  if (categories.length === 0) return null;
  return (
    <section aria-labelledby="shop-by-category-heading" className="bg-white py-14 sm:py-20">
      <div className="container-page">
        <h2 id="shop-by-category-heading" className="section-title">
          Shop by category
        </h2>
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:gap-x-6 lg:grid-cols-5">
          {categories.map((category) => {
            const rules = categoryRules(category.slug);
            const name = category.name || rules.name;
            const countLine =
              category.count > 0
                ? `${category.count} ${category.count === 1 ? rules.itemNoun : rules.itemNounPlural}`
                : rules.emptyMessage;
            return (
              <li key={category.slug} className="min-w-0">
                <Link to={category.path} className="group block">
                  <span className="relative block aspect-[4/5] w-full overflow-hidden bg-mist">
                    {CATEGORY_SLUGS_WITH_PHOTO.includes(category.slug) || category.imageUrl ? (
                      <ResponsiveImage
                        src={CATEGORY_SLUGS_WITH_PHOTO.includes(category.slug) ? `/images/category/${category.slug}.webp` : category.imageUrl!}
                        alt=""
                        width={800}
                        height={1000}
                        sizes="(min-width: 1024px) 23vw, 45vw"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-blue">
                        <CategoryDrawing category={category.slug} className="h-28 w-36" />
                      </span>
                    )}
                  </span>
                  <span className="mt-4 block font-display text-2xl leading-tight text-midnight underline decoration-transparent decoration-1 underline-offset-[6px] transition-colors group-hover:decoration-midnight/40">
                    {name}
                  </span>
                  <span className="mt-1 block text-[15px] leading-6 text-stone">{countLine}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

const PLACES = [
  "col-span-2 lg:col-span-6 lg:col-start-1 lg:row-span-2 lg:row-start-1",
  "lg:col-span-3 lg:col-start-7 lg:row-start-2 lg:self-end",
  "lg:col-span-3 lg:col-start-10 lg:row-start-2 lg:self-end",
];

function CardLink({ to, children }: { to: string; children: ReactNode }) {
  const className = "editorial-tile group block focus-visible:outline-offset-4";
  return to.startsWith("/") ? (
    <Link to={to} className={className}>
      {children}
    </Link>
  ) : (
    <a href={to} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

/**
 * Gift guide on a mist ground: the proposal large on the left, the other two
 * occasions smaller beside it, under the heading.
 */
export function GiftGuideSection({ settings }: { settings: HomeSettings }) {
  const links = settings.giftGuideLinks.slice(0, 3);
  const styleImages = settings.styleTiles.map((tile) => tile.imageUrl).filter(Boolean);
  const images = [
    settings.giftGuideImageUrl,
    styleImages[0] ?? null,
    styleImages[2] ?? styleImages[1] ?? null,
  ];

  return (
    <section
      id="gift-guide"
      className="scroll-mt-[116px] bg-mist py-14 sm:py-20 md:scroll-mt-[132px] lg:scroll-mt-24 lg:py-24"
      aria-labelledby="gift-guide-heading"
    >
      <div className="container-page grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-12 lg:gap-x-8">
        <div className="col-span-2 lg:col-span-6 lg:col-start-7 lg:row-start-1">
          <h2 id="gift-guide-heading" className="section-title">
            {settings.giftGuideHeading}
          </h2>
          <p className="mt-4 max-w-md text-base leading-7 text-stone">
            Buying it as a surprise? Borrow a ring they already wear and measure it on our{" "}
            <Link to="/ring-size-guide" className="text-link text-midnight">
              size guide
            </Link>
            .
          </p>
        </div>

        <ul className="contents" role="list">
          {links.map((link, index) => {
            const image = images[index] ?? null;
            const large = index === 0;
            return (
              <li key={link.id} className={`min-w-0 ${PLACES[index]}`}>
                <CardLink to={link.url}>
                  <span className="relative block aspect-[4/5] w-full overflow-hidden bg-paper">
                    {image ? (
                      <ResponsiveImage
                        src={image}
                        alt=""
                        width={800}
                        height={1000}
                        sizes={
                          large
                            ? "(min-width: 1024px) 48vw, 92vw"
                            : "(min-width: 1024px) 23vw, 45vw"
                        }
                        className="editorial-tile-img h-full w-full object-cover"
                      />
                    ) : (
                      <MediaPlaceholder label={link.title} />
                    )}
                  </span>
                  <span
                    className={`mt-4 block font-display leading-tight text-midnight underline decoration-midnight/25 decoration-1 underline-offset-[6px] transition-colors group-hover:decoration-midnight ${
                      large ? "text-3xl" : "text-xl"
                    }`}
                  >
                    {link.title}
                  </span>
                  <span className="mt-2 block max-w-sm text-[15px] leading-6 text-stone">
                    {link.text}
                  </span>
                </CardLink>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

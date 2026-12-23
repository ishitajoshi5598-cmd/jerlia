import { Link } from "react-router";
import type { HomeSettings } from "../lib/homeApi";
import { MediaPlaceholder } from "./Atelier";
import { ResponsiveImage } from "./ResponsiveImage";

/**
 * 5. Gift guide on a mist ground: three photo cards for the proposal,
 * an anniversary and just because.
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
      className="scroll-mt-[116px] bg-mist py-12 sm:py-16 md:scroll-mt-[132px] md:py-20 lg:scroll-mt-24"
      aria-labelledby="gift-guide-heading"
    >
      <div className="container-page">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="eyebrow">Gift guide</p>
            <h2 id="gift-guide-heading" className="section-title mt-2">
              {settings.giftGuideHeading}
            </h2>
          </div>
          <p className="max-w-xs text-sm leading-6 text-stone">
            Three occasions, three starting points. Every ring is made to order.
          </p>
        </div>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:gap-6">
          {links.map((link, index) => {
            const image = images[index] ?? null;
            const inner = (
              <>
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-paper">
                  {image ? (
                    <ResponsiveImage
                      src={image}
                      alt=""
                      width={800}
                      height={1000}
                      sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                      className="editorial-tile-img h-full w-full object-cover"
                    />
                  ) : (
                    <MediaPlaceholder label={link.title} />
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-xl leading-tight text-midnight">
                    {link.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-[13px] leading-6 text-stone">{link.text}</p>
                  <span className="mt-2 inline-flex min-h-[44px] items-center gap-2 text-[13px] font-medium text-blue">
                    Shop this edit <span aria-hidden="true">&rarr;</span>
                  </span>
                </div>
              </>
            );
            const cardClass =
              "editorial-tile group flex h-full flex-col overflow-hidden bg-white focus-visible:outline-offset-4";
            return (
              <li key={link.id} className="min-w-0">
                {link.url.startsWith("/") ? (
                  <Link to={link.url} className={cardClass}>
                    {inner}
                  </Link>
                ) : (
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cardClass}
                  >
                    {inner}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

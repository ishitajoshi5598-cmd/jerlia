import { Link } from "react-router";
import type { HomeSettings } from "../lib/homeApi";
import { ArchFrame, ArchPlaceholder, Ornament } from "./Atelier";
import { ResponsiveImage } from "./ResponsiveImage";

/** 10. Gift guide split: arch-framed photo left, three editable links right. */
export function GiftGuideSection({ settings }: { settings: HomeSettings }) {
  const hasImage = Boolean(settings.giftGuideImageUrl);
  const links = settings.giftGuideLinks.slice(0, 3);

  return (
    <section
      id="gift-guide"
      className="scroll-mt-[116px] bg-linen py-12 sm:py-16 md:scroll-mt-[132px] md:py-24 lg:scroll-mt-24"
      aria-labelledby="gift-guide-heading"
    >
      <div className="container-page">
        <div className="grid items-center gap-10 md:grid-cols-12 md:gap-14">
          <div className="min-w-0 md:col-span-6">
            <ArchFrame className="mx-auto aspect-[4/5] w-full max-w-[460px] md:max-w-none">
              {hasImage ? (
                <ResponsiveImage
                  src={settings.giftGuideImageUrl ?? ""}
                  alt={settings.giftGuideHeading}
                  width={1000}
                  height={1250}
                  sizes="(min-width: 768px) 45vw, 92vw"
                  className="h-full w-full object-cover"
                />
              ) : (
                <ArchPlaceholder label="Gift guide" />
              )}
            </ArchFrame>
          </div>

          <div className="min-w-0 md:col-span-6">
            <p className="label-caps">{settings.giftGuideLabel}</p>
            <h2
              id="gift-guide-heading"
              className="mt-4 font-display text-3xl leading-[1.05] text-olive sm:text-4xl md:text-5xl"
            >
              {settings.giftGuideHeading}
            </h2>
            <div className="mt-5">
              <Ornament />
            </div>

            <ul className="mt-8 border-t border-hairline">
              {links.map((link) => {
                const rowClass =
                  "group flex min-h-[72px] items-start justify-between gap-6 border-b border-hairline py-5 transition-colors hover:bg-parchment focus-visible:outline-offset-[-2px]";
                const inner = (
                  <>
                    <span className="min-w-0">
                      <span className="block font-display text-2xl leading-tight text-olive">
                        {link.title}
                      </span>
                      <span className="mt-1.5 block text-sm leading-6 text-stone">
                        {link.text}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="mt-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center text-lg text-brass transition-transform group-hover:translate-x-1"
                    >
                      &rarr;
                    </span>
                  </>
                );
                return (
                  <li key={link.id}>
                    {link.url.startsWith("/") ? (
                      <Link to={link.url} className={rowClass}>
                        {inner}
                      </Link>
                    ) : (
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={rowClass}
                      >
                        {inner}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

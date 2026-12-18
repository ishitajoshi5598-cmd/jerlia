import { Link } from "react-router";
import type { GalleryTileSetting } from "../lib/homeApi";

type Props = {
  tile: GalleryTileSetting;
  className?: string;
};

export function isRenderableGalleryTile(
  tile: GalleryTileSetting
): tile is GalleryTileSetting & { imageUrl: string; linkUrl: string } {
  return Boolean(tile.enabled && tile.imageUrl && tile.linkUrl);
}

/** Tall editorial "Shop the look" tile used in the Rings and home galleries. */
export function EditorialTile({ tile, className = "" }: Props) {
  if (!isRenderableGalleryTile(tile)) return null;

  const label = tile.label ?? "Shop the look";
  const accessibleLabel = tile.label ? `${tile.label} — Shop the look` : "Shop the look";

  const inner = (
    <>
      <img
        src={tile.imageUrl}
        alt=""
        width={900}
        height={1200}
        loading="lazy"
        decoding="async"
        className="editorial-tile-img absolute inset-0 h-full w-full object-cover"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-ink-900/85 via-ink-900/20 to-transparent"
        aria-hidden="true"
      />
      <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-6">
        {tile.label ? (
          <p className="font-serif text-2xl font-medium leading-tight sm:text-3xl">{label}</p>
        ) : null}
        <span className="mt-2 inline-flex min-h-[44px] items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-white/95">
          Shop the look <span aria-hidden="true">&rarr;</span>
        </span>
      </div>
    </>
  );

  const linkClass = `editorial-tile group relative block h-full w-full overflow-hidden bg-ink-900 focus-visible:outline-offset-[-2px] ${className}`;

  if (tile.linkUrl.startsWith("/")) {
    return (
      <Link to={tile.linkUrl} className={linkClass} aria-label={accessibleLabel}>
        {inner}
      </Link>
    );
  }

  return (
    <a
      href={tile.linkUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
      aria-label={accessibleLabel}
    >
      {inner}
    </a>
  );
}

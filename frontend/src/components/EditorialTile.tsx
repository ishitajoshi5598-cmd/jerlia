import { Link } from "react-router";
import type { GalleryTileSetting } from "../lib/homeApi";
import { ResponsiveImage } from "./ResponsiveImage";

type Props = {
  tile: GalleryTileSetting;
  className?: string;
};

export function isRenderableGalleryTile(
  tile: GalleryTileSetting
): tile is GalleryTileSetting & { imageUrl: string; linkUrl: string } {
  return Boolean(tile.enabled && tile.imageUrl && tile.linkUrl);
}

/** Arch editorial "Shop the look" tile used in the Rings gallery. */
export function EditorialTile({ tile, className = "" }: Props) {
  if (!isRenderableGalleryTile(tile)) return null;

  const label = tile.label ?? "Shop the look";
  const accessibleLabel = tile.label ? `${tile.label} - Shop the look` : "Shop the look";

  const inner = (
    <>
      <ResponsiveImage
        src={tile.imageUrl}
        alt=""
        width={900}
        height={1200}
        sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
        ariaHidden
        className="editorial-tile-img absolute inset-0 h-full w-full object-cover"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-olive/85 via-olive/20 to-transparent"
        aria-hidden="true"
      />
      <div className="absolute inset-x-0 bottom-0 p-5 text-linen sm:p-6">
        {tile.label ? (
          <p className="font-display text-2xl leading-tight sm:text-3xl">{label}</p>
        ) : null}
        <span className="mt-2 inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-linen/95">
          Shop the look <span aria-hidden="true">&rarr;</span>
        </span>
      </div>
    </>
  );

  const linkClass = `editorial-tile arch-frame group relative block h-full w-full !border-0 !bg-olive focus-visible:outline-offset-[-2px] ${className}`;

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

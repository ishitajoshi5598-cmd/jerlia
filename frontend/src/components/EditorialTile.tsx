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

/** Editorial photo tile used in the Rings gallery. */
export function EditorialTile({ tile, className = "" }: Props) {
  if (!isRenderableGalleryTile(tile)) return null;

  const label = tile.label ?? "See the rings";
  const accessibleLabel = tile.label ? `${tile.label}, see the rings` : "See the rings";

  const inner = (
    <>
      <ResponsiveImage
        src={tile.imageUrl}
        alt=""
        width={900}
        height={1200}
        sizes="(min-width: 1024px) 50vw, 100vw"
        ariaHidden
        className="editorial-tile-img absolute inset-0 h-full w-full object-cover"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-midnight/85 via-midnight/20 to-transparent"
        aria-hidden="true"
      />
      <div className="absolute inset-x-0 bottom-0 p-5 text-paper sm:p-6">
        {tile.label ? (
          <p className="font-display text-2xl leading-tight sm:text-3xl">{label}</p>
        ) : null}
        <span className="mt-2 inline-flex min-h-[44px] items-center text-sm font-medium text-paper underline decoration-paper/50 underline-offset-[6px]">
          See the rings
        </span>
      </div>
    </>
  );

  const linkClass = `editorial-tile group relative block h-full w-full bg-midnight focus-visible:outline-offset-[-2px] ${className}`;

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

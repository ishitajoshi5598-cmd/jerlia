import { Fragment, useEffect, useRef, useState } from "react";
import { ResponsiveImage } from "./ResponsiveImage";
import { RingSpin } from "./RingSpin";
import { ShapeIcon } from "./ShapeIcon";
import type { ProductImage } from "../lib/types";

type Props = {
  images: ProductImage[];
  shape: string | null;
  name: string;
  /** A film of the ring turning, shown with the photos. */
  videoUrl?: string | null;
  /** Words on one of the pictures, such as the stone shown in it. */
  note?: { index: number; text: string } | null;
  onOpen: (index: number) => void;
};

function Note({ text }: { text: string }) {
  return (
    <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[13px] font-medium text-midnight">
      {text}
    </span>
  );
}

/** Phones swipe through the photos; computers scroll down through all of them. */
export function RingGallery({ images, shape, name, videoUrl, note, onOpen }: Props) {
  const strip = useRef<HTMLDivElement | null>(null);
  const [current, setCurrent] = useState(0);

  // A new metal can bring a new set of photos.
  useEffect(() => {
    setCurrent(0);
    strip.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [images]);

  if (images.length === 0 && videoUrl) {
    return (
      <div className="-mx-5 aspect-square sm:-mx-8 lg:mx-0">
        <RingSpin src={videoUrl} name={name} canDrag />
      </div>
    );
  }

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-4 bg-mist text-blue lg:aspect-square">
        <ShapeIcon shape={shape ?? ""} className="h-20 w-20 lg:h-28 lg:w-28" />
        <p className="text-sm text-stone">Photo coming soon</p>
      </div>
    );
  }

  const slides = images.length + (videoUrl ? 1 : 0);
  return (
    <>
      <div className="relative -mx-5 sm:-mx-8 lg:hidden">
        <div
          ref={strip}
          role="group"
          tabIndex={0}
          aria-label={`Ring photos, ${images.length} in total. Swipe to see more.`}
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget;
            if (clientWidth > 0) setCurrent(Math.round(scrollLeft / clientWidth));
          }}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-mist"
        >
          {images.map((image, index) => (
            <Fragment key={`${image.url}-${index}`}>
              <button
                type="button"
                onClick={() => onOpen(index)}
                aria-label={`Enlarge photo ${index + 1}: ${image.altText}`}
                className="relative aspect-square w-full shrink-0 snap-center snap-always sm:aspect-[4/3]"
              >
                <ResponsiveImage
                  src={image.url}
                  alt={image.altText}
                  width={1000}
                  height={1000}
                  sizes="100vw"
                  loading={index === 0 ? "eager" : "lazy"}
                  className="h-full w-full object-cover"
                />
                {note?.index === index ? <Note text={note.text} /> : null}
              </button>
              {index === 0 && videoUrl ? (
                <div className="aspect-square w-full shrink-0 snap-center snap-always sm:aspect-[4/3]">
                  <RingSpin src={videoUrl} name={name} canDrag={false} />
                </div>
              ) : null}
            </Fragment>
          ))}
        </div>
        {slides > 1 ? (
          <>
            <span className="pointer-events-none absolute bottom-4 right-4 bg-midnight/85 px-2.5 py-1 text-[13px] font-medium tabular-nums text-paper">
              {current + 1} / {slides}
            </span>
            <div className="flex gap-1 px-5 pt-2 sm:px-8" aria-hidden="true">
              {Array.from({ length: slides }, (_, index) => (
                <span
                  key={index}
                  className={`h-[3px] flex-1 transition-colors ${
                    index === current ? "bg-blue" : "bg-line"
                  }`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      <div className="hidden lg:block">
        {videoUrl ? (
          <div className="mb-2 aspect-square">
            <RingSpin src={videoUrl} name={name} canDrag />
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          {images.map((image, index) => {
            const wide = index === 0 && images.length % 2 === 1;
            return (
              <button
                key={`${image.url}-${index}`}
                type="button"
                onClick={() => onOpen(index)}
                aria-label={`Enlarge photo ${index + 1}: ${image.altText}`}
                className={`detail-zoom relative block cursor-zoom-in overflow-hidden bg-mist ${
                  wide ? "col-span-2 aspect-square" : "aspect-[4/5]"
                }`}
              >
                <ResponsiveImage
                  src={image.url}
                  alt={image.altText}
                  width={wide ? 1200 : 800}
                  height={wide ? 1200 : 1000}
                  sizes={wide ? "56vw" : "28vw"}
                  loading={index < 2 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : undefined}
                  className="h-full w-full object-cover"
                />
                {note?.index === index ? <Note text={note.text} /> : null}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

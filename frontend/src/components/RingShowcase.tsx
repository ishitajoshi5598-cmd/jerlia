import { useEffect, useState } from "react";
import { Link } from "react-router";
import { API_BASE } from "../lib/apiBase";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import type { Product } from "../lib/types";

type Photo = { slug: string; name: string; url: string };

function useRingPhotos() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/products?category=rings&limit=24&page=1&sort=newest`)
      .then((res) => (res.ok ? (res.json() as Promise<{ items: Product[] }>) : null))
      .then((json) => {
        if (cancelled || !json) return;
        setPhotos(
          json.items.flatMap((p) => {
            const image = p.images.find((i) => !isPlaceholderRingImage(i.url));
            return image ? [{ slug: p.slug, name: p.name, url: image.url }] : [];
          }),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return photos;
}

const CAMPAIGN = [
  { to: "/rings", alt: "Model wearing a cluster ring" },
  { to: "/bracelets", alt: "Stacked sapphire bangles" },
  { to: "/earrings", alt: "Model wearing drop earrings" },
  { to: "/rings", alt: "Emerald and diamond ring" },
  { to: "/necklaces", alt: "Coloured stone necklace" },
  { to: "/earrings", alt: "Green and ruby flower earrings" },
  { to: "/rings", alt: "Model wearing rings and bracelets" },
  { to: "/rings", alt: "Row of pearl rings" },
  { to: "/bracelets", alt: "Emerald bracelet and ring" },
  { to: "/necklaces", alt: "Pearl and diamond pendant" },
  { to: "/bracelets", alt: "Stack of gold bangles" },
  { to: "/rings", alt: "Pink stone and diamond ring" },
];

/** A slow sliding row of campaign photos. Pauses on hover and focus. */
export function RingGallery() {
  const photos = CAMPAIGN.map((item, i) => ({ ...item, url: `/campaign/${i + 1}.webp` }));
  return (
    <section className="py-14" aria-labelledby="ring-gallery-heading">
      <h2 id="ring-gallery-heading" className="container-page mb-8 text-center font-display text-3xl uppercase tracking-wide text-midnight">
        Discover AaVeri
      </h2>
      <div className="overflow-hidden motion-reduce:overflow-x-auto">
        <ul className="ring-marquee flex w-max">
          {[...photos, ...photos].map((photo, index) => {
            const copy = index >= photos.length;
            return (
              <li key={index} className={`pr-1 ${copy ? "motion-reduce:hidden" : ""}`} aria-hidden={copy || undefined}>
                <Link to={photo.to} tabIndex={copy ? -1 : undefined} className="block h-80 w-64 overflow-hidden bg-mist md:h-[30rem] md:w-96">
                  <img src={photo.url} alt={photo.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** "Build your own" cards at the top of the Rings menu. */
export function RingStartCards() {
  const photos = useRingPhotos();
  const cards = [
    { to: "/build/ring", label: "Start with a setting" },
    { to: "/build/stone", label: "Start with a stone" },
    { to: "/rings", label: "Preset ring collection" },
    { to: "/contact", label: "Need help choosing?" },
  ];
  return (
    <div className="container-page grid grid-cols-4 gap-4 border-b border-line py-5">
      {cards.map((card, index) => (
        <Link key={card.to} to={card.to} className="flex h-24 items-center gap-3 overflow-hidden rounded-lg bg-paper px-3 text-midnight hover:underline">
          {photos[index] ? <img src={photos[index].url} alt="" className="h-20 w-20 rounded object-cover" /> : null}
          <span className="text-sm font-medium">{card.label}</span>
        </Link>
      ))}
    </div>
  );
}

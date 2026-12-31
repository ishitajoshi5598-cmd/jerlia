import { DiamondShape } from "./graphics/DiamondShape";
import { Link } from "react-router";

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
  const photos = CAMPAIGN.map((item, i) => ({ ...item, url: `/images/campaign/${i + 1}.webp` }));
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

/** "Build your own" links at the top of the Rings menu. Drawn in SVG, so they appear at once. */
export function RingStartCards() {
  const cards = [
    { to: "/build/ring", label: "Start with a setting", shape: "OVAL" },
    { to: "/build/stone", label: "Start with a stone", shape: "ROUND" },
    { to: "/rings", label: "Preset ring collection", shape: "PEAR" },
    { to: "/ready-to-ship", label: "Ready to ship", shape: "EMERALD" },
    { to: "/contact", label: "Need help choosing?", shape: "HEART" },
  ];
  return (
    <div className="container-page flex flex-wrap gap-3 border-b border-line py-3">
      {cards.map((card) => (
        <Link key={card.to} to={card.to} className="flex h-11 items-center gap-2 rounded-full border border-line bg-white pl-3 pr-5 text-midnight hover:border-blue">
          <DiamondShape shape={card.shape} className="h-6 w-6 text-blue" />
          <span className="text-sm font-medium">{card.label}</span>
        </Link>
      ))}
    </div>
  );
}

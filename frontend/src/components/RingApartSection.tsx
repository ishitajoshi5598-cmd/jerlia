import { useRef, useState } from "react";
import { Link } from "react-router";
import { useSeenOnce } from "../lib/useInView";
import { RING_APART_CARAT, RING_APART_SIZE, RingApart, type RingPart } from "./graphics/RingApart";

const PARTS: Array<{
  id: RingPart;
  name: string;
  text: string;
  link: { to: string; label: string };
}> = [
  {
    id: "stone",
    name: "The stone",
    text: "Diamond, ruby, emerald or sapphire, in twelve shapes. Carat is weight, so two stones of one carat can differ a lot in size.",
    link: { to: "/shapes", label: "Compare the shapes" },
  },
  {
    id: "setting",
    name: "The setting",
    text: "The claws and rails that hold the stone. A solitaire shows one stone alone, a halo surrounds it with smaller ones.",
    link: { to: "/rings?style=SOLITAIRE", label: "See solitaires" },
  },
  {
    id: "band",
    name: "The band",
    text: "Gold in three colours, platinum or silver. The size is the distance across the inside, so measure before you order.",
    link: { to: "/ring-size-guide", label: "Measure your size" },
  },
];

/**
 * The ring taken apart. It arrives in one piece and opens as the reader
 * reaches it; pointing at a part, in the drawing or the list, lifts it out.
 */
export function RingApartSection() {
  const figureRef = useRef<HTMLDivElement | null>(null);
  const seen = useSeenOnce(figureRef);
  const [part, setPart] = useState<RingPart | null>(null);

  return (
    <section
      aria-labelledby="ring-apart-heading"
      className="on-dark overflow-hidden bg-midnight py-14 text-paper sm:py-20 lg:py-24"
    >
      <div className="container-page grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div
          ref={figureRef}
          className="mx-auto w-full max-w-[340px] lg:col-span-5 lg:max-w-[430px]"
        >
          <RingApart apart={seen} part={part} onPick={setPart} />
        </div>

        <div className="min-w-0 lg:col-span-7">
          <h2 id="ring-apart-heading" className="section-title">
            One ring, taken apart
          </h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-paper/80">
            Three parts decide how a ring looks, how it wears and what it costs. This one is a{" "}
            {RING_APART_CARAT} carat round on a US size {RING_APART_SIZE} band, drawn to scale.
          </p>

          <ul className="mt-8 border-t border-paper/20" onPointerLeave={() => setPart(null)}>
            {PARTS.map((item) => {
              const active = part === item.id;
              return (
                <li
                  key={item.id}
                  className={`border-b border-paper/20 py-5 transition-colors duration-300 sm:grid sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6 ${
                    active ? "border-paper/60" : ""
                  }`}
                  onPointerEnter={() => setPart(item.id)}
                  onFocus={() => setPart(item.id)}
                  onBlur={() => setPart(null)}
                >
                  <h3 className="text-2xl leading-tight text-paper">{item.name}</h3>
                  <div className="mt-2 sm:mt-0.5">
                    <p className="max-w-lg text-[15px] leading-6 text-paper/80">{item.text}</p>
                    <Link to={item.link.to} className="link-more mt-1">
                      {item.link.label}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

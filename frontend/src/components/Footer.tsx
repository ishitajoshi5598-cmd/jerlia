import Wordmark from "./graphics/Wordmark";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { fetchFooterPages, type CustomPageLink } from "../lib/customPageApi";
import { NewsletterForm } from "./NewsletterForm";

const FOOTER_GROUPS = [
  {
    heading: "Shop",
    links: [
      { to: "/ready-to-ship", label: "Ready to ship" },
      { to: "/rings", label: "Rings" },
      { to: "/wedding-rings", label: "Wedding rings" },
      { to: "/necklaces", label: "Necklaces" },
      { to: "/bracelets", label: "Bracelets" },
      { to: "/earrings", label: "Earrings" },
      { to: "/shapes", label: "Shop by shape" },
      { to: "/rings?style=SOLITAIRE", label: "Solitaires" },
      { to: "/rings?metal=YELLOW_GOLD", label: "Yellow gold" },
      { to: "/rings?metal=WHITE_GOLD", label: "White gold" },
    ],
  },
  {
    heading: "Help",
    links: [
      { to: "/ring-size-guide", label: "Ring size guide" },
      { to: "/track", label: "Track your order" },
      { to: "/shipping", label: "Shipping" },
      { to: "/returns", label: "Returns" },
      { to: "/contact", label: "Contact" },
    ],
  },
];

const SMALL_LINKS = [
  { to: "/about", label: "About Aaveri" },
  { to: "/terms", label: "Terms and conditions" },
  { to: "/privacy", label: "Privacy policy" },
];

const linkClass =
  "inline-flex min-h-[44px] items-center text-[15px] text-paper/85 underline decoration-transparent decoration-1 underline-offset-[5px] transition-colors hover:text-paper hover:decoration-paper/60";

/** Footer on midnight: one line about the shop, the letter, and the links. */
export function Footer() {
  const { pathname } = useLocation();
  const flush = pathname === "/";
  const [ownPages, setOwnPages] = useState<CustomPageLink[]>([]);

  useEffect(() => {
    let current = true;
    void fetchFooterPages().then((pages) => {
      if (current) setOwnPages(pages);
    });
    return () => {
      current = false;
    };
  }, []);

  const smallLinks = [
    ...SMALL_LINKS,
    ...ownPages.map((page) => ({ to: `/pages/${page.slug}`, label: page.title })),
  ];
  return (
    <footer className={`${flush ? "" : "mt-20 md:mt-28"} on-dark bg-midnight text-paper`}>
      <div className="container-page pb-8 pt-14 md:pt-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <p className="max-w-xl font-display text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] leading-[1.12]">
              Rings, wedding rings, necklaces and earrings made to order in India, and sent insured
              to the USA.
            </p>
            <h2 className="mt-10 text-xl leading-tight">The Aaveri letter</h2>
            <p className="mt-2 max-w-md text-[15px] leading-6 text-paper/80">
              New pieces, how they are made and how to look after them. Sent now and then.
            </p>
            <NewsletterForm className="mt-4 max-w-md" />
          </div>

          <div className="grid grid-cols-2 gap-8 lg:col-span-5 lg:col-start-8">
            {FOOTER_GROUPS.map((group) => (
              <nav key={group.heading} aria-label={group.heading}>
                <h2 className="text-xl leading-tight">{group.heading}</h2>
                <ul className="mt-2">
                  {group.links.map((link) => (
                    <li key={link.to}>
                      <Link to={link.to} className={linkClass}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-x-8 gap-y-2 border-t border-paper/20 pt-5 md:flex-row md:items-center">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 text-paper"
            aria-label="Aaveri home"
          >
            <Wordmark className="h-7 text-paper" />
          </Link>
          <ul className="flex flex-wrap gap-x-6 md:ml-auto">
            {smallLinks.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className={`${linkClass} text-[13px]`}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-[13px] leading-6 text-paper/75">
            &copy; {new Date().getFullYear()} Aaveri. Prices in US dollars.
          </p>
        </div>
      </div>
    </footer>
  );
}

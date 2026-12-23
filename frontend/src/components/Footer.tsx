import { Link, useLocation } from "react-router";
import { JerliaMark } from "./graphics/JerliaMark";
import { NewsletterForm } from "./NewsletterForm";

const FOOTER_COLUMNS = [
  {
    heading: "Shop",
    links: [
      { to: "/rings", label: "All rings" },
      { to: "/shapes", label: "Shop by shape" },
      { to: "/ring-size-guide", label: "Ring size guide" },
    ],
  },
  {
    heading: "Collection",
    links: [
      { to: "/rings?metal=YELLOW_GOLD", label: "Yellow gold" },
      { to: "/rings?metal=WHITE_GOLD", label: "White gold" },
      { to: "/rings?style=SOLITAIRE", label: "Solitaire" },
    ],
  },
  {
    heading: "Help",
    links: [
      { to: "/track", label: "Track your order" },
      { to: "/contact", label: "Contact" },
      { to: "/shipping", label: "Shipping" },
      { to: "/returns", label: "Returns" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { to: "/terms", label: "Terms and Conditions" },
      { to: "/privacy", label: "Privacy Policy" },
    ],
  },
];

/** Footer: midnight ground, paper text, four link columns and the letter. */
export function Footer() {
  const { pathname } = useLocation();
  const flush = pathname === "/";
  return (
    <footer
      className={`${flush ? "" : "mt-20 md:mt-28"} on-dark border-t border-midnight bg-midnight text-paper`}
    >
      <div className="container-page py-12 md:py-16">
        <div className="grid gap-10 border-b border-paper/15 pb-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2.5 text-paper"
              aria-label="Jerlia home"
            >
              <JerliaMark className="h-7 w-7 text-serenity" />
              <span className="font-display text-xl leading-none">Jerlia</span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-6 text-paper/75">
              Rings in gold, platinum and silver with diamonds and coloured stones. Made to
              order in India, insured to the USA. Prices in USD.
            </p>
          </div>

          <div className="lg:col-span-6 lg:col-start-7">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-serenity">
              The Jerlia letter
            </p>
            <p className="mt-2 max-w-md text-sm leading-6 text-paper/75">
              New rings, how they are made and care notes. Sent occasionally.
            </p>
            <NewsletterForm tone="dark" compact className="mt-4 max-w-md" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-10 md:grid-cols-4">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-serenity">
                {column.heading}
              </h2>
              <ul className="mt-3">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.to}`}>
                    <Link
                      to={link.to}
                      className="flex min-h-[44px] items-center text-sm text-paper/85 transition-colors hover:text-serenity hover:underline hover:decoration-serenity/70 hover:underline-offset-4"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-paper/15 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs tracking-[0.06em] text-paper/70">
            &copy; {new Date().getFullYear()} Jerlia. All rights reserved.
          </p>
          <p className="text-xs tracking-[0.06em] text-paper/70">
            Prices in USD &middot; Duties shown at checkout
          </p>
        </div>
      </div>
    </footer>
  );
}

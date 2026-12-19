import { Link, useLocation } from "react-router";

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

/** 14. Footer on olive-night with lime labels, linen links and a ◆ ornament. */
export function Footer() {
  const { pathname } = useLocation();
  const flush = pathname === "/";
  return (
    <footer
      className={`${flush ? "" : "mt-20 md:mt-28"} border-t border-lime/20 bg-olive text-linen`}
    >
      <div className="container-page py-12 md:py-16">
        <div className="flex flex-col gap-8 border-b border-lime/15 pb-10 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-2xl uppercase tracking-[0.28em] text-lime">
              Jerlia
            </p>
            <p className="mt-3 max-w-md font-accent text-lg italic leading-7 text-linen/85">
              Rings designed with intention, handcrafted in India, and made to be kept.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-linen/75">
            <span aria-hidden="true" className="text-[9px] text-lime">
              &#9670;
            </span>
            <span className="text-lime">Prices shown in USD</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-10 md:grid-cols-4">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-lime">
                {column.heading}
              </h2>
              <ul className="mt-3">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.to}`}>
                    <Link
                      to={link.to}
                      className="flex min-h-[44px] items-center text-sm text-linen/85 transition-colors hover:text-lime hover:underline hover:decoration-lime/70 hover:underline-offset-4"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs tracking-[0.08em] text-linen/70">
            &copy; {new Date().getFullYear()} Jerlia. All rights reserved.
          </p>
          <span aria-hidden="true" className="inline-flex items-center gap-3 text-lime/70">
            <span className="block h-px w-10 bg-lime/30" />
            <span className="text-[9px]">&#9670;</span>
            <span className="block h-px w-10 bg-lime/30" />
          </span>
        </div>
      </div>
    </footer>
  );
}

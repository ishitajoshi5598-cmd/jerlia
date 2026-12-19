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

/** 15. Footer on sapphire-deep with gold labels. */
export function Footer() {
  const { pathname } = useLocation();
  const flush = pathname === "/";
  return (
    <footer
      className={`${flush ? "" : "mt-20 md:mt-28"} border-t border-gold/30 bg-sapphire-deep text-pearl`}
    >
      <div className="container-page py-12 md:py-16">
        <div className="flex flex-col gap-8 border-b border-gold/25 pb-10 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-3xl font-medium tracking-[0.04em] text-gold-soft">
              Jerlia
            </p>
            <p className="mt-3 max-w-md font-accent text-lg italic leading-7 text-pearl/80">
              Rings designed with intention, handcrafted in India, and made to be kept.
            </p>
          </div>
          <p className="text-xs uppercase tracking-[0.18em] text-gold-soft/80">
            Prices shown in USD
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-10 md:grid-cols-4">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <h2 className="text-[11px] font-medium uppercase tracking-[0.2em] text-gold-soft">
                {column.heading}
              </h2>
              <ul className="mt-3">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.to}`}>
                    <Link
                      to={link.to}
                      className="flex min-h-[44px] items-center text-sm text-pearl/75 transition-colors hover:text-gold-soft hover:underline hover:decoration-gold/60 hover:underline-offset-4"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="text-xs tracking-[0.08em] text-pearl/50">
          &copy; {new Date().getFullYear()} Jerlia. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

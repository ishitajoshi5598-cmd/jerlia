import { Link, useLocation } from "react-router";

const FOOTER_COLUMNS = [
  {
    heading: "Shop",
    links: [
      { to: "/rings", label: "All rings" },
      { to: "/#new-rings", label: "New arrivals" },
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

export function Footer() {
  const { pathname } = useLocation();
  // The home page ends with a full-width banner, so the footer sits flush
  // against it instead of leaving an empty gap above the border.
  const flush = pathname === "/";
  return (
    <footer
      className={
        flush
          ? "border-t border-line bg-ivory-50"
          : "mt-20 border-t border-line bg-ivory-50 md:mt-28"
      }
    >
      <div className="container-page py-12 md:py-16">
        <div className="flex flex-col gap-10 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-serif text-3xl font-medium tracking-[0.02em] text-ink-900">Jerlia</p>
            <p className="mt-3 max-w-md text-sm leading-6 text-ink-700">
              Rings designed with intention, handcrafted in India, and made to be kept.
            </p>
          </div>
          <p className="text-sm text-ink-600">Prices shown in USD.</p>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-10 md:grid-cols-4">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <h2 className="label-caps">{column.heading}</h2>
              <ul className="mt-2">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.to}`}>
                    <Link
                      to={link.to}
                      className="flex min-h-[44px] items-center text-sm text-ink-700 hover:text-ink-900 hover:underline hover:decoration-gold hover:underline-offset-4"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="text-xs text-ink-500">
          &copy; {new Date().getFullYear()} Jerlia. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

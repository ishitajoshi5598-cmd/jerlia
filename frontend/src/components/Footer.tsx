import { Link } from "react-router";

export function Footer() {
  return (
    <footer className="border-t border-line bg-ivory-100 mt-16 md:mt-24">
      <div className="container-page py-12 md:py-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-serif text-3xl tracking-[0.08em] text-ink-900">Jerlia</p>
            <p className="mt-4 max-w-sm text-sm leading-7 text-ink-700">
              Fine rings, thoughtfully made. Crafted to be worn, loved, and kept.
            </p>
          </div>
          <div className="md:col-span-3">
            <h2 className="text-xs tracking-wideish uppercase text-ink-500">Customer care</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/contact">Contact</Link></li>
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/shipping">Shipping</Link></li>
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/returns">Returns</Link></li>
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/terms">Terms and Conditions</Link></li>
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/privacy">Privacy Policy</Link></li>
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/ring-size-guide">Ring size guide</Link></li>
            </ul>
          </div>
          <div className="md:col-span-4">
            <h2 className="text-xs tracking-wideish uppercase text-ink-500">The collection</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/rings">All rings</Link></li>
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/rings?metal=YELLOW_GOLD">Yellow gold</Link></li>
              <li><Link className="text-ink-900 hover:text-emerald-800" to="/rings?style=SOLITAIRE">Solitaire</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 pt-6 border-t border-line flex flex-col sm:flex-row gap-3 justify-between text-xs text-ink-500">
          <p>&copy; {new Date().getFullYear()} Jerlia. All rights reserved.</p>
          <p>Prices shown in USD.</p>
        </div>
      </div>
    </footer>
  );
}

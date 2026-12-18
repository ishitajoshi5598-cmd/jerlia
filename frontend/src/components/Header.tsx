import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { CART_UPDATED_EVENT, cartCount, lineKey, readCart, removeCartItem, setCartItemQuantity } from "../lib/cart";
import { fetchCartQuote, mergeCartWithQuote, type CartLine } from "../lib/cartApi";
import { CartDrawer } from "./CartDrawer";

const MENU_LINKS = [
  { to: "/rings", label: "Rings" },
  { to: "/ring-size-guide", label: "Ring size guide" },
  { to: "/shipping", label: "Shipping" },
  { to: "/returns", label: "Returns" },
  { to: "/contact", label: "Contact" },
  { to: "/terms", label: "Terms and Conditions" },
  { to: "/privacy", label: "Privacy Policy" },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(() => cartCount(readCart()));
  const [bagBounce, setBagBounce] = useState(false);
  const previousCountRef = useRef(count);
  const [cartOpen, setCartOpen] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const cartButtonRef = useRef<HTMLButtonElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const syncCount = useCallback(() => {
    setCount(cartCount(readCart()));
  }, []);

  useEffect(() => {
    syncCount();
    window.addEventListener("storage", syncCount);
    window.addEventListener(CART_UPDATED_EVENT, syncCount);
    return () => {
      window.removeEventListener("storage", syncCount);
      window.removeEventListener(CART_UPDATED_EVENT, syncCount);
    };
  }, [syncCount]);

  // Small bounce on the bag icon when the item count increases.
  useEffect(() => {
    if (count > previousCountRef.current) {
      setBagBounce(true);
      const timer = window.setTimeout(() => setBagBounce(false), 560);
      previousCountRef.current = count;
      return () => window.clearTimeout(timer);
    }
    previousCountRef.current = count;
  }, [count]);

  const loadCart = useCallback(async () => {
    const cart = readCart();
    setCount(cartCount(cart));
    if (cart.length === 0) {
      setLines([]);
      setCartError(null);
      setCartLoading(false);
      return;
    }
    setCartLoading(true);
    setCartError(null);
    try {
      const quotes = await fetchCartQuote(cart);
      setLines(mergeCartWithQuote(cart, quotes));
    } catch (e) {
      setCartError(e instanceof Error ? e.message : "Unable to load cart.");
      setLines(
        cart.map((item) => ({
          key: lineKey(item),
          item,
          variantId: item.variantId,
          quantity: item.quantity,
          quote: null,
        }))
      );
    } finally {
      setCartLoading(false);
    }
  }, []);

  useEffect(() => {
    if (cartOpen) void loadCart();
  }, [cartOpen, loadCart]);

  // Keep drawer in sync when cart changes while it's open
  useEffect(() => {
    if (!cartOpen) return;
    const onUpdate = () => { void loadCart(); };
    window.addEventListener(CART_UPDATED_EVENT, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [cartOpen, loadCart]);

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/rings?search=${encodeURIComponent(q)}` : "/rings");
    setSearchOpen(false);
    setMenuOpen(false);
  }

  function handleChangeQty(key: string, quantity: number, maxStock?: number) {
    setCartItemQuantity(key, quantity, maxStock);
  }

  function handleRemove(key: string) {
    removeCartItem(key);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="container-page">
        <div className="flex h-16 items-center justify-between gap-4 md:h-20">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center font-serif text-[1.7rem] font-medium tracking-[0.02em] text-ink-900 md:text-3xl"
            aria-label="Jerlia home"
          >
            Jerlia
          </Link>

          <div className="flex items-center gap-1 md:gap-7">
            <nav className="hidden md:block" aria-label="Primary">
              <NavLink
                to="/rings"
                className={({ isActive }) =>
                  `inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-[11px] font-medium uppercase tracking-wideish ${
                    isActive ? "text-ink-900 underline underline-offset-8" : "text-ink-900 hover:text-ink-500"
                  }`
                }
              >
                Rings
              </NavLink>
            </nav>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center text-ink-900 hover:text-ink-500"
                aria-label={searchOpen ? "Close search" : "Open search"}
                aria-expanded={searchOpen}
                aria-controls="site-search"
                onClick={() => setSearchOpen((v) => !v)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                </svg>
              </button>
              <button
                ref={cartButtonRef}
                type="button"
                className="inline-flex h-11 items-center gap-2 px-2 text-ink-900 hover:text-ink-500"
                aria-label={`Bag, ${count} item${count === 1 ? "" : "s"}`}
                aria-haspopup="dialog"
                aria-expanded={cartOpen}
                aria-controls="cart-drawer"
                onClick={() => setCartOpen(true)}
              >
                <svg
                  className={bagBounce ? "bag-bounce" : undefined}
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="M6 8V6a6 6 0 1 1 12 0v2" /><path d="M3 8h18l-1 13H4L3 8Z" />
                </svg>
                <span className="text-[11px] tabular-nums" aria-hidden="true">{count}</span>
              </button>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center text-ink-900 hover:text-ink-500 md:hidden"
                aria-label="Open menu"
                aria-expanded={menuOpen}
                aria-controls="mobile-nav"
                onClick={() => setMenuOpen(true)}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {searchOpen && (
          <div id="site-search" className="border-t border-line py-4">
            <form onSubmit={onSearchSubmit} className="flex max-w-2xl gap-2" role="search">
              <label htmlFor="header-search" className="sr-only">Search rings</label>
              <input
                id="header-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search rings"
                className="input-base"
                autoFocus
              />
              <button type="submit" className="btn-primary shrink-0 px-5">
                Search
              </button>
            </form>
          </div>
        )}
      </div>

      {menuOpen && (
        <div id="mobile-nav" className="fixed inset-0 z-50 flex flex-col bg-paper md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="container-page flex h-16 shrink-0 items-center justify-between border-b border-line">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center font-serif text-[1.7rem] font-medium tracking-[0.02em] text-ink-900"
              onClick={() => setMenuOpen(false)}
            >
              Jerlia
            </Link>
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center text-ink-900"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              autoFocus
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <nav className="container-page flex-1 overflow-y-auto py-2" aria-label="Mobile">
            <ul>
              {MENU_LINKS.map((link) => (
                <li key={link.to} className="border-b border-line">
                  <Link
                    to={link.to}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[56px] items-center text-sm font-medium uppercase tracking-wideish text-ink-900 hover:text-ink-500"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        returnFocusRef={cartButtonRef}
        lines={lines}
        loading={cartLoading}
        error={cartError}
        onRetry={() => { void loadCart(); }}
        onChangeQty={handleChangeQty}
        onRemove={handleRemove}
      />
    </header>
  );
}

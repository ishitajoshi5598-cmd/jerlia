import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { CART_UPDATED_EVENT, cartCount, readCart, removeCartItem, setCartItemQuantity } from "../lib/cart";
import { fetchCartQuote, mergeCartWithQuote, type CartLine } from "../lib/cartApi";
import { CartDrawer } from "./CartDrawer";

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(() => cartCount(readCart()));
  const [cartOpen, setCartOpen] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const cartButtonRef = useRef<HTMLButtonElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
      const quotes = await fetchCartQuote(cart.map((c) => c.variantId));
      setLines(mergeCartWithQuote(cart, quotes));
    } catch (e) {
      setCartError(e instanceof Error ? e.message : "Unable to load cart.");
      setLines(cart.map((c) => ({ variantId: c.variantId, quantity: c.quantity, quote: null })));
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

  function handleChangeQty(variantId: number, quantity: number, maxStock?: number) {
    setCartItemQuantity(variantId, quantity, maxStock);
  }

  function handleRemove(variantId: number) {
    removeCartItem(variantId);
  }

  const navLink = (to: string, label: string) => (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `text-sm tracking-wide ${isActive ? "text-emerald-800" : "text-ink-900 hover:text-emerald-800"}`
      }
      onClick={() => setMenuOpen(false)}
    >
      {label}
    </NavLink>
  );

  return (
    <header className="border-b border-line bg-ivory-50">
      <div className="container-page">
        <div className="flex items-center justify-between gap-4 py-5 md:py-6">
          <button
            type="button"
            className="md:hidden p-2 -ml-2 text-ink-900"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>

          <Link to="/" className="font-serif text-3xl tracking-[0.08em] text-ink-900" aria-label="Jerlia home">
            Jerlia
          </Link>

          <nav className="hidden md:flex items-center gap-8" aria-label="Primary">
            {navLink("/rings", "Rings")}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              className="p-2 text-ink-900 hover:text-emerald-800"
              aria-label={searchOpen ? "Close search" : "Open search"}
              aria-expanded={searchOpen}
              aria-controls="site-search"
              onClick={() => setSearchOpen((v) => !v)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
              </svg>
            </button>
            <button
              ref={cartButtonRef}
              type="button"
              className="p-2 text-ink-900 hover:text-emerald-800 inline-flex items-center gap-2"
              aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}
              aria-haspopup="dialog"
              aria-expanded={cartOpen}
              aria-controls="cart-drawer"
              onClick={() => setCartOpen(true)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M6 8V6a6 6 0 1 1 12 0v2" /><path d="M3 8h18l-1 13H4L3 8Z" />
              </svg>
              <span className="text-sm tabular-nums" aria-hidden="true">{count}</span>
            </button>
          </div>
        </div>

        {searchOpen && (
          <div id="site-search" className="pb-5 md:pb-6">
            <form onSubmit={onSearchSubmit} className="flex gap-3 max-w-xl" role="search">
              <label htmlFor="header-search" className="sr-only">Search rings</label>
              <input
                id="header-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search rings..."
                className="w-full border border-line bg-ivory-50 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-500"
                autoFocus
              />
              <button type="submit" className="px-5 py-3 text-sm bg-emerald-800 text-ivory-50 hover:bg-emerald-700">
                Search
              </button>
            </form>
          </div>
        )}

        {menuOpen && (
          <nav id="mobile-nav" className="md:hidden border-t border-line py-4 flex flex-col gap-4" aria-label="Mobile">
            {navLink("/rings", "Rings")}
            {navLink("/contact", "Contact")}
            {navLink("/shipping", "Shipping")}
            {navLink("/returns", "Returns")}
            {navLink("/ring-size-guide", "Ring size guide")}
          </nav>
        )}
      </div>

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

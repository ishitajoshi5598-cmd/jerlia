import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { CART_UPDATED_EVENT, cartCount, lineKey, readCart, removeCartItem, setCartItemQuantity } from "../lib/cart";
import { fetchCartQuote, mergeCartWithQuote, type CartLine } from "../lib/cartApi";
import {
  DEFAULT_HOME_CONTENT,
  fetchHomeContent,
  type HomeContent,
} from "../lib/homeApi";
import {
  labelForMetal,
  labelForShape,
  labelForStyle,
  metalSwatchBackground,
} from "../lib/catalog";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";
import { ShapeIcon } from "./ShapeIcon";
import { StyleIcon } from "./StyleIcon";
import { CartDrawer } from "./CartDrawer";

const STYLE_MENU = ["SOLITAIRE", "HALO", "VINTAGE", "BAND", "STACKABLE"] as const;
const METAL_MENU = ["YELLOW_GOLD", "WHITE_GOLD", "ROSE_GOLD"] as const;
const MENU_IMAGE_FALLBACK = "/images/rings/aurora-solitaire-diamond-ring-1.svg";

type MegaMenuId = "rings" | "shapes";
type MobileGroupId = "rings" | "shape" | "style" | "metal" | "budget";

function Caret() {
  return (
    <svg
      width="9"
      height="9"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="mt-px"
    >
      <path d="m1.5 3 3.5 4 3.5-4" />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CountBadge({ count, tone = "light" }: { count?: number; tone?: "light" | "dark" }) {
  if (count === undefined || count <= 0) return null;
  return (
    <span
      className={`shrink-0 text-xs tabular-nums ${
        tone === "dark" ? "text-lime/85" : "text-stone"
      }`}
    >
      {count}
    </span>
  );
}

function navLinkClass(active: boolean): string {
  return `inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap px-2 text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors xl:px-2.5 ${
    active
      ? "text-olive underline decoration-lime decoration-[3px] underline-offset-[9px]"
      : "text-olive hover:text-brass"
  }`;
}

const megaSubLinkClass =
  "flex min-h-[44px] items-center justify-between gap-3 text-sm text-stone transition-colors hover:text-olive hover:underline hover:decoration-brass hover:underline-offset-4";

const quickLinkClass = (active: boolean) =>
  `inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-3 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors ${
    active
      ? "rounded-sm bg-lime/25 text-olive underline decoration-lime decoration-2 underline-offset-2"
      : "text-stone hover:text-olive"
  }`;

export function Header() {
  const [megaOpen, setMegaOpen] = useState<MegaMenuId | null>(null);
  const [canHover, setCanHover] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<MobileGroupId, boolean>>({
    rings: false,
    shape: false,
    style: false,
    metal: false,
    budget: false,
  });
  const [navContent, setNavContent] = useState<HomeContent>(DEFAULT_HOME_CONTENT);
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
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const ringsTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const shapesTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const suppressFocusOpenRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const reducedMotion = usePrefersReducedMotion();
  const { pathname, hash, key: locationKey } = location;

  // Mega menus hover-open only on devices with a real pointer. Touch devices
  // use the one-tap links instead.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  // Header mega-menu content (counts, shapes, gift-guide image).
  useEffect(() => {
    let cancelled = false;
    fetchHomeContent()
      .then((content) => {
        if (!cancelled) setNavContent(content);
      })
      .catch(() => {
        // Keep the empty defaults; static links still work.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Close menus whenever the route changes.
  useEffect(() => {
    setMegaOpen(null);
    setMenuOpen(false);
  }, [locationKey]);

  // Close the full-screen menu when the desktop header takes over.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (query.matches) setMenuOpen(false);
    };
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);

  // Full-screen menu: lock page scrolling while open.
  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  // Escape closes whichever menu is open and returns focus to its trigger.
  useEffect(() => {
    if (!megaOpen && !menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menuOpen) {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
      if (megaOpen) {
        const trigger = megaOpen === "rings" ? ringsTriggerRef : shapesTriggerRef;
        suppressFocusOpenRef.current = true;
        setMegaOpen(null);
        trigger.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [megaOpen, menuOpen]);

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

  const isRingsActive = pathname === "/rings" || pathname.startsWith("/rings/");
  const isShapesActive = pathname === "/shapes";
  const isGiftGuideActive = pathname === "/" && hash === "#gift-guide";
  const isEngravingActive = pathname === "/" && hash === "#engraving";
  const isSizeGuideActive = pathname === "/ring-size-guide";
  const isAboutActive = pathname === "/about";
  const isContactActive = pathname === "/contact";
  const isTrackActive = pathname === "/track" || pathname.startsWith("/track/");

  function closeMenus() {
    setMegaOpen(null);
    setMenuOpen(false);
  }

  // Gift guide / Engraving links scroll to the section on the home page, even
  // when the visitor is already there (including clicking the same hash twice).
  function handleHomeHashClick(e: React.MouseEvent<HTMLAnchorElement>, targetHash: string) {
    if (pathname !== "/") {
      closeMenus();
      return;
    }
    e.preventDefault();
    closeMenus();
    navigate(
      { pathname: "/", hash: targetHash },
      { state: { hashNavigation: Date.now() } }
    );
    const scroll = () => {
      const target = document.getElementById(targetHash.slice(1));
      if (target) {
        target.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    };
    window.requestAnimationFrame(scroll);
  }

  function toggleGroup(group: MobileGroupId) {
    setOpenGroups((current) => ({ ...current, [group]: !current[group] }));
  }

  function openMegaOnFocus(menu: MegaMenuId) {
    if (suppressFocusOpenRef.current) {
      suppressFocusOpenRef.current = false;
      return;
    }
    setMegaOpen(menu);
  }

  function megaItemHandlers(menu: MegaMenuId) {
    return {
      onMouseEnter: () => {
        if (canHover) setMegaOpen(menu);
      },
      onMouseLeave: () => {
        if (canHover) setMegaOpen((current) => (current === menu ? null : current));
      },
      onBlur: (event: React.FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setMegaOpen((current) => (current === menu ? null : current));
        }
      },
    };
  }

  const styleCounts = new Map(
    navContent.menu.styles.map((item) => [item.value, item.count])
  );
  const metalCounts = new Map(
    navContent.menu.metals.map((item) => [item.value, item.count])
  );
  const giftGuideImage = navContent.settings.giftGuideImageUrl || MENU_IMAGE_FALLBACK;

  const shopAllLinks = [
    { label: "All rings", to: "/rings", count: navContent.menu.all },
    { label: "New arrivals", to: "/rings?sort=newest", count: navContent.menu.newArrivals },
    { label: "Made to order", to: "/rings?madeToOrder=true", count: navContent.menu.madeToOrder },
    { label: "Ready to ship", to: "/rings?madeToOrder=false", count: navContent.menu.readyToShip },
  ];

  const quickLinks: Array<{
    key: string;
    label: string;
    to: string;
    active: boolean;
    hash?: string;
  }> = [
    { key: "rings", label: "Rings", to: "/rings", active: isRingsActive },
    { key: "shapes", label: "Shop by shape", to: "/shapes", active: isShapesActive },
    {
      key: "gift-guide",
      label: "Gift guide",
      to: "/#gift-guide",
      active: isGiftGuideActive,
      hash: "#gift-guide",
    },
    {
      key: "engraving",
      label: "Engraving",
      to: "/#engraving",
      active: isEngravingActive,
      hash: "#engraving",
    },
    {
      key: "size-guide",
      label: "Size guide",
      to: "/ring-size-guide",
      active: isSizeGuideActive,
    },
    {
      key: "track",
      label: "Track your order",
      to: "/track",
      active: isTrackActive,
    },
  ];

  const mobileGroups: Array<{
    id: MobileGroupId;
    label: string;
    links: Array<{
      key: string;
      label: string;
      to: string;
      count?: number;
      icon?: "shape" | "style" | "metal";
      iconValue?: string;
      hash?: string;
    }>;
  }> = [
    {
      id: "rings",
      label: "Rings",
      links: shopAllLinks.map((link) => ({
        key: link.label,
        label: link.label,
        to: link.to,
        count: link.count,
      })),
    },
    {
      id: "shape",
      label: "Shape",
      links: navContent.shapes.map((shape) => ({
        key: `shape-${shape.value}`,
        label: labelForShape(shape.value),
        to: shape.href,
        count: shape.count,
        icon: "shape" as const,
        iconValue: shape.value,
      })),
    },
    {
      id: "style",
      label: "Style",
      links: STYLE_MENU.map((style) => ({
        key: `style-${style}`,
        label: labelForStyle(style),
        to: `/rings?style=${style}`,
        count: styleCounts.get(style),
        icon: "style" as const,
        iconValue: style,
      })),
    },
    {
      id: "metal",
      label: "Metal",
      links: METAL_MENU.map((metal) => ({
        key: `metal-${metal}`,
        label: labelForMetal(metal),
        to: `/rings?metal=${metal}`,
        count: metalCounts.get(metal),
        icon: "metal" as const,
        iconValue: metal,
      })),
    },
    {
      id: "budget",
      label: "Budget",
      links: navContent.budgetTiles.map((tile) => ({
        key: `budget-${tile.id}`,
        label: tile.label,
        to: tile.href,
        count: tile.count,
      })),
    },
  ];

  const plainMobileLinks: Array<{ label: string; to: string; hash?: string }> = [
    { label: "Gift guide", to: "/#gift-guide", hash: "#gift-guide" },
    { label: "Engraving", to: "/#engraving", hash: "#engraving" },
    { label: "Size guide", to: "/ring-size-guide" },
    { label: "About", to: "/about" },
    { label: "Contact", to: "/contact" },
    { label: "Track your order", to: "/track" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-linen">
      <div className="container-page">
        <div className="flex h-16 items-center justify-between gap-3 md:h-20">
          <div className="flex min-w-0 items-center gap-3 lg:gap-5 xl:gap-8">
            <Link
              to="/"
              className="inline-flex min-h-[44px] shrink-0 items-center font-display text-[1.15rem] uppercase leading-none tracking-[0.26em] text-olive md:text-[1.3rem]"
              aria-label="Jerlia home"
              onClick={closeMenus}
            >
              Jerlia
            </Link>

            <nav className="hidden items-center lg:flex" aria-label="Primary">
              <div className="flex h-20 items-center" {...megaItemHandlers("rings")}>
                <Link
                  ref={ringsTriggerRef}
                  to="/rings"
                  aria-expanded={megaOpen === "rings"}
                  aria-controls="mega-rings"
                  aria-current={isRingsActive ? "page" : undefined}
                  className={navLinkClass(isRingsActive)}
                  onFocus={() => openMegaOnFocus("rings")}
                  onClick={closeMenus}
                >
                  Rings <Caret />
                </Link>

                {megaOpen === "rings" && (
                  <div
                    id="mega-rings"
                    className="absolute left-0 right-0 top-20 z-50 border-y border-hairline bg-linen shadow-[0_24px_44px_-32px_rgba(61,50,10,0.35)]"
                  >
                    <div
                      className="container-page grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.95fr)_minmax(0,1.05fr)_200px] gap-6 py-8 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.95fr)_minmax(0,1.05fr)_240px] xl:gap-10 xl:py-10"
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest("a")) setMegaOpen(null);
                      }}
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                          Shop all
                        </p>
                        <ul className="mt-3">
                          {shopAllLinks.map((link) => (
                            <li key={link.to}>
                              <Link to={link.to} className={megaSubLinkClass}>
                                <span>{link.label}</span>
                                <CountBadge count={link.count} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                          Style
                        </p>
                        <ul className="mt-3">
                          {STYLE_MENU.map((style) => (
                            <li key={style}>
                              <Link to={`/rings?style=${style}`} className={megaSubLinkClass}>
                                <span className="flex items-center gap-2.5">
                                  <StyleIcon
                                    style={style}
                                    className="h-5 w-5 shrink-0 text-ink-700"
                                  />
                                  {labelForStyle(style)}
                                </span>
                                <CountBadge count={styleCounts.get(style)} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                          Metal
                        </p>
                        <ul className="mt-3">
                          {METAL_MENU.map((metal) => (
                            <li key={metal}>
                              <Link to={`/rings?metal=${metal}`} className={megaSubLinkClass}>
                                <span className="flex items-center gap-2.5">
                                  <span
                                    aria-hidden="true"
                                    className="h-5 w-5 shrink-0 rounded-full border border-line"
                                    style={{ background: metalSwatchBackground(metal) }}
                                  />
                                  {labelForMetal(metal)}
                                </span>
                                <CountBadge count={metalCounts.get(metal)} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                          Budget
                        </p>
                        <ul className="mt-3">
                          {navContent.budgetTiles.map((tile) => (
                            <li key={tile.id}>
                              <Link to={tile.href} className={megaSubLinkClass}>
                                <span>{tile.label}</span>
                                <CountBadge count={tile.count} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        to="/rings"
                        className="arch-frame group relative block min-h-[230px] focus-visible:outline-offset-4"
                        aria-label="Shop all rings"
                      >
                        <img
                          src={giftGuideImage}
                          alt=""
                          width={400}
                          height={480}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-olive/85 via-olive/10 to-transparent"
                        />
                        <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-linen">
                          <span>Shop all rings</span>
                          <span aria-hidden="true">&rarr;</span>
                        </span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex h-20 items-center" {...megaItemHandlers("shapes")}>
                <Link
                  ref={shapesTriggerRef}
                  to="/shapes"
                  aria-expanded={megaOpen === "shapes"}
                  aria-controls="mega-shapes"
                  aria-current={isShapesActive ? "page" : undefined}
                  className={navLinkClass(isShapesActive)}
                  onFocus={() => openMegaOnFocus("shapes")}
                  onClick={closeMenus}
                >
                  Shop by shape <Caret />
                </Link>

                {megaOpen === "shapes" && (
                  <div
                    id="mega-shapes"
                    className="absolute left-0 right-0 top-20 z-50 border-y border-hairline bg-linen shadow-[0_24px_44px_-32px_rgba(61,50,10,0.35)]"
                  >
                    <div className="container-page py-8 xl:py-10">
                      <div className="flex items-center justify-between gap-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                          Shop by shape
                        </p>
                        <Link
                          to="/shapes"
                          className="inline-flex min-h-[44px] items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-brass underline decoration-brass/60 underline-offset-4 hover:text-olive"
                        >
                          View all shapes <span aria-hidden="true">&rarr;</span>
                        </Link>
                      </div>
                      {navContent.shapes.length > 0 ? (
                        <ul className="mt-3 grid grid-cols-4 gap-x-4 xl:grid-cols-6">
                          {navContent.shapes.map((shape) => (
                            <li key={shape.value} className="min-w-0">
                              <Link
                                to={shape.href}
                                className="flex min-h-[44px] items-center gap-2.5 text-sm text-stone transition-colors hover:text-olive hover:underline hover:decoration-brass hover:underline-offset-4"
                              >
                                <ShapeIcon
                                  shape={shape.value}
                                  className="h-5 w-5 shrink-0 text-ink-700"
                                />
                                <span className="min-w-0 truncate">
                                  {labelForShape(shape.value)}
                                </span>
                                <CountBadge count={shape.count} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-3 text-sm text-ink-600">
                          Explore the full collection on the{" "}
                          <Link
                            to="/shapes"
                            className="text-ink-900 underline decoration-gold underline-offset-4"
                          >
                            shapes page
                          </Link>
                          .
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/#gift-guide"
                className={navLinkClass(isGiftGuideActive)}
                aria-current={isGiftGuideActive ? "location" : undefined}
                onClick={(e) => handleHomeHashClick(e, "#gift-guide")}
              >
                Gift guide
              </Link>
              <Link
                to="/#engraving"
                className={navLinkClass(isEngravingActive)}
                aria-current={isEngravingActive ? "location" : undefined}
                onClick={(e) => handleHomeHashClick(e, "#engraving")}
              >
                Engraving
              </Link>
              <Link
                to="/ring-size-guide"
                className={navLinkClass(isSizeGuideActive)}
                aria-current={isSizeGuideActive ? "page" : undefined}
                onClick={closeMenus}
              >
                Size guide
              </Link>
              <Link
                to="/about"
                className={navLinkClass(isAboutActive)}
                aria-current={isAboutActive ? "page" : undefined}
                onClick={closeMenus}
              >
                About
              </Link>
              <Link
                to="/contact"
                className={navLinkClass(isContactActive)}
                aria-current={isContactActive ? "page" : undefined}
                onClick={closeMenus}
              >
                Contact
              </Link>
              <Link
                to="/track"
                className={navLinkClass(isTrackActive)}
                aria-current={isTrackActive ? "page" : undefined}
                onClick={closeMenus}
              >
                Track your order
              </Link>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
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
              ref={menuButtonRef}
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center text-ink-900 hover:text-ink-500 lg:hidden"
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

      {/* Under 1024px: slim horizontal quick-link strip on every customer page. */}
      <div className="border-t border-hairline bg-linen lg:hidden">
        <nav
          aria-label="Quick links"
          className="snap-row no-scrollbar flex items-center overflow-x-auto px-2 sm:px-5"
        >
          {quickLinks.map((link, index) => (
            <span key={link.key} className="flex shrink-0 items-center">
              {index > 0 ? (
                <span aria-hidden="true" className="shrink-0 px-1 text-[6px] leading-none text-brass/60">&#9670;</span>
              ) : null}
              <Link
                to={link.to}
                aria-current={
                  link.active ? (link.hash ? "location" : "page") : undefined
                }
                className={quickLinkClass(link.active)}
                onClick={(e) => {
                  if (link.hash) handleHomeHashClick(e, link.hash);
                  else closeMenus();
                }}
              >
                {link.label}
              </Link>
            </span>
          ))}
        </nav>
      </div>

      {searchOpen && (
        <div className="border-t border-hairline bg-linen">
          <div className="container-page py-4">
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
        </div>
      )}

      {menuOpen && (
        <div
          id="mobile-nav"
          className="fixed inset-0 z-50 flex flex-col bg-olive text-linen lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div className="container-page flex h-16 shrink-0 items-center justify-between border-b border-lime/20">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center font-display text-[1.15rem] uppercase leading-none tracking-[0.26em] text-linen"
              onClick={closeMenus}
            >
              Jerlia
            </Link>
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center text-linen"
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
            {mobileGroups.map((group) => {
              const open = openGroups[group.id];
              const bodyId = `mobile-group-${group.id}`;
              return (
                <div key={group.id} className="border-b border-lime/15">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={bodyId}
                    onClick={() => toggleGroup(group.id)}
                    className="flex min-h-[56px] w-full items-center justify-between gap-4 text-left text-sm font-semibold uppercase tracking-[0.16em] text-linen"
                  >
                    {group.label}
                    <Chevron open={open} />
                  </button>
                  {open ? (
                    <ul id={bodyId} className="pb-3">
                      {group.links.length === 0 ? (
                        <li className="flex min-h-[44px] items-center pl-1 text-sm text-linen/70">
                          {group.id === "budget"
                            ? "Rings are being added soon."
                            : "Explore all rings."}
                        </li>
                      ) : (
                        group.links.map((link) => (
                          <li key={link.key}>
                            <Link
                              to={link.to}
                              onClick={(e) => {
                                if (link.hash) handleHomeHashClick(e, link.hash);
                                else setMenuOpen(false);
                              }}
                              className="flex min-h-[48px] items-center justify-between gap-3 pl-1 text-sm text-linen/85 transition-colors hover:text-lime"
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                {link.icon === "shape" && link.iconValue ? (
                                  <ShapeIcon
                                    shape={link.iconValue}
                                    className="h-5 w-5 shrink-0 text-lime/85"
                                  />
                                ) : null}
                                {link.icon === "style" && link.iconValue ? (
                                  <StyleIcon
                                    style={link.iconValue}
                                    className="h-5 w-5 shrink-0 text-lime/85"
                                  />
                                ) : null}
                                {link.icon === "metal" && link.iconValue ? (
                                  <span
                                    aria-hidden="true"
                                    className="h-5 w-5 shrink-0 rounded-full border border-lime/40"
                                    style={{
                                      background: metalSwatchBackground(link.iconValue),
                                    }}
                                  />
                                ) : null}
                                <span className="min-w-0">{link.label}</span>
                              </span>
                              <CountBadge count={link.count} tone="dark" />
                            </Link>
                          </li>
                        ))
                      )}
                    </ul>
                  ) : null}
                </div>
              );
            })}

            <ul className="mt-3 border-t border-lime/20">
              {plainMobileLinks.map((link) => (
                <li key={link.to} className="border-b border-lime/15">
                  <Link
                    to={link.to}
                    onClick={(e) => {
                      if (link.hash) handleHomeHashClick(e, link.hash);
                      else setMenuOpen(false);
                    }}
                    className="flex min-h-[56px] items-center text-sm font-semibold uppercase tracking-[0.16em] text-linen/90 hover:text-lime"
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

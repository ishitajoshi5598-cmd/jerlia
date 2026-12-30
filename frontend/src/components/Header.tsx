import { RingStartCards } from "./RingShowcase";
import Wordmark from "./graphics/Wordmark";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { CATEGORY_RULES, type CategorySlug } from "../lib/categories";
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
import { API_BASE } from "../lib/apiBase";
import { SearchBox } from "./SearchBox";
import { ShapeIcon } from "./ShapeIcon";
import { StyleIcon } from "./StyleIcon";
import { CartDrawer } from "./CartDrawer";
import { ResponsiveImage } from "./ResponsiveImage";
import { JerliaMark } from "./graphics/JerliaMark";
import { HeartIcon } from "./HeartIcon";
import { useSavedRings } from "../lib/savedRings";
import { isPlaceholderRingImage } from "../lib/responsiveImage";

const STYLE_MENU = [
  "SOLITAIRE",
  "HALO",
  "THREE_STONE",
  "SIDE_STONES",
  "BEZEL",
  "TWO_STONE",
  "VINTAGE",
  "BAND",
  "STACKABLE",
] as const;
const METAL_MENU = ["YELLOW_GOLD", "WHITE_GOLD", "ROSE_GOLD"] as const;

type MegaMenuId = "rings" | "shapes";
/** Time to cross from the link to the panel, or over its neighbours, before anything changes. */
const MENU_CLOSE_MS = 400;
const MENU_SWITCH_MS = 150;
type MobileGroupId = "rings" | "shape" | "style" | "metal" | "budget";

function Caret({ open }: { open: boolean }) {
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
      className={`mt-px transition-transform duration-200 ${open ? "rotate-180" : ""}`}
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
        tone === "dark" ? "text-aqua" : "text-stone"
      }`}
    >
      {count}
    </span>
  );
}

/** Thin line icons for the mobile menu's secondary links. */
function MobileMenuIcon({ name }: { name: string }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.25,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: "shrink-0 text-blue",
  };
  if (name === "Gift guide") {
    return (
      <svg {...common}>
        <path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13" />
        <path d="M12 7c-1.5-3-6-3-6 0M12 7c1.5-3 6-3 6 0" />
      </svg>
    );
  }
  if (name === "Size guide") {
    return (
      <svg {...common}>
        <path d="m3 9 6-6 12 12-6 6L3 9Z" />
        <path d="m8 6 2 2M6 8l2 2M11 9l2 2M9 11l2 2M14 12l2 2M12 14l2 2" />
      </svg>
    );
  }
  if (name === "About") {
    return (
      <svg {...common}>
        <path d="M12 3.6 20.4 12 12 20.4 3.6 12 12 3.6Z" />
        <path d="M12 8.4 15.6 12 12 15.6 8.4 12 12 8.4Z" />
      </svg>
    );
  }
  if (name === "Contact") {
    return (
      <svg {...common}>
        <rect x="3" y="5.5" width="18" height="13" rx="1" />
        <path d="m4 7 8 6 8-6" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9Z" />
      <path d="M3 7.5 12 12l9-4.5M12 12v9" />
    </svg>
  );
}

function navLinkClass(active: boolean): string {
  return `inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap px-2.5 text-sm font-medium transition-colors xl:px-4 ${
    active
      ? "text-blue underline decoration-blue decoration-1 underline-offset-[7px]"
      : "text-midnight hover:text-blue"
  }`;
}

const megaSubLinkClass =
  "flex min-h-[44px] items-center justify-between gap-3 text-sm text-midnight transition-colors hover:text-blue";

const quickLinkClass = (active: boolean) =>
  `inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-3 text-[13px] transition-colors ${
    active
      ? "bg-aqua/40 font-medium text-midnight"
      : "text-stone hover:text-midnight"
  }`;

export function Header() {
  const savedCount = useSavedRings().length;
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
  const [count, setCount] = useState(() => cartCount(readCart()));
  const previousCountRef = useRef(count);
  const [cartOpen, setCartOpen] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);
  const [menuImages, setMenuImages] = useState<{
    featured: string | null;
    styles: Record<string, string>;
  }>({ featured: null, styles: {} });
  const cartButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const ringsTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const shapesTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const suppressFocusOpenRef = useRef(false);
  const megaTimerRef = useRef<number | undefined>(undefined);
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

  // Real catalogue photos for the mobile menu (featured card and style tiles),
  // fetched once when the menu is first opened.
  useEffect(() => {
    if (!menuOpen || menuImages.featured) return;
    let cancelled = false;
    (async () => {
      try {
        const styleValues = navContent.menu.styles.map((item) => item.value);
        const responses = await Promise.all([
          fetch(`${API_BASE}/api/products?limit=1&sort=newest`),
          ...styleValues.map((style) =>
            fetch(`${API_BASE}/api/products?style=${encodeURIComponent(style)}&limit=1`)
          ),
        ]);
        const toImage = (json: {
          items?: Array<{ images?: Array<{ url: string }>; onHandImageUrl?: string | null }>;
        }) => {
          const item = json.items?.[0];
          const real = item?.images?.find((image) => !isPlaceholderRingImage(image.url))?.url;
          return real ?? item?.onHandImageUrl ?? null;
        };
        const featured = toImage(await responses[0].json());
        const styles: Record<string, string> = {};
        for (let i = 0; i < styleValues.length; i++) {
          const url = toImage(await responses[i + 1].json());
          if (url) styles[styleValues[i]] = url;
        }
        if (!cancelled) setMenuImages({ featured, styles });
      } catch {
        // Keep the icon placeholders if the catalogue request fails.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [menuOpen, navContent.menu.styles, menuImages.featured]);

  useEffect(() => () => window.clearTimeout(megaTimerRef.current), []);

  // Close menus whenever the route changes.
  useEffect(() => {
    window.clearTimeout(megaTimerRef.current);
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

  // Remember the last bag count; the icon itself stays still.
  useEffect(() => {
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

  function closeSearch() {
    setSearchOpen(false);
    setMenuOpen(false);
  }

  function handleChangeQty(key: string, quantity: number, maxStock?: number) {
    setCartItemQuantity(key, quantity, maxStock);
  }

  function handleRemove(key: string) {
    removeCartItem(key);
  }

  const isCategoryActive = (slug: CategorySlug) =>
    pathname === CATEGORY_RULES[slug].path || pathname.startsWith(`${CATEGORY_RULES[slug].path}/`);
  const isRingsActive = isCategoryActive("rings");
  const otherCategories = (["wedding-rings", "necklaces", "earrings", "bracelets"] as const).map((slug) => ({
    ...CATEGORY_RULES[slug],
    active: isCategoryActive(slug),
  }));
  const isShapesActive = pathname === "/shapes";
  const isGiftGuideActive = pathname === "/" && hash === "#gift-guide";
  const isSizeGuideActive = pathname === "/ring-size-guide";

  function closeMenus() {
    window.clearTimeout(megaTimerRef.current);
    setMegaOpen(null);
    setMenuOpen(false);
  }

  // Gift guide links scroll to the section on the home page, even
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
        if (!canHover) return;
        window.clearTimeout(megaTimerRef.current);
        // On the way to an open panel the pointer may brush the other link.
        const wait = megaOpen && megaOpen !== menu ? MENU_SWITCH_MS : 0;
        megaTimerRef.current = window.setTimeout(() => setMegaOpen(menu), wait);
      },
      onMouseLeave: () => {
        if (!canHover) return;
        window.clearTimeout(megaTimerRef.current);
        megaTimerRef.current = window.setTimeout(() => setMegaOpen(null), MENU_CLOSE_MS);
      },
      onBlur: (event: React.FocusEvent<HTMLDivElement>) => {
        // A click on a blank part of the panel takes focus nowhere; keep it open.
        if (!event.relatedTarget && event.currentTarget.matches(":hover")) return;
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setMegaOpen((current) => (current === menu ? null : current));
        }
      },
    };
  }

  const styleCounts = new Map(
    navContent.menu.styles.map((item) => [item.value, item.count])
  );
  const styleMenu = STYLE_MENU.filter((style) => styleCounts.size === 0 || styleCounts.has(style));
  const metalCounts = new Map(
    navContent.menu.metals.map((item) => [item.value, item.count])
  );
  const giftGuideImage = navContent.settings.giftGuideImageUrl || null;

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
    ...otherCategories.map((category) => ({
      key: category.slug,
      label: category.name,
      to: category.path,
      active: category.active,
    })),
    { key: "shapes", label: "Shop by shape", to: "/shapes", active: isShapesActive },
    {
      key: "gift-guide",
      label: "Gift guide",
      to: "/#gift-guide",
      active: isGiftGuideActive,
      hash: "#gift-guide",
    },
    {
      key: "size-guide",
      label: "Size guide",
      to: "/ring-size-guide",
      active: isSizeGuideActive,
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
      links: styleMenu.map((style) => ({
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
    { label: "Size guide", to: "/ring-size-guide" },
    { label: "About", to: "/about" },
    { label: "Contact", to: "/contact" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <div className="container-page">
        <div className="grid h-[72px] grid-cols-[1fr_auto] items-center gap-3 lg:grid-cols-[1fr_auto_1fr]" data-header-bar>
          <div className="flex min-w-0 items-center">
            <Link
              to="/"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2.5 text-midnight"
              aria-label="Aaveri home"
              onClick={closeMenus}
            >
              <Wordmark className="h-7 text-blue" />
            </Link>
          </div>

          <nav className="hidden items-center lg:flex" aria-label="Primary">
              <div className="flex h-[72px] items-center" {...megaItemHandlers("rings")}>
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
                  Rings <Caret open={megaOpen === "rings"} />
                </Link>

                {megaOpen === "rings" && (
                  <div
                    id="mega-rings"
                    className="absolute left-0 right-0 top-[72px] z-50 border-b border-line bg-white shadow-float"
                  >
                    <div onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setMegaOpen(null); }}>
                      <RingStartCards />
                    </div>
                    <div
                      className="container-page grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.95fr)_minmax(0,1.05fr)_220px] gap-6 py-8 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.95fr)_minmax(0,1.05fr)_260px] xl:gap-10 xl:py-10"
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest("a")) setMegaOpen(null);
                      }}
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-stone">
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
                        <p className="text-[13px] font-medium text-stone">
                          Style
                        </p>
                        <ul className="mt-3">
                          {styleMenu.map((style) => (
                            <li key={style}>
                              <Link to={`/rings?style=${style}`} className={megaSubLinkClass}>
                                <span className="flex items-center gap-2.5">
                                  <StyleIcon
                                    style={style}
                                    className="h-5 w-5 shrink-0 text-blue"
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
                        <p className="text-[13px] font-medium text-stone">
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
                        <p className="text-[13px] font-medium text-stone">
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
                        className="media-frame group relative block min-h-[230px] focus-visible:outline-offset-4"
                        aria-label="Shop all rings"
                      >
                        {giftGuideImage ? (
                          <ResponsiveImage
                            src={giftGuideImage}
                            alt=""
                            width={400}
                            height={480}
                            sizes="(min-width: 768px) 260px, 45vw"
                            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <span className="absolute inset-0 flex items-center justify-center bg-mist text-blue">
                            <JerliaMark className="h-12 w-12" />
                          </span>
                        )}
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-midnight/85 via-midnight/10 to-transparent"
                        />
                        <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-4 text-[13px] font-medium text-paper">
                          <span>Shop all rings</span>
                        </span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {otherCategories.map((category) => (
                <Link
                  key={category.slug}
                  to={category.path}
                  className={navLinkClass(category.active)}
                  aria-current={category.active ? "page" : undefined}
                  onClick={closeMenus}
                >
                  {category.name}
                </Link>
              ))}

              <div className="flex h-[72px] items-center" {...megaItemHandlers("shapes")}>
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
                  Shapes <Caret open={megaOpen === "shapes"} />
                </Link>

                {megaOpen === "shapes" && (
                  <div
                    id="mega-shapes"
                    className="absolute left-0 right-0 top-[72px] z-50 border-b border-line bg-white shadow-float"
                  >
                    <div className="container-page grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12 xl:py-10">
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-4">
                          <p className="text-[13px] font-medium text-stone">
                            Shop by shape
                          </p>
                          <Link
                            to="/shapes"
                            className="inline-flex min-h-[44px] items-center gap-2 text-[13px] font-medium text-blue hover:text-midnight"
                          >
                            View all shapes
                          </Link>
                        </div>
                        {navContent.shapes.length > 0 ? (
                          <ul className="mt-3 grid grid-cols-4 gap-x-3 gap-y-1 xl:grid-cols-6">
                            {navContent.shapes.map((shape) => (
                              <li key={shape.value} className="min-w-0">
                                <Link
                                  to={shape.href}
                                  className="group flex min-h-[44px] flex-col items-center gap-1.5 border border-transparent px-1 py-2 text-center text-xs text-midnight transition-colors hover:border-line hover:bg-mist/60"
                                >
                                  <ShapeIcon
                                    shape={shape.value}
                                    className="h-9 w-9 shrink-0 text-blue"
                                  />
                                  <span className="min-w-0 truncate leading-tight">
                                    {labelForShape(shape.value)}
                                  </span>
                                  <CountBadge count={shape.count} />
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-3 text-sm text-stone">
                            Explore the full collection on the{" "}
                            <Link
                              to="/shapes"
                              className="text-blue underline decoration-champagne underline-offset-4"
                            >
                              shapes page
                            </Link>
                            .
                          </p>
                        )}
                      </div>
                      <Link
                        to="/shapes"
                        className="media-frame group relative hidden min-h-[260px] focus-visible:outline-offset-4 lg:block"
                        aria-label="See every ring shape"
                      >
                        {giftGuideImage ? (
                          <ResponsiveImage
                            src={giftGuideImage}
                            alt=""
                            width={520}
                            height={640}
                            sizes="260px"
                            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <span className="absolute inset-0 flex items-center justify-center bg-mist text-blue">
                            <JerliaMark className="h-12 w-12" />
                          </span>
                        )}
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-midnight/80 via-midnight/5 to-transparent"
                        />
                        <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-4 text-[13px] font-medium text-paper">
                          <span>Find your shape</span>
                        </span>
                      </Link>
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
                to="/ring-size-guide"
                className={navLinkClass(isSizeGuideActive)}
                aria-current={isSizeGuideActive ? "page" : undefined}
                onClick={closeMenus}
              >
                Size guide
              </Link>
            </nav>

          <div className="flex items-center justify-end gap-0.5">
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center text-midnight transition-colors hover:text-blue"
              aria-label={searchOpen ? "Close search" : "Open search"}
              aria-expanded={searchOpen}
              aria-controls="site-search"
              onClick={() => setSearchOpen((v) => !v)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
              </svg>
            </button>
            <Link
              to="/saved"
              className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 text-midnight transition-colors hover:text-blue"
              aria-label={`Saved pieces, ${savedCount}`}
              onClick={closeMenus}
            >
              <HeartIcon filled={savedCount > 0} />
              {savedCount > 0 ? (
                <span className="text-xs tabular-nums" aria-hidden="true">{savedCount}</span>
              ) : null}
            </Link>
            <button
              ref={cartButtonRef}
              type="button"
              data-bag-button
              className="inline-flex h-11 items-center gap-2 px-2 text-midnight transition-colors hover:text-blue"
              aria-label={`Bag, ${count} item${count === 1 ? "" : "s"}`}
              aria-haspopup="dialog"
              aria-expanded={cartOpen}
              aria-controls="cart-drawer"
              onClick={() => setCartOpen(true)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                aria-hidden="true"
              >
                <path d="M6 8V6a6 6 0 1 1 12 0v2" /><path d="M3 8h18l-1 13H4L3 8Z" />
              </svg>
              <span className="text-xs tabular-nums" aria-hidden="true">{count}</span>
            </button>
            <button
              ref={menuButtonRef}
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center text-midnight transition-colors hover:text-blue lg:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen(true)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Under 1024px: slim horizontal quick-link strip on every customer page. */}
      <div className="border-t border-line bg-white lg:hidden">
        <nav
          aria-label="Quick links"
          className="snap-row no-scrollbar flex items-center overflow-x-auto px-2 sm:px-5"
        >
          {quickLinks.map((link, index) => (
            <span key={link.key} className="flex shrink-0 items-center">
              {index > 0 ? (
                <span aria-hidden="true" className="h-4 w-px shrink-0 bg-line" />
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
        <div id="site-search" className="relative border-t border-line bg-white">
          <div className="container-page py-4">
            <SearchBox id="header-search" floating onDone={closeSearch} />
          </div>
        </div>
      )}

      {menuOpen && (
        <div
          id="mobile-nav"
          className="fixed inset-0 z-50 flex flex-col bg-white text-midnight lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div className="container-page flex h-[72px] shrink-0 items-center justify-between border-b border-line">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-2.5 text-midnight"
              onClick={closeMenus}
            >
              <Wordmark className="h-6 text-blue" />
            </Link>
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center text-midnight transition-colors hover:text-blue"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              autoFocus
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <nav
            className="container-page flex-1 overflow-y-auto overscroll-contain pb-6"
            aria-label="Mobile"
          >
            {/* 1. Search */}
            <div className="mt-4">
              <SearchBox id="mobile-menu-search" onDone={closeSearch} />
            </div>

            {/* 2-3. Main groups with smooth open/close */}
            {mobileGroups.map((group) => {
              const open = openGroups[group.id];
              const bodyId = `mobile-group-${group.id}`;
              return (
                <Fragment key={group.id}>
                <div className="border-b border-line">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={bodyId}
                    onClick={() => toggleGroup(group.id)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-4 text-left font-display text-[22px] leading-none text-midnight"
                  >
                    {group.label}
                    <Chevron open={open} />
                  </button>
                  <div
                    id={bodyId}
                    className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out ${
                      open ? "grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="min-h-0">
                      {group.links.length === 0 ? (
                        <p className="flex min-h-[44px] items-center text-sm text-stone">
                          {group.id === "budget"
                            ? "Rings are being added soon."
                            : "Explore all rings."}
                        </p>
                      ) : group.id === "shape" ? (
                        <ul className="grid grid-cols-3 gap-2 pb-4">
                          {group.links.map((link) => (
                            <li key={link.key}>
                              <Link
                                to={link.to}
                                onClick={() => setMenuOpen(false)}
                                className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 border border-line px-1 text-center text-xs text-midnight transition-colors hover:border-blue hover:text-blue"
                              >
                                <ShapeIcon
                                  shape={link.iconValue ?? ""}
                                  className="h-8 w-8 shrink-0 text-blue"
                                />
                                <span className="leading-tight">{link.label}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : group.id === "style" ? (
                        <ul className="grid grid-cols-2 gap-2 pb-4">
                          {group.links.map((link) => (
                            <li key={link.key}>
                              <Link
                                to={link.to}
                                onClick={() => setMenuOpen(false)}
                                className="flex min-h-[56px] items-center gap-2.5 text-sm text-midnight transition-colors hover:text-blue"
                              >
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-mist">
                                  {link.iconValue && menuImages.styles[link.iconValue] ? (
                                    <ResponsiveImage
                                      src={menuImages.styles[link.iconValue]}
                                      alt=""
                                      width={44}
                                      height={44}
                                      sizes="44px"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <StyleIcon
                                      style={link.iconValue ?? ""}
                                      className="h-5 w-5 text-blue"
                                    />
                                  )}
                                </span>
                                <span className="min-w-0 leading-tight">{link.label}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : group.id === "metal" ? (
                        <ul className="pb-3">
                          {group.links.map((link) => (
                            <li key={link.key}>
                              <Link
                                to={link.to}
                                onClick={() => setMenuOpen(false)}
                                className="flex min-h-[48px] items-center gap-3 text-sm text-midnight transition-colors hover:text-blue"
                              >
                                <span
                                  aria-hidden="true"
                                  className="h-5 w-5 shrink-0 rounded-full border border-midnight/20"
                                  style={{ background: metalSwatchBackground(link.iconValue ?? "") }}
                                />
                                <span className="min-w-0 flex-1">{link.label}</span>
                                <CountBadge count={link.count} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : group.id === "budget" ? (
                        <div className="grid grid-cols-2 gap-2 pb-4">
                          {group.links.map((link) => (
                            <Link
                              key={link.key}
                              to={link.to}
                              onClick={() => setMenuOpen(false)}
                              className="flex min-h-[48px] items-center justify-center gap-2 border border-line px-2 text-center text-sm text-midnight transition-colors hover:border-blue hover:text-blue"
                            >
                              <span>{link.label}</span>
                              <CountBadge count={link.count} />
                            </Link>
                          ))}
                        </div>
                      ) : (
                        <ul className="pb-3">
                          {group.links.map((link, index) => (
                            <li key={link.key}>
                              <Link
                                to={link.to}
                                onClick={() => setMenuOpen(false)}
                                className="flex min-h-[48px] items-center justify-between gap-3 text-sm text-midnight transition-colors hover:text-blue"
                              >
                                <span className="min-w-0">
                                  {index === 0 ? "View all rings" : link.label}
                                </span>
                                <CountBadge count={link.count} />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
                {group.id === "rings" ? (
                  <ul className="border-b border-line">
                    {otherCategories.map((category) => (
                      <li key={category.slug}>
                        <Link
                          to={category.path}
                          onClick={() => setMenuOpen(false)}
                          aria-current={category.active ? "page" : undefined}
                          className="flex min-h-[60px] items-center font-display text-[22px] leading-none text-midnight"
                        >
                          {category.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
                </Fragment>
              );
            })}

            {/* 4. Featured card linking to all rings */}
            <Link
              to="/rings"
              onClick={() => setMenuOpen(false)}
              className="group relative mt-4 block aspect-[16/9] overflow-hidden border border-line"
            >
              {menuImages.featured ? (
                <ResponsiveImage
                  src={menuImages.featured}
                  alt=""
                  width={720}
                  height={405}
                  sizes="(min-width: 1024px) 380px, 92vw"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-mist text-blue">
                  <StyleIcon style="SOLITAIRE" className="h-10 w-10" />
                </span>
              )}
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-midnight/90 via-midnight/25 to-transparent"
              />
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-4">
                <span className="font-display text-xl leading-tight text-paper">All rings</span>
                <span
                  aria-hidden="true"
                  className="text-sm text-aqua"
                >
                  Shop the gift guide
                </span>
              </span>
            </Link>

            {/* 5. Secondary links with line icons */}
            <ul className="mt-4 grid grid-cols-2 gap-x-2 border-t border-line pt-3">
              {plainMobileLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    onClick={(e) => {
                      if (link.hash) handleHomeHashClick(e, link.hash);
                      else setMenuOpen(false);
                    }}
                    className="flex min-h-[48px] items-center gap-2.5 text-sm text-midnight transition-colors hover:text-blue"
                  >
                    <MobileMenuIcon name={link.label} />
                    <span className="min-w-0 leading-tight">{link.label}</span>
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

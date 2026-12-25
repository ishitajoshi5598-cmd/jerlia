import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { useAdminAuth } from "../lib/adminAuth";
import { fetchStoreSettings, type PaymentMode } from "../lib/checkoutApi";
import { adminBackTarget, readAdminStack, recordAdminPath } from "../lib/adminHistory";
import { BackIcon } from "./graphics/BackIcon";
import { AdminLeaveProvider, useAdminLeave } from "../lib/adminLeave";
import { adminRequest } from "../lib/adminApi";
import { JerliaMark } from "./graphics/JerliaMark";

const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  fake: "Test payments (fake provider)",
  off: "Online payment is off",
  test: "Test payments (Razorpay test key)",
  live: "Live payments",
};

type IconName =
  | "home"
  | "orders"
  | "workshop"
  | "products"
  | "customers"
  | "analytics"
  | "content"
  | "settings"
  | "search"
  | "menu"
  | "close"
  | "logout"
  | "chevron";

function AdminIcon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className,
  };
  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="m3 10.5 9-7 9 7V21H3V10.5Z" />
          <path d="M9.5 21v-6h5v6" />
        </svg>
      );
    case "orders":
      return (
        <svg {...common}>
          <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" />
          <path d="M4 7.5 12 12l8-4.5M12 12v9" />
        </svg>
      );
    case "workshop":
      return (
        <svg {...common}>
          <circle cx="12" cy="15" r="6" />
          <path d="M9 9.8 7.5 6.5 10 3h4l2.5 3.5L15 9.8" />
        </svg>
      );
    case "products":
      return (
        <svg {...common}>
          <path d="M12 3 21 12l-9 9-9-9 9-9Z" />
          <path d="M12 7.5 16.5 12 12 16.5 7.5 12 12 7.5Z" />
        </svg>
      );
    case "customers":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
          <path d="M16 5.4a3 3 0 0 1 0 5.2M17.5 14.8c2 .8 3.5 2.6 3.5 5.2" />
        </svg>
      );
    case "analytics":
      return (
        <svg {...common}>
          <path d="M4 20V4M4 20h16" />
          <path d="M8 16v-4M12 16V8M16 16v-6M20 16V6" />
        </svg>
      );
    case "content":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="1.5" />
          <path d="M3 9h18M9 9v11" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      );
    case "menu":
      return (
        <svg {...common}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case "logout":
      return (
        <svg {...common}>
          <path d="M14 4h5v16h-5" />
          <path d="M10 8 6 12l4 4M6 12h9" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
  }
}

type NavItem = {
  label: string;
  to: string;
  icon: IconName;
  end?: boolean;
  sub?: Array<{ label: string; to: string }>;
};

const NAV: NavItem[] = [
  { label: "Home", to: "/admin", icon: "home", end: true },
  { label: "Orders", to: "/admin/orders", icon: "orders" },
  { label: "Workshop", to: "/admin/workshop", icon: "workshop" },
  {
    label: "Products",
    to: "/admin/products",
    icon: "products",
    sub: [
      { label: "Inventory", to: "/admin/products" },
      { label: "Stone prices", to: "/admin/products/stones" },
    ],
  },
  { label: "Customers", to: "/admin/customers", icon: "customers" },
  { label: "Analytics", to: "/admin/analytics", icon: "analytics" },
  {
    label: "Content",
    to: "/admin/home",
    icon: "content",
    sub: [
      { label: "Home page", to: "/admin/home" },
      { label: "Policies", to: "/admin/policies" },
    ],
  },
  {
    label: "Settings",
    to: "/admin/settings",
    icon: "settings",
    sub: [
      { label: "Store settings", to: "/admin/settings" },
      { label: "Pages", to: "/admin/settings/pages" },
    ],
  },
];

const QUICK_LINKS = [
  { label: "New product", to: "/admin/products/new" },
  { label: "Orders to accept", to: "/admin/orders?fulfillmentStatus=PLACED" },
  { label: "Settings", to: "/admin/settings" },
];

type AdminSearchResults = {
  orders: { orderNumber: string; firstName: string; lastInitial: string; status: string }[];
  products: { name: string; slug: string }[];
  customers: { name: string; orderCount: number }[];
};

/** Small "Back" control: previous admin page, or the parent when direct. */
function BackControl({ where }: { where: "bar" | "workspace" }) {
  const { confirmLeave } = useAdminLeave();
  const navigate = useNavigate();
  const location = useLocation();
  const onClick = () => {
    const target = adminBackTarget(location.pathname + location.search, readAdminStack());
    confirmLeave(() => navigate(target.to));
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        where === "bar"
          ? "inline-flex h-11 min-w-[44px] items-center justify-center gap-1 px-2 text-sm text-paper"
          : "inline-flex min-h-[44px] items-center gap-1.5 text-sm text-blue transition-colors hover:text-midnight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      }
      aria-label="Back to the previous admin page"
    >
      <BackIcon /> Back
    </button>
  );
}

export function AdminShell() {
  const { status, admin, logout } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [remoteResults, setRemoteResults] = useState<AdminSearchResults | null>(null);
  const [paymentMode, setPaymentMode] = useState<PaymentMode | null>(null);
  const drawerCloseRef = useRef<HTMLButtonElement | null>(null);
  const paletteInputRef = useRef<HTMLInputElement | null>(null);
  const [toAccept, setToAccept] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchStoreSettings()
      .then((settings) => {
        if (!cancelled) setPaymentMode(settings.paymentMode);
      })
      .catch(() => {
        // Status line falls back to the neutral label.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Paid orders waiting to be accepted, for the Orders badge.
  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    import("../lib/adminApi").then(({ adminGetOrderDashboard }) =>
      adminGetOrderDashboard()
        .then((dashboard) => {
          if (!cancelled) setToAccept(dashboard.toAccept);
        })
        .catch(() => {})
    );
    return () => {
      cancelled = true;
    };
  }, [status, location.pathname]);

  // Close the drawer on route change and on Escape; trap focus while open.
  useEffect(() => {
    setDrawerOpen(false);
    setPaletteOpen(false);
  }, [location.pathname]);

  // Remember admin pages for the Back control (session only).
  useEffect(() => {
    recordAdminPath(location.pathname + location.search);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const root = document.getElementById("admin-drawer");
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      ).filter((el) => !el.hasAttribute("disabled"));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  // Ctrl K / Cmd K opens the palette.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!paletteOpen) return;
    setPaletteQuery("");
    setPaletteIndex(0);
    requestAnimationFrame(() => paletteInputRef.current?.focus());
  }, [paletteOpen]);

  // Orders, products and customers for the palette (debounced, min 2 chars).
  useEffect(() => {
    if (!paletteOpen) return;
    if (paletteQuery.trim().length < 2) {
      setRemoteResults(null);
      return;
    }
    const timer = window.setTimeout(() => {
      adminRequest<AdminSearchResults>(`/api/admin/search?q=${encodeURIComponent(paletteQuery.trim())}`)
        .then(setRemoteResults)
        .catch(() => setRemoteResults(null));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [paletteOpen, paletteQuery]);

  const paletteResults = useMemo(() => {
    const query = paletteQuery.trim().toLowerCase();
    const pages = NAV.flatMap((item) => [
      { label: item.label, to: item.to, group: "Pages" },
      ...(item.sub ?? []).map((sub) => ({ label: sub.label, to: sub.to, group: "Pages" })),
    ]);
    const actions = QUICK_LINKS.map((link) => ({ ...link, group: "Actions" }));
    const remote = remoteResults
      ? [
          ...remoteResults.orders.map((order) => ({
            label: `${order.orderNumber}, ${order.firstName} ${order.lastInitial}. (${order.status})`,
            to: `/admin/orders/${encodeURIComponent(order.orderNumber)}`,
            group: "Orders",
          })),
          ...remoteResults.products.map((product) => ({
            label: product.name,
            to: `/admin/products?q=${encodeURIComponent(product.slug)}`,
            group: "Products",
          })),
          ...remoteResults.customers.map((customer) => ({
            label: `${customer.name} (${customer.orderCount} ${customer.orderCount === 1 ? "order" : "orders"})`,
            to: "/admin/customers",
            group: "Customers",
          })),
        ]
      : [];
    const all = [...actions, ...pages, ...remote];
    if (!query) return all.slice(0, 8);
    return all
      .filter((entry) => entry.label.toLowerCase().includes(query) || entry.to.toLowerCase().includes(query))
      .slice(0, 20);
  }, [paletteQuery, remoteResults]);

  function runPaletteEntry(to: string) {
    setPaletteOpen(false);
    navigate(to);
  }

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mist px-5">
        <p className="text-sm text-stone">Checking admin session…</p>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return <Navigate to="/admin/login" state={{ from: location.pathname + location.search }} replace />;
  }

  async function handleLogout() {
    await logout();
    navigate("/admin/login", { replace: true });
  }

  const isActivePath = (item: NavItem) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to);

  const navList = (
    <nav aria-label="Admin" className="mt-6 flex-1 overflow-y-auto px-3 pb-4">
      {collapsed ? null : (
        <p className="px-2 pb-2 text-xs text-champagne/70">Manage</p>
      )}
      <ul className="space-y-1">
        {NAV.map((item) => {
          const active = isActivePath(item);
          return (
            <li key={item.label}>
              <NavLink
                to={item.to}
                end={item.end}
                title={collapsed ? item.label : undefined}
                className={`group relative flex min-h-[44px] items-center gap-3 rounded-[4px] px-3 text-sm transition-colors ${
                  active
                    ? "bg-blue text-paper"
                    : "text-paper/85 hover:bg-blue/35 hover:text-paper"
                } ${collapsed ? "justify-center px-0" : ""}`}
              >
                {active ? (
                  <span aria-hidden="true" className="absolute inset-y-1 left-0 w-0.5 bg-serenity" />
                ) : null}
                <AdminIcon
                  name={item.icon}
                  className={`h-5 w-5 shrink-0 ${active ? "text-serenity" : "text-paper/80 group-hover:text-paper"}`}
                />
                {collapsed ? null : (
                  <>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.label === "Orders" && toAccept ? (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-serenity px-1 text-[10px] font-semibold text-midnight">
                        {toAccept}
                      </span>
                    ) : null}
                    {item.sub ? (
                      <AdminIcon
                        name="chevron"
                        className={`h-4 w-4 transition-transform ${active ? "rotate-180 text-serenity" : "text-paper/50"}`}
                      />
                    ) : null}
                  </>
                )}
              </NavLink>
              {item.sub && active && !collapsed ? (
                <ul className="mt-1 space-y-0.5 pl-10">
                  {item.sub.map((sub) => (
                    <li key={sub.label}>
                      <NavLink
                        to={sub.to}
                        end
                        className={({ isActive }) =>
                          `flex min-h-[44px] items-center text-[13px] transition-colors ${
                            isActive ? "text-serenity" : "text-paper/70 hover:text-serenity"
                          }`
                        }
                      >
                        {sub.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const sidebarFooter = (
    <div className="border-t border-serenity/15 px-4 py-4">
      <p className="truncate text-xs text-paper/80">{admin?.email}</p>
      <button
        type="button"
        onClick={() => void handleLogout()}
        className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 bg-serenity px-3 text-sm font-medium text-midnight transition-colors hover:bg-serenity/85"
      >
        <AdminIcon name="logout" className="h-4 w-4" />
        Log out
      </button>
      <p className="mt-3 flex items-center gap-2 text-[11px] leading-4 text-paper/60">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${
            paymentMode === "live" ? "bg-success" : "bg-champagne"
          }`}
        />
        {paymentMode ? PAYMENT_MODE_LABELS[paymentMode] : "Checking payments…"}
      </p>
    </div>
  );

  const wordmark = (
    <Link to="/admin" className="block" aria-label="Jerlia admin home">
      <span className="flex items-center gap-2.5">
        <JerliaMark className="h-7 w-7 text-serenity" />
        <span className="font-display text-xl leading-none text-paper">Jerlia</span>
        <span className="text-xs font-medium text-serenity">
          admin
        </span>
      </span>
    </Link>
  );

  return (
    <AdminLeaveProvider>
    <div className="min-h-screen bg-mist text-midnight">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 bg-midnight px-4 text-paper lg:hidden">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open admin menu"
            aria-expanded={drawerOpen}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-paper"
          >
            <AdminIcon name="menu" />
          </button>
          {location.pathname !== "/admin" ? <BackControl where="bar" /> : null}
        </div>
        <Link to="/admin" className="flex shrink-0 items-center gap-2">
          <JerliaMark className="h-6 w-6 text-serenity" />
          <span className="font-display text-base leading-none text-paper">Jerlia</span>
          <span className="text-xs font-medium text-serenity">admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label="Search admin"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center text-paper"
        >
          <AdminIcon name="search" />
        </button>
      </div>

      <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Desktop sidebar */}
        <aside
          className={`sticky top-0 hidden h-screen flex-col overflow-hidden bg-midnight text-paper lg:flex ${
            collapsed ? "items-center" : ""
          }`}
        >
          <div className={`relative z-10 flex h-full w-full flex-col ${collapsed ? "items-center" : ""}`}>
            <div className={`w-full px-5 pt-6 ${collapsed ? "flex flex-col items-center px-2" : ""}`}>
              {collapsed ? (
                <Link to="/admin" aria-label="Jerlia admin home" className="font-display text-lg text-paper">
                  J
                </Link>
              ) : (
                wordmark
              )}
              <div className={`mt-4 flex items-center gap-2 ${collapsed ? "justify-center" : "justify-between"}`}>
                <span className="text-xs text-champagne/70">Menu</span>
                <button
                  type="button"
                  onClick={() => setCollapsed((value) => !value)}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-expanded={!collapsed}
                  className="inline-flex h-8 w-8 items-center justify-center text-paper/70 transition-colors hover:text-serenity"
                >
                  <AdminIcon name="chevron" className={`h-4 w-4 transition-transform ${collapsed ? "-rotate-90" : "rotate-90"}`} />
                </button>
              </div>
              {collapsed ? null : (
                <button
                  type="button"
                  onClick={() => setPaletteOpen(true)}
                  className="mt-3 flex min-h-[44px] w-full items-center gap-2 border border-serenity/25 bg-midnight/40 px-3 text-left text-sm text-paper/70 transition-colors hover:border-serenity/50 hover:text-paper"
                >
                  <AdminIcon name="search" className="h-4 w-4" />
                  <span className="flex-1">Search</span>
                  <kbd className="border border-serenity/25 px-1.5 py-0.5 text-[10px] text-paper/60">Ctrl K</kbd>
                </button>
              )}
            </div>
            {navList}
            {sidebarFooter}
          </div>
        </aside>

        {/* Mobile drawer */}
        {drawerOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Close admin menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-midnight/60"
            />
            <aside
              id="admin-drawer"
              className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col overflow-hidden bg-midnight text-paper"
              aria-label="Admin menu"
            >
              <div className="relative z-10 flex h-full flex-col">
                <div className="flex items-start justify-between gap-2 px-5 pt-5">
                  {wordmark}
                  <button
                    ref={drawerCloseRef}
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close admin menu"
                    className="inline-flex h-11 w-11 items-center justify-center text-paper"
                  >
                    <AdminIcon name="close" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setPaletteOpen(true);
                  }}
                  className="mx-5 mt-3 flex min-h-[44px] items-center gap-2 border border-serenity/25 bg-midnight/40 px-3 text-left text-sm text-paper/70"
                >
                  <AdminIcon name="search" className="h-4 w-4" />
                  Search
                </button>
                {navList}
                {sidebarFooter}
              </div>
            </aside>
          </div>
        ) : null}

        {/* Workspace */}
        <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {location.pathname !== "/admin" ? (
            <div className="mb-3 hidden lg:block">
              <BackControl where="workspace" />
            </div>
          ) : null}
          <Outlet />
        </main>
      </div>

      {/* Command palette */}
      {paletteOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-midnight/50 px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <button
            type="button"
            aria-label="Close search"
            onClick={() => setPaletteOpen(false)}
            className="absolute inset-0"
          />
          <div className="relative w-full max-w-lg border border-line bg-paper shadow-float">
            <div className="flex items-center gap-2 border-b border-line px-4">
              <AdminIcon name="search" className="h-4 w-4 text-stone" />
              <input
                ref={paletteInputRef}
                value={paletteQuery}
                onChange={(event) => {
                  setPaletteQuery(event.target.value);
                  setPaletteIndex(0);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setPaletteOpen(false);
                  } else if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setPaletteIndex((index) => Math.min(index + 1, paletteResults.length - 1));
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setPaletteIndex((index) => Math.max(index - 1, 0));
                  } else if (event.key === "Enter" && paletteResults[paletteIndex]) {
                    event.preventDefault();
                    runPaletteEntry(paletteResults[paletteIndex].to);
                  }
                }}
                placeholder="Search pages and actions"
                aria-label="Search admin"
                className="min-h-[52px] flex-1 bg-transparent text-sm text-midnight outline-none placeholder:text-stone"
              />
              <kbd className="border border-line px-1.5 py-0.5 text-[10px] text-stone">Esc</kbd>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {paletteResults.length === 0 ? (
                <li className="px-3 py-6 text-center text-sm text-stone">No matches.</li>
              ) : (
                paletteResults.map((entry, index) => (
                  <li key={`${entry.group}-${entry.to}-${entry.label}`}>
                    <button
                      type="button"
                      onMouseEnter={() => setPaletteIndex(index)}
                      onClick={() => runPaletteEntry(entry.to)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-3 px-3 text-left text-sm ${
                        index === paletteIndex ? "bg-champagne/30 text-midnight" : "text-midnight hover:bg-mist"
                      }`}
                    >
                      <span>{entry.label}</span>
                      <span className="text-xs text-stone">{entry.group}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
            <p className="border-t border-line px-4 py-2 text-[11px] text-stone">
              Tip: use the arrow keys and Enter.
            </p>
          </div>
        </div>
      ) : null}
    </div>
    </AdminLeaveProvider>
  );
}


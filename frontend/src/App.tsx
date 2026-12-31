import { ProductQuickView } from "./components/ProductQuickView";
import { lazy, Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { HomePage } from "./pages/HomePage";
import { AdminAuthProvider } from "./lib/adminAuth";
import { AdminShell } from "./components/AdminShell";
import { markInitialPaintDone } from "./lib/pageTransition";

const CategoryPage = lazy(() => import("./pages/RingsPage").then((m) => ({ default: m.CategoryPage })));
const ShapesPage = lazy(() => import("./pages/ShapesPage").then((m) => ({ default: m.ShapesPage })));
const ProductDetailPage = lazy(() =>
  import("./pages/RingDetailPage").then((m) => ({ default: m.ProductDetailPage }))
);
// Fetch the product page code once the browser is idle, so opening a ring feels quick.
if (typeof window !== "undefined") {
  window.setTimeout(() => void import("./pages/RingDetailPage").catch(() => {}), 2500);
}
const ReadyToShipPage = lazy(() => import("./pages/ReadyToShipPage").then((m) => ({ default: m.ReadyToShipPage })));
const ContactPage = lazy(() => import("./pages/ContactPage").then((m) => ({ default: m.ContactPage })));
const ShippingPage = lazy(() => import("./pages/ShippingPage").then((m) => ({ default: m.ShippingPage })));
const ReturnsPage = lazy(() => import("./pages/ReturnsPage").then((m) => ({ default: m.ReturnsPage })));
const TermsPage = lazy(() => import("./pages/TermsPage").then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage").then((m) => ({ default: m.PrivacyPage })));
const RingSizeGuidePage = lazy(() =>
  import("./pages/RingSizeGuidePage").then((m) => ({ default: m.RingSizeGuidePage }))
);
const SavedRingsPage = lazy(() =>
  import("./pages/SavedRingsPage").then((m) => ({ default: m.SavedRingsPage }))
);
const BuildStonePage = lazy(() =>
  import("./pages/BuildStonePage").then((m) => ({ default: m.BuildStonePage }))
);
const StoneViewPage = lazy(() =>
  import("./pages/StoneViewPage").then((m) => ({ default: m.StoneViewPage }))
);
const BuildRingPage = lazy(() =>
  import("./pages/BuildRingPage").then((m) => ({ default: m.BuildRingPage }))
);
const AdminStonePricesPage = lazy(() =>
  import("./pages/admin/AdminStonePricesPage").then((m) => ({ default: m.AdminStonePricesPage }))
);
const CartPage = lazy(() => import("./pages/CartPage").then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage").then((m) => ({ default: m.CheckoutPage })));
const OrderConfirmationPage = lazy(() =>
  import("./pages/OrderConfirmationPage").then((m) => ({ default: m.OrderConfirmationPage }))
);
const NotFoundPage = lazy(() => import("./pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })));
const AboutPage = lazy(() => import("./pages/AboutPage").then((m) => ({ default: m.AboutPage })));
const AdminLoginPage = lazy(() =>
  import("./pages/admin/AdminLoginPage").then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import("./pages/admin/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage }))
);
const TrackPage = lazy(() => import("./pages/TrackPage").then((m) => ({ default: m.TrackPage })));
const AdminProductsPage = lazy(() =>
  import("./pages/admin/AdminProductsPage").then((m) => ({ default: m.AdminProductsPage }))
);
const AdminProductFormPage = lazy(() =>
  import("./pages/admin/AdminProductFormPage").then((m) => ({ default: m.AdminProductFormPage }))
);
const AdminOrdersPage = lazy(() =>
  import("./pages/admin/AdminOrdersPage").then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminOrderDetailPage = lazy(() =>
  import("./pages/admin/AdminOrderDetailPage").then((m) => ({ default: m.AdminOrderDetailPage }))
);
const AdminWorkshopPage = lazy(() =>
  import("./pages/admin/AdminWorkshopPage").then((m) => ({ default: m.AdminWorkshopPage }))
);
const AdminJobCardPage = lazy(() =>
  import("./pages/admin/AdminJobCardPage").then((m) => ({ default: m.AdminJobCardPage }))
);
const AdminSettingsPage = lazy(() =>
  import("./pages/admin/AdminSettingsPage").then((m) => ({ default: m.AdminSettingsPage }))
);
const CustomPage = lazy(() => import("./pages/CustomPage").then((m) => ({ default: m.CustomPage })));
const AdminPagesPage = lazy(() =>
  import("./pages/admin/AdminPagesPage").then((m) => ({ default: m.AdminPagesPage }))
);
const AdminPageEditPage = lazy(() =>
  import("./pages/admin/AdminPageEditPage").then((m) => ({ default: m.AdminPageEditPage }))
);
const AdminPoliciesPage = lazy(() =>
  import("./pages/admin/AdminPoliciesPage").then((m) => ({ default: m.AdminPoliciesPage }))
);
const AdminPolicyEditPage = lazy(() =>
  import("./pages/admin/AdminPolicyEditPage").then((m) => ({ default: m.AdminPolicyEditPage }))
);
const AdminHomePage = lazy(() =>
  import("./pages/admin/AdminHomePage").then((m) => ({ default: m.AdminHomePage }))
);
const AdminCustomersPage = lazy(() =>
  import("./pages/admin/AdminCustomersPage").then((m) => ({ default: m.AdminCustomersPage }))
);
const AdminCustomerDetailPage = lazy(() =>
  import("./pages/admin/AdminCustomerDetailPage").then((m) => ({ default: m.AdminCustomerDetailPage }))
);
const AdminAnalyticsPage = lazy(() =>
  import("./pages/admin/AdminAnalyticsPage").then((m) => ({ default: m.AdminAnalyticsPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-paper" aria-busy="true">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-champagne border-t-transparent" aria-hidden="true" />
      <span className="sr-only">Loading page</span>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  // Set by a product card, so the list stays on screen behind the product box.
  const background = (location.state as { background?: typeof location } | null)?.background;
  useEffect(() => {
    markInitialPaintDone();
  }, []);
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes location={background ?? location}>
        <Route path="/" element={<HomePage />} />
        <Route path="/ready-to-ship" element={<ReadyToShipPage />} />
        <Route path="/rings" element={<CategoryPage key="rings" category="rings" />} />
        <Route path="/wedding-rings" element={<CategoryPage key="wedding-rings" category="wedding-rings" />} />
        <Route path="/necklaces" element={<CategoryPage key="necklaces" category="necklaces" />} />
        <Route path="/earrings" element={<CategoryPage key="earrings" category="earrings" />} />
        <Route path="/bracelets" element={<CategoryPage key="bracelets" category="bracelets" />} />
        <Route path="/rings/:slug" element={<ProductDetailPage key="rings-detail" category="rings" />} />
        <Route
          path="/wedding-rings/:slug"
          element={<ProductDetailPage key="wedding-rings-detail" category="wedding-rings" />}
        />
        <Route
          path="/necklaces/:slug"
          element={<ProductDetailPage key="necklaces-detail" category="necklaces" />}
        />
        <Route
          path="/earrings/:slug"
          element={<ProductDetailPage key="earrings-detail" category="earrings" />}
        />
        <Route
          path="/bracelets/:slug"
          element={<ProductDetailPage key="bracelets-detail" category="bracelets" />}
        />
        <Route path="/build/stone" element={<BuildStonePage />} />
        <Route path="/build/stone/view" element={<StoneViewPage />} />
        <Route path="/build/ring" element={<BuildRingPage />} />
        <Route path="/saved" element={<SavedRingsPage />} />
        <Route path="/shapes" element={<ShapesPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/shipping" element={<ShippingPage />} />
        <Route path="/returns" element={<ReturnsPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/ring-size-guide" element={<RingSizeGuidePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/pages/:slug" element={<CustomPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/track/:token" element={<TrackPage />} />

        <Route
          path="/admin"
          element={
            <AdminAuthProvider>
              <Outlet />
            </AdminAuthProvider>
          }
        >
          <Route path="login" element={<AdminLoginPage />} />
          <Route path="orders/:orderNumber/job-card" element={<AdminJobCardPage />} />
          <Route element={<AdminShell />}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="products/stones" element={<AdminStonePricesPage />} />
            <Route path="products/new" element={<AdminProductFormPage />} />
            <Route path="products/:id/edit" element={<AdminProductFormPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="orders/:orderNumber" element={<AdminOrderDetailPage />} />
            <Route path="workshop" element={<AdminWorkshopPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="customers/:id" element={<AdminCustomerDetailPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="home" element={<AdminHomePage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="settings/pages" element={<AdminPagesPage />} />
            <Route path="settings/pages/new" element={<AdminPageEditPage />} />
            <Route path="settings/pages/:id" element={<AdminPageEditPage />} />
            <Route path="policies" element={<AdminPoliciesPage />} />
            <Route path="policies/:slug" element={<AdminPolicyEditPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {background ? (
        <ProductQuickView>
          <Routes>
            <Route path="/rings/:slug" element={<ProductDetailPage key="rings-quick" category="rings" />} />
            <Route path="/wedding-rings/:slug" element={<ProductDetailPage key="wedding-rings-quick" category="wedding-rings" />} />
            <Route path="/necklaces/:slug" element={<ProductDetailPage key="necklaces-quick" category="necklaces" />} />
            <Route path="/earrings/:slug" element={<ProductDetailPage key="earrings-quick" category="earrings" />} />
            <Route path="/bracelets/:slug" element={<ProductDetailPage key="bracelets-quick" category="bracelets" />} />
          </Routes>
        </ProductQuickView>
      ) : null}
    </Suspense>
  );
}

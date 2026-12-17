import { Navigate, Outlet, Route, Routes } from "react-router";
import { HomePage } from "./pages/HomePage";
import { RingsPage } from "./pages/RingsPage";
import { RingDetailPage } from "./pages/RingDetailPage";
import { ContactPage } from "./pages/ContactPage";
import { ShippingPage } from "./pages/ShippingPage";
import { ReturnsPage } from "./pages/ReturnsPage";
import { TermsPage } from "./pages/TermsPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { RingSizeGuidePage } from "./pages/RingSizeGuidePage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { OrderConfirmationPage } from "./pages/OrderConfirmationPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { AdminAuthProvider } from "./lib/adminAuth";
import { AdminShell } from "./components/AdminShell";
import { AdminLoginPage } from "./pages/admin/AdminLoginPage";
import { AdminProductsPage } from "./pages/admin/AdminProductsPage";
import { AdminProductFormPage } from "./pages/admin/AdminProductFormPage";
import { AdminOrdersPage } from "./pages/admin/AdminOrdersPage";
import { AdminOrderDetailPage } from "./pages/admin/AdminOrderDetailPage";
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage";
import { AdminPoliciesPage } from "./pages/admin/AdminPoliciesPage";
import { AdminPolicyEditPage } from "./pages/admin/AdminPolicyEditPage";
import { AdminHomePage } from "./pages/admin/AdminHomePage";
import { AboutPage } from "./pages/AboutPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/rings" element={<RingsPage />} />
      <Route path="/rings/:slug" element={<RingDetailPage />} />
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

      <Route
        path="/admin"
        element={
          <AdminAuthProvider>
            <Outlet />
          </AdminAuthProvider>
        }
      >
        <Route path="login" element={<AdminLoginPage />} />
        <Route element={<AdminShell />}>
          <Route index element={<Navigate to="/admin/products" replace />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="products/new" element={<AdminProductFormPage />} />
          <Route path="products/:id/edit" element={<AdminProductFormPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="orders/:orderNumber" element={<AdminOrderDetailPage />} />
          <Route path="home" element={<AdminHomePage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="policies" element={<AdminPoliciesPage />} />
          <Route path="policies/:slug" element={<AdminPolicyEditPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin/products" replace />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

import { Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
import { RingsPage } from "./pages/RingsPage";
import { RingDetailPage } from "./pages/RingDetailPage";
import { ContactPage } from "./pages/ContactPage";
import { ShippingPage } from "./pages/ShippingPage";
import { ReturnsPage } from "./pages/ReturnsPage";
import { RingSizeGuidePage } from "./pages/RingSizeGuidePage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { OrderConfirmationPage } from "./pages/OrderConfirmationPage";
import { NotFoundPage } from "./pages/NotFoundPage";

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
      <Route path="/ring-size-guide" element={<RingSizeGuidePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

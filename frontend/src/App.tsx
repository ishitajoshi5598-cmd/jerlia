import { Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
import { RingsPage } from "./pages/RingsPage";
import { ComingSoonPage } from "./pages/ComingSoonPage";
import { ContactPage } from "./pages/ContactPage";
import { ShippingPage } from "./pages/ShippingPage";
import { ReturnsPage } from "./pages/ReturnsPage";
import { RingSizeGuidePage } from "./pages/RingSizeGuidePage";
import { CartPage } from "./pages/CartPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/rings" element={<RingsPage />} />
      <Route
        path="/rings/:slug"
        element={
          <ComingSoonPage
            title="Ring details coming soon"
            message="Full product details are on the way. Soon you’ll be able to view each ring up close, choose a size, and learn more about its materials."
          />
        }
      />
      <Route path="/cart" element={<CartPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/shipping" element={<ShippingPage />} />
      <Route path="/returns" element={<ReturnsPage />} />
      <Route path="/ring-size-guide" element={<RingSizeGuidePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

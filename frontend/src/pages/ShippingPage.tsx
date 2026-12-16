import { useDocumentTitle } from "../lib/useDocumentTitle";
import { InfoPage } from "../components/InfoPage";

export function ShippingPage() {
  useDocumentTitle("Shipping | Jerlia");
  return (
    <InfoPage
      title="Shipping"
      description="Clear, careful delivery for every order."
    >
      <p><span className="text-ink-900">Processing (placeholder):</span> Orders typically ship within 2–5 business days.</p>
      <p><span className="text-ink-900">Delivery (placeholder):</span> Delivery times vary by destination and will be shown at checkout.</p>
      <p><span className="text-ink-900">Packaging (placeholder):</span> Each ring is packaged securely for transit.</p>
      <p>This is placeholder shipping information and will be replaced with final details.</p>
    </InfoPage>
  );
}

import { useDocumentTitle } from "../lib/useDocumentTitle";
import { InfoPage } from "../components/InfoPage";

export function ReturnsPage() {
  useDocumentTitle("Returns | Jerlia");
  return (
    <InfoPage
      title="Returns"
      description="We want you to feel confident in your choice."
    >
      <p><span className="text-ink-900">Return window (placeholder):</span> Returns accepted within 30 days of delivery.</p>
      <p><span className="text-ink-900">Condition (placeholder):</span> Items must be unworn and in original packaging.</p>
      <p><span className="text-ink-900">How to start (placeholder):</span> Contact us with your order number to request a return.</p>
      <p>This is placeholder returns information and will be replaced with final details.</p>
    </InfoPage>
  );
}

import { useDocumentTitle } from "../lib/useDocumentTitle";
import { InfoPage } from "../components/InfoPage";

export function ContactPage() {
  useDocumentTitle("Contact | Jerlia");
  return (
    <InfoPage
      title="Contact"
      description="We’re here to help with questions about our rings, orders, and care."
    >
      <p>
        <span className="text-ink-900">Email (placeholder):</span> hello@jerlia.example
      </p>
      <p>
        <span className="text-ink-900">Hours (placeholder):</span> Monday–Friday, 9:00 AM–5:00 PM (UTC)
      </p>
      <p>This is placeholder contact information and will be replaced with final details.</p>
    </InfoPage>
  );
}

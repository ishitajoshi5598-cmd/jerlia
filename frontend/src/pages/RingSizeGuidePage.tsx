import { useDocumentTitle } from "../lib/useDocumentTitle";
import { InfoPage } from "../components/InfoPage";

export function RingSizeGuidePage() {
  useDocumentTitle("Ring size guide | Jerlia");
  return (
    <InfoPage
      title="Ring size guide"
      description="A comfortable fit makes all the difference."
    >
      <p><span className="text-ink-900">Tip (placeholder):</span> Measure a ring you already own that fits the intended finger, or measure your finger at the end of the day when it is warm.</p>
      <p><span className="text-ink-900">Sizes (placeholder):</span> Our rings are currently offered in US sizes 5–9.</p>
      <p><span className="text-ink-900">Between sizes (placeholder):</span> If you are between sizes, we generally recommend choosing the larger size for comfort.</p>
      <p>This is placeholder sizing guidance and will be replaced with a full guide.</p>
    </InfoPage>
  );
}

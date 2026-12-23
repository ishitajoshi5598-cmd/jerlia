import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { InfoPage } from "../components/InfoPage";

export function RingSizeGuidePage() {
  useDocumentTitle("Ring size guide | Jerlia", { canonicalPath: "/ring-size-guide" });
  return (
    <InfoPage
      title="Ring size guide"
      description="A comfortable fit makes all the difference — and finding yours takes only a moment."
    >
      <p>
        Measure a ring you already own that fits the intended finger, or measure your finger at
        the end of the day when it is warm.
      </p>
      <p>
        Our rings are currently offered in US sizes 5–9. If you are between sizes, we generally
        recommend choosing the larger size for comfort.
      </p>
      <p>
        Still unsure?{" "}
        <Link to="/contact" className="text-link inline-flex min-h-[44px] items-center text-midnight">
          Contact us
        </Link>{" "}
        and we&rsquo;ll be glad to help you find the right fit.
      </p>
    </InfoPage>
  );
}

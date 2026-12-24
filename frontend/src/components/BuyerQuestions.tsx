import { Link } from "react-router";
import { RingDisclosure } from "./RingFacts";

/** Short answers that match the Returns policy. Update both together. */
export function BuyerQuestions({
  madeToOrder,
  engraved,
  onSizeGuide,
}: {
  madeToOrder: boolean;
  engraved: boolean;
  onSizeGuide: () => void;
}) {
  return (
    <>
      <RingDisclosure title="Can I return it?">
        <p>
          {madeToOrder
            ? "This ring is made to order for you, so we cannot take it back because you changed your mind."
            : engraved
              ? "Without engraving, you can return this ring within 14 days of delivery if it is unworn. With engraving, we cannot take it back because you changed your mind."
              : "Yes, within 14 days of delivery if it is unworn and in its original box. You pay for return shipping. Engraved or altered rings cannot come back."}
        </p>
        <p>
          If a ring arrives faulty, damaged or wrong, contact us within 30 days. We will repair it,
          replace it or refund you in full.
        </p>
        <p>
          <Link to="/returns" className="text-link inline-flex min-h-[44px] items-center">
            Read the Returns policy
          </Link>
        </p>
      </RingDisclosure>
      <RingDisclosure title="Can I cancel my order?">
        <p>
          Yes. You can cancel within 24 hours of paying and get a full refund.{" "}
          {madeToOrder
            ? "After that, we cannot cancel once we have started making your ring, unless we are running late."
            : "After that, you can still cancel until we dispatch it. We cannot cancel an engraved ring once work has started."}
        </p>
      </RingDisclosure>
      <RingDisclosure title="What if I do not know the size?">
        <p>
          Measure a ring that already fits, or measure the finger. Our guide shows both. If you are
          between two sizes, contact us before you order.
        </p>
        <button
          type="button"
          onClick={onSizeGuide}
          className="text-link inline-flex min-h-[44px] items-center"
        >
          Find your size
        </button>
      </RingDisclosure>
    </>
  );
}

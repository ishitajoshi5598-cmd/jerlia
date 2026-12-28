import { Link } from "react-router";
import { RingDisclosure } from "./RingFacts";
import { CATEGORY_RULES, type CategorySlug } from "../lib/categories";

/** Short answers that match the Returns policy. Update both together. */
export function BuyerQuestions({
  madeToOrder,
  engraved,
  onSizeGuide,
  category = "rings",
}: {
  madeToOrder: boolean;
  engraved: boolean;
  onSizeGuide: () => void;
  category?: CategorySlug;
}) {
  const rules = CATEGORY_RULES[category];
  const noun = rules.itemNoun;
  const canEngrave = rules.allowsEngraving;

  return (
    <>
      <RingDisclosure title="Can I return it?">
        <p>
          {madeToOrder
            ? `This ${noun} is made to order for you, so we cannot take it back because you changed your mind.`
            : engraved && canEngrave
              ? `Without engraving, you can return this ${noun} within 14 days of delivery if it is unworn. With engraving, we cannot take it back because you changed your mind.`
              : `Yes, within 14 days of delivery if it is unworn and in its original box. You pay for return shipping.${
                  canEngrave ? " Engraved or altered rings cannot come back." : ""
                }`}
        </p>
        <p>
          If your {noun} arrives faulty, damaged or wrong, contact us within 30 days. We will
          repair it, replace it or refund you in full.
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
            ? `After that, we cannot cancel once we have started making your ${noun}, unless we are running late.`
            : `After that, you can still cancel until we dispatch it.${
                canEngrave ? " We cannot cancel an engraved ring once work has started." : ""
              }`}
        </p>
      </RingDisclosure>
      {rules.usesRingSize ? (
        <RingDisclosure title="What if I do not know the size?">
          <p>
            Measure a ring that already fits, or measure the finger. Our guide shows both. If you
            are between two sizes, contact us before you order.
          </p>
          <button
            type="button"
            onClick={onSizeGuide}
            className="text-link inline-flex min-h-[44px] items-center"
          >
            Find your size
          </button>
        </RingDisclosure>
      ) : null}
      {category === "necklaces" ? (
        <RingDisclosure title="Which chain length should I choose?">
          <p>
            A 16 inch chain sits at the collarbone, 18 inch just below it and 20 inch lower on the
            chest. If you are between two lengths, contact us before you order.
          </p>
        </RingDisclosure>
      ) : null}
    </>
  );
}

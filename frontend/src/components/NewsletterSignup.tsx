import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { FaqItem } from "../lib/homeApi";
import { NewsletterForm } from "./NewsletterForm";
import { formatLeadTime } from "./HomeSections";

/**
 * 6. Newsletter and short FAQ side by side: a five-column letter on the
 * left, the four editable questions on the right.
 */
export function NewsletterSignup({
  faqs,
  dispatchDays = 15,
}: {
  faqs: FaqItem[];
  dispatchDays?: number;
}) {
  const questions = faqs.slice(0, 4);
  const [openId, setOpenId] = useState<string | null>(questions[0]?.id ?? null);

  useEffect(() => {
    if (openId && !questions.some((faq) => faq.id === openId)) {
      setOpenId(questions[0]?.id ?? null);
    }
  }, [openId, questions]);

  return (
    <section aria-labelledby="newsletter-heading" className="bg-paper py-12 sm:py-16 md:py-20">
      <div className="container-page grid gap-10 border-t border-line pt-10 lg:grid-cols-12 lg:gap-16 lg:pt-14">
        <div className="min-w-0 lg:col-span-5">
          <p className="eyebrow">The Jerlia letter</p>
          <h2 id="newsletter-heading" className="section-title mt-2">
            Stay in touch
          </h2>
          <p className="lede mt-4 max-w-sm">
            New rings, how they are made and care notes. Sent occasionally, never more than
            once a month.
          </p>
          <NewsletterForm className="mt-6 max-w-md" />
        </div>

        <div className="min-w-0 lg:col-span-7">
          <h2 id="faq-heading" className="section-title">
            A few things to know
          </h2>
          {questions.length > 0 ? (
            <ul className="mt-6 border-t border-line" aria-labelledby="faq-heading">
              {questions.map((faq) => {
                const open = openId === faq.id;
                return (
                  <li key={faq.id} className="border-b border-line">
                    <h3>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`faq-panel-${faq.id}`}
                        id={`faq-button-${faq.id}`}
                        onClick={() => setOpenId(open ? null : faq.id)}
                        className="flex min-h-[56px] w-full items-center justify-between gap-4 py-3 text-left font-display text-lg leading-snug text-midnight transition-colors hover:text-blue"
                      >
                        <span>{faq.question}</span>
                        <span
                          aria-hidden="true"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-line text-base text-blue"
                        >
                          {open ? "\u2013" : "+"}
                        </span>
                      </button>
                    </h3>
                    <div
                      id={`faq-panel-${faq.id}`}
                      role="region"
                      aria-labelledby={`faq-button-${faq.id}`}
                      hidden={!open}
                      className="pb-5 pr-10 text-sm leading-7 text-stone"
                    >
                      {formatLeadTime(faq.answer, dispatchDays)}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm leading-6 text-stone">
              Questions about sizing, shipping or payment?{" "}
              <Link to="/contact" className="text-blue underline underline-offset-4">
                Contact us
              </Link>{" "}
              and we will help before you order.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

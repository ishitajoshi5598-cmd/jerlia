import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { FaqItem } from "../lib/homeApi";
import { formatLeadTime } from "./HomeSections";

/** The four editable questions that close the home page. */
export function QuestionsSection({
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

  if (questions.length === 0) return null;

  return (
    <section aria-labelledby="faq-heading" className="bg-paper py-14 sm:py-20 lg:py-24">
      <div className="container-page grid gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="min-w-0 lg:col-span-5">
          <h2 id="faq-heading" className="section-title">
            Before you order
          </h2>
          <p className="mt-4 max-w-sm text-base leading-7 text-stone">
            Still unsure about a size or a stone?{" "}
            <Link to="/contact" className="text-link text-midnight">
              Ask us first
            </Link>
            .
          </p>
        </div>

        <ul className="min-w-0 border-t border-line lg:col-span-7">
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
                    className="flex min-h-[64px] w-full items-center justify-between gap-6 py-4 text-left font-display text-xl leading-snug text-midnight transition-colors hover:text-blue"
                  >
                    <span>{faq.question}</span>
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 18 18"
                      stroke="currentColor"
                      strokeWidth={1.25}
                      aria-hidden="true"
                      className="shrink-0 text-blue"
                    >
                      <path d="M2 9h14" />
                      {open ? null : <path d="M9 2v14" />}
                    </svg>
                  </button>
                </h3>
                <div
                  id={`faq-panel-${faq.id}`}
                  role="region"
                  aria-labelledby={`faq-button-${faq.id}`}
                  hidden={!open}
                  className="max-w-xl pb-6 text-base leading-7 text-stone"
                >
                  {formatLeadTime(faq.answer, dispatchDays)}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

import type { ReactNode } from "react";
import { Link } from "react-router";

export type RingStep = {
  title: string;
  /** What was chosen, or what to do. */
  detail: string;
  done?: boolean;
  to?: string;
  onClick?: () => void;
};

const ICONS: ReactNode[] = [
  <path key="ring" d="M12 21a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM9 3l3 5 3-5" />,
  <path key="stone" d="M7 4h10l4 5.5L12 21 3 9.5 7 4ZM3 9.5h18M9 9.5 12 21l3-11.5" />,
  <path
    key="complete"
    d="M12 21.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM9 2.5h6l2 2.8-5 4.2-5-4.2 2-2.8Z"
  />,
];

/** Ring, stone, complete: where the customer is, and what they have chosen. */
export function RingSteps({ steps, current }: { steps: RingStep[]; current: number }) {
  return (
    <nav aria-label="Steps to your ring">
      <ol className="grid grid-cols-3 border border-line bg-white">
        {steps.map((step, index) => {
          const active = index === current;
          const body = (
            <>
              <span
                aria-hidden="true"
                className={`font-display text-2xl leading-none sm:text-4xl ${
                  active || step.done ? "text-blue" : "text-stone"
                }`}
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium leading-tight text-midnight sm:text-[15px]">
                  {step.title}
                </span>
                <span className="mt-0.5 line-clamp-2 text-xs leading-tight text-stone sm:text-[13px]">
                  {step.detail}
                </span>
              </span>
              <svg
                width="30"
                height="30"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                strokeLinejoin="round"
                aria-hidden="true"
                className={`hidden shrink-0 md:block ${active ? "text-blue" : "text-serenity"}`}
              >
                {ICONS[index]}
              </svg>
            </>
          );
          const look = `flex h-full min-h-[60px] w-full items-center gap-2 border-b-[3px] px-2 py-2 text-left sm:gap-4 sm:px-5 ${
            active ? "border-blue bg-mist" : step.done ? "border-champagne" : "border-transparent"
          }`;
          const link = `${look} transition-colors hover:bg-mist focus-visible:outline-offset-[-2px]`;
          return (
            <li
              key={step.title}
              aria-current={active ? "step" : undefined}
              className="min-w-0 border-l border-line first:border-l-0"
            >
              {step.to ? (
                <Link to={step.to} className={link}>
                  {body}
                </Link>
              ) : step.onClick ? (
                <button type="button" onClick={step.onClick} className={link}>
                  {body}
                </button>
              ) : (
                <div className={look}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

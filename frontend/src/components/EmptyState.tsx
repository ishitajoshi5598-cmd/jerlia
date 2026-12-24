import type { ReactNode } from "react";

type Props = {
  title: string;
  message: string;
  /** A small drawing above the words. */
  figure?: ReactNode;
  /** The one useful next step. */
  action?: ReactNode;
};

export function EmptyState({ title, message, figure, action }: Props) {
  return (
    <div className="flex flex-col items-center border-y border-line px-5 py-14 text-center">
      {figure}
      <p className="font-display text-2xl leading-tight text-midnight md:text-3xl">{title}</p>
      <p className="mt-3 max-w-md text-[15px] leading-6 text-stone">{message}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

import { useEffect, useRef, type ReactNode } from "react";

/** A pop-up for one choice. It opens when it is rendered. */
export function ChoiceDialog({
  title,
  intro,
  wide = false,
  onClose,
  children,
}: {
  title: string;
  intro?: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    if (dialog && !dialog.open) dialog.showModal();
    heading.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="choice-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`no-scrollbar m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto border-t-4 border-champagne bg-paper p-0 text-midnight backdrop:bg-midnight/60 ${
        wide ? "max-w-3xl" : "max-w-xl"
      }`}
    >
      <div className="p-5 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2
            ref={heading}
            tabIndex={-1}
            id="choice-dialog-title"
            className="font-display outline-none text-[26px] leading-tight sm:text-3xl"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center hover:text-blue"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {intro ? <p className="mt-2 text-[15px] leading-6 text-stone">{intro}</p> : null}
        {children}
      </div>
    </dialog>
  );
}

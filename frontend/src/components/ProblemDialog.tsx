import { useEffect, useRef } from "react";

export type Problem = { message: string; fieldId?: string };

/** A pop-up that says what needs fixing. Choosing a problem goes to its field. */
export function ProblemDialog({
  title,
  problems,
  onClose,
}: {
  title: string;
  problems: Problem[];
  onClose: (fieldId?: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const mainButton = useRef<HTMLButtonElement>(null);
  const firstField = problems.find((problem) => problem.fieldId)?.fieldId;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    mainButton.current?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="problem-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose(firstField);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose(firstField);
      }}
      className="m-auto w-[calc(100%-2.5rem)] max-w-md border-t-4 border-danger bg-white p-0 text-midnight backdrop:bg-midnight/60"
    >
      <div className="p-6 sm:p-8">
        <h2 id="problem-dialog-title" className="font-display text-2xl leading-tight">
          {title}
        </h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {problems.map((problem) => (
            <li key={problem.message}>
              {problem.fieldId ? (
                <button
                  type="button"
                  onClick={() => onClose(problem.fieldId)}
                  className="min-h-[44px] w-full py-2.5 text-left text-[15px] leading-6 hover:text-blue"
                >
                  {problem.message}
                </button>
              ) : (
                <p className="py-3 text-[15px] leading-6">{problem.message}</p>
              )}
            </li>
          ))}
        </ul>
        <button
          ref={mainButton}
          type="button"
          onClick={() => onClose(firstField)}
          className="btn-primary mt-6 w-full"
        >
          {firstField ? "Fix details" : "OK"}
        </button>
      </div>
    </dialog>
  );
}

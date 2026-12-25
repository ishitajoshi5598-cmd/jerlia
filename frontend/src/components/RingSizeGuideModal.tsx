import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { SIZE_OPTIONS } from "../lib/catalog";
import { circumferenceForSize } from "../lib/ringSize";

export function RingSizeGuideModal({
  open,
  onClose,
  returnFocusRef,
}: {
  open: boolean;
  onClose: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      // basic focus trap
      if (e.key === "Tab") {
        const root = document.getElementById("size-guide-modal");
        if (!root) return;
        const focusables = Array.from(
          root.querySelectorAll<HTMLElement>(
            "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
          ),
        ).filter((el) => !el.hasAttribute("disabled"));
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) {
      returnFocusRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open, returnFocusRef]);

  if (!open) return null;

  const rows = SIZE_OPTIONS.map((size) => ({
    size,
    mm: `${circumferenceForSize(Number(size)).toFixed(1)} mm`,
  }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-midnight/65"
        aria-label="Close ring size guide"
        onClick={onClose}
      />
      <div
        id="size-guide-modal"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto border border-line bg-paper p-6 md:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="size-guide-title" className="font-display text-3xl text-midnight">
              Ring size guide
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center text-midnight hover:text-stone"
            aria-label="Close ring size guide"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p className="mt-4 text-sm leading-7 text-midnight">
          Measure a ring you already own that fits the intended finger, or measure your finger at
          the end of the day when it is warm. If you are between sizes, we generally recommend
          choosing the larger size for comfort.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">US ring sizes and inside circumference</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="py-3 pr-4 font-medium text-midnight">
                  US size
                </th>
                <th scope="col" className="py-3 font-medium text-midnight">
                  Inside circumference
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.size} className="border-b border-line">
                  <td className="py-3 pr-4 text-midnight">{r.size}</td>
                  <td className="py-3 text-stone">{r.mm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link to="/ring-size-guide" className="btn-secondary mt-6 w-full">
          Measure a ring on this screen
        </Link>
      </div>
    </div>
  );
}

import { useEffect, useRef, type ReactNode } from "react";
import { useNavigate } from "react-router";

/** A product page in a box over the list: centred on a laptop, full screen on a phone. */
export function ProductQuickView({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.body.style.overflow;
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) navigate(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [navigate]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-midnight/60 md:p-8" onClick={() => navigate(-1)}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label="Product details"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl outline-none md:max-h-[90vh] md:max-w-6xl md:rounded-xl"
      >
        <button type="button" onClick={() => navigate(-1)} className="shrink-0 border-b border-line px-4 py-3 text-left text-sm font-medium text-midnight">
          ← Back to designs
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
}

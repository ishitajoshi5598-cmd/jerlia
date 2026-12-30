import { useEffect, useRef, useState } from "react";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy copy path.
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export function DropHintDialog({
  open,
  onClose,
  productName,
  url,
  returnFocusRef,
  itemNoun = "ring",
}: {
  open: boolean;
  onClose: () => void;
  productName: string;
  url: string;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
  itemNoun?: string;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(null);
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key === "Tab") {
        const root = document.getElementById("drop-hint-dialog");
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

  async function handleCopy() {
    const ok = await copyText(url);
    setStatus(ok ? "Link copied." : "Couldn't copy the link. Please copy it manually.");
  }

  async function handleShare() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: productName,
          text: `I thought you might love this ${itemNoun}: ${productName}`,
          url,
        });
        setStatus("Shared.");
      } catch (err) {
        if ((err as { name?: string } | null)?.name !== "AbortError") {
          const ok = await copyText(url);
          setStatus(ok ? "Link copied." : "Unable to share. Please copy the link manually.");
        }
      }
      return;
    }
    const ok = await copyText(url);
    setStatus(
      ok
        ? "This device cannot share directly, so the link was copied instead."
        : "Sharing isn't supported on this device.",
    );
  }

  const subject = `A ${itemNoun} from Aaveri: ${productName}`;
  const body = `I thought you might love this ${itemNoun}: ${url}`;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drop-hint-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-midnight/65"
        aria-label="Close drop a hint"
        onClick={onClose}
      />
      <div
        id="drop-hint-dialog"
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto border border-line bg-paper p-6 md:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="drop-hint-title" className="font-display text-3xl text-midnight">
              Drop a hint
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center text-midnight hover:text-stone"
            aria-label="Close drop a hint"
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
        <p className="mt-3 text-sm leading-7 text-midnight">
          Send this {itemNoun} to someone who might be listening.
        </p>
        <p className="mt-4 break-all border border-line bg-white px-3 py-3 text-sm text-midnight">
          {url}
        </p>
        <div className="mt-5 grid gap-3">
          <button type="button" onClick={() => void handleCopy()} className="btn-primary w-full">
            Copy link
          </button>
          <button type="button" onClick={() => void handleShare()} className="btn-secondary w-full">
            Share
          </button>
          <a href={mailtoHref} className="btn-secondary w-full">
            Email
          </a>
        </div>
        <p className="mt-3 min-h-[1.25rem] text-xs text-stone" role="status" aria-live="polite">
          {status}
        </p>
      </div>
    </div>
  );
}

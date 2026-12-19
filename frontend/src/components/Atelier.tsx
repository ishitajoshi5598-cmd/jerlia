import type { ReactNode } from "react";

type ArchFrameProps = {
  children: ReactNode;
  className?: string;
  tone?: "light" | "dark";
};

/** Jharokha-inspired arch frame: fully rounded top, hairline border. */
export function ArchFrame({ children, className = "", tone = "light" }: ArchFrameProps) {
  return (
    <div
      className={`arch-frame ${tone === "dark" ? "arch-frame-dark" : ""} ${className}`.trim()}
    >
      {children}
    </div>
  );
}

/** Parchment arch placeholder used whenever an editable photo slot is empty. */
export function ArchPlaceholder({
  children,
  label,
  className = "",
  tone = "light",
}: {
  children?: ReactNode;
  label?: string;
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <div
      className={`arch-placeholder flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center ${
        tone === "dark" ? "bg-olive-deep text-lime" : "text-brass"
      } ${className}`.trim()}
    >
      {children ?? (
        <span
          aria-hidden="true"
          className={`font-display text-4xl leading-none ${tone === "dark" ? "text-lime" : "text-brass"}`}
        >
          &#9670;
        </span>
      )}
      {label ? (
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">{label}</span>
      ) : null}
    </div>
  );
}

/** Small diamond ornament divider. */
export function Ornament({
  tone = "light",
  className = "",
}: {
  tone?: "light" | "dark" | "lime";
  className?: string;
}) {
  const line = tone === "dark" || tone === "lime" ? "bg-lime/45" : "bg-brass/35";
  const diamond = tone === "dark" || tone === "lime" ? "text-lime" : "text-brass";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center gap-3 ${className}`.trim()}
    >
      <span className={`block h-px w-10 ${line}`} />
      <span className={`text-[9px] leading-none ${diamond}`}>&#9670;</span>
      <span className={`block h-px w-10 ${line}`} />
    </span>
  );
}

/** Split an editable heading at its last comma so the closing phrase can be
 * rendered in the Cormorant italic accent without hard-coding the copy. */
export function splitHeadline(headline: string): { lead: string; accent: string | null } {
  const trimmed = headline.trim();
  const comma = trimmed.lastIndexOf(",");
  if (comma > 0 && comma < trimmed.length - 1) {
    return {
      lead: trimmed.slice(0, comma + 1),
      accent: trimmed.slice(comma + 1).trim(),
    };
  }
  return { lead: trimmed, accent: null };
}

export function HeroHeadline({ text }: { text: string }) {
  const { lead, accent } = splitHeadline(text);
  return (
    <>
      <span>{lead}</span>
      {accent ? (
        <>
          {" "}
          <em className="font-accent font-normal italic text-brass">{accent}</em>
        </>
      ) : null}
    </>
  );
}

/** Small uppercase chapter label, e.g. CHAPTER I. */
export function ChapterLabel({
  children,
  tone = "light",
}: {
  children: ReactNode;
  tone?: "light" | "dark";
}) {
  return (
    <p
      className={`flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.24em] ${
        tone === "dark" ? "text-lime" : "text-brass"
      }`}
    >
      <span className={`block h-px w-8 ${tone === "dark" ? "bg-lime/50" : "bg-brass/40"}`} aria-hidden="true" />
      {children}
    </p>
  );
}

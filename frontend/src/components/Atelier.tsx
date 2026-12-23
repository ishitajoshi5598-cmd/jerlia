import type { ReactNode } from "react";
import { HeroUnderline } from "./graphics/HeroUnderline";
import { JerliaMark } from "./graphics/JerliaMark";

/**
 * Plain rectangular media frame. No arch, no ornament: a quiet mist well
 * with the photograph or illustration sitting edge to edge.
 */
export function MediaFrame({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
  tone?: "light" | "dark";
}) {
  return <div className={`media-frame ${className}`.trim()}>{children}</div>;
}

/** Mist placeholder used whenever an editable photo slot is empty. */
export function MediaPlaceholder({
  children,
  label,
  className = "",
}: {
  children?: ReactNode;
  label?: string;
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-3 bg-mist px-4 text-center text-blue ${className}`.trim()}
    >
      {children ?? <JerliaMark className="h-10 w-10 opacity-70" />}
      {label ? (
        <span className="text-xs font-semibold uppercase tracking-[0.06em]">{label}</span>
      ) : null}
    </div>
  );
}

/**
 * Editable hero headline with one word hand-underlined in champagne.
 * The last word is underlined by default.
 */
export function HeroHeadline({
  text,
  underlineIndex,
}: {
  text: string;
  underlineIndex?: number;
}) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const index = underlineIndex ?? words.length - 1;
  return (
    <>
      {words.map((word, i) => (
        <span key={`${word}-${i}`}>
          {i > 0 ? " " : ""}
          {i === index ? (
            <span className="relative inline-block">
              {word}
              <HeroUnderline className="absolute -bottom-1 left-0 h-2.5 w-full text-champagne" />
            </span>
          ) : (
            word
          )}
        </span>
      ))}
    </>
  );
}

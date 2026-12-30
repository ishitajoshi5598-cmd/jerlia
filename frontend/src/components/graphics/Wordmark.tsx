import wordmark from "../../assets/aaveri-wordmark.png";

/** The AaVeri logo, painted in the surrounding text colour. */
export default function Wordmark({ className = "" }: { className?: string }) {
  const mask = `url(${wordmark}) center / contain no-repeat`;
  return (
    <span
      role="img"
      aria-label="AaVeri"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ aspectRatio: "7686 / 2071", mask, WebkitMask: mask }}
    />
  );
}

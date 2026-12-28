import { toggleSavedRing, useSavedRings } from "../lib/savedRings";
import { HeartIcon } from "./HeartIcon";

/** Keeps a ring in this browser's list of saved rings. */
export function SaveRingButton({
  slug,
  name,
  className = "",
  itemNoun = "ring",
}: {
  slug: string;
  name: string;
  className?: string;
  /** Word for the piece, e.g. "ring", "necklace", "earring". */
  itemNoun?: string;
}) {
  const saved = useSavedRings().includes(slug);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${name}`}
      title={saved ? "Remove from saved" : `Save this ${itemNoun}`}
      onClick={() => toggleSavedRing(slug)}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center text-blue transition-colors hover:text-midnight ${className}`}
    >
      <HeartIcon filled={saved} />
    </button>
  );
}

import { toggleSavedRing, useSavedRings } from "../lib/savedRings";
import { HeartIcon } from "./HeartIcon";

/** Keeps a ring in this browser's list of saved rings. */
export function SaveRingButton({
  slug,
  name,
  className = "",
}: {
  slug: string;
  name: string;
  className?: string;
}) {
  const saved = useSavedRings().includes(slug);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${name}`}
      title={saved ? "Remove from saved rings" : "Save this ring"}
      onClick={() => toggleSavedRing(slug)}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center text-blue transition-colors hover:text-midnight ${className}`}
    >
      <HeartIcon filled={saved} />
    </button>
  );
}

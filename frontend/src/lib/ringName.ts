/** Words that describe a ring rather than name it. */
const DESCRIBING = new Set(
  (
    "round oval pear emerald cushion radiant marquise princess asscher elongated square hexagon " +
    "solitaire halo band bezel signet trilogy two-stone three-stone toi east-west offset balanced " +
    "classic vintage stackable custom-cut old lab-grown natural diamond moissanite sapphire ruby " +
    "yellow white rose platinum silver gold engagement wedding"
  ).split(" "),
);

export type RingName = { title: string; detail: string | null };

/**
 * "Camille Oval Solitaire Engagement Ring" is the ring called Camille; the rest
 * says what it is. A name that does not split cleanly stays whole.
 */
export function splitRingName(name: string): RingName {
  const demo = /^demo\s*[–-]\s*/i;
  const isDemo = demo.test(name);
  const plain = name.replace(demo, "").trim();
  const words = plain.split(/\s+/);
  const at = words.findIndex((word) => DESCRIBING.has(word.toLowerCase()));
  if (at < 1) return { title: plain, detail: isDemo ? "Demo ring" : null };
  const rest = words.slice(at).join(" ").toLowerCase();
  const detail = rest.charAt(0).toUpperCase() + rest.slice(1);
  return { title: words.slice(0, at).join(" "), detail: isDemo ? `${detail} (demo)` : detail };
}

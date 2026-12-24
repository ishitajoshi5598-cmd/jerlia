import { useEffect, useState, type RefObject } from "react";

/** True from the first time the element is well inside the window. */
export function useSeenOnce(ref: RefObject<Element>, share = 0.45): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || seen) return;
    if (typeof IntersectionObserver !== "function") {
      setSeen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { threshold: share }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, seen, share]);
  return seen;
}

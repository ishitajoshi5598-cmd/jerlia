import { useEffect, useState, type RefObject } from "react";

const HEADER = 96;
const GAP = 24;

/**
 * Sticky offset for a panel that may be taller than the window. A tall panel
 * scrolls until its last button is visible and stays there, so the buy buttons
 * are never stuck below the screen.
 */
export function useStickyPanel(ref: RefObject<HTMLElement>, ready: boolean): number {
  const [top, setTop] = useState(HEADER);
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const update = () => setTop(Math.min(HEADER, window.innerHeight - panel.offsetHeight - GAP));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [ref, ready]);
  return top;
}

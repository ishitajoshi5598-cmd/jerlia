import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * Reveals an element once when it scrolls into view. Under reduced motion (or
 * without IntersectionObserver) the element is shown immediately.
 *
 * A stateful node is used instead of a plain ref so elements that mount later
 * (for example after product data loads) are still observed.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(delayMs = 0) {
  const [node, setNode] = useState<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = node;
    if (!el) return;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [node]);

  const style =
    delayMs > 0 ? ({ "--reveal-delay": `${delayMs}ms` } as CSSProperties) : undefined;

  return {
    ref: setNode,
    className: `reveal${visible ? " is-visible" : ""}`,
    style,
  };
}

/**
 * Subtle vertical scroll parallax. Writes a CSS variable consumed by the
 * `.parallax` class; skipped entirely under reduced motion.
 */
export function useParallax<T extends HTMLElement = HTMLDivElement>(maxPx = 14) {
  const [node, setNode] = useState<T | null>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    const el = node;
    if (!el) return;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      el.style.setProperty("--parallax-y", "0px");
      return;
    }

    const update = () => {
      frameRef.current = 0;
      const rect = el.getBoundingClientRect();
      const viewport = window.innerHeight || 1;
      const progress = (rect.top + rect.height / 2 - viewport / 2) / viewport;
      const clamped = Math.max(-1, Math.min(1, progress));
      el.style.setProperty("--parallax-y", `${(clamped * maxPx).toFixed(2)}px`);
    };
    const onScroll = () => {
      if (!frameRef.current) frameRef.current = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [node, maxPx]);

  return setNode;
}

"use client";
import { useEffect, useState, type RefObject } from "react";

/**
 * Tracks whether `ref` is currently intersecting the viewport.
 * Used to start demos when they scroll into view and pause them when they leave,
 * so offscreen animations never burn CPU.
 */
export function useInView<T extends Element>(
  ref: RefObject<T | null>,
  options: { rootMargin?: string; threshold?: number } = {},
): boolean {
  const { rootMargin = "0px", threshold = 0.15 } = options;
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin, threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin, threshold]);

  return inView;
}

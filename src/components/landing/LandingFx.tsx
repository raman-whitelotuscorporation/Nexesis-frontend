"use client";
import { useEffect, useRef } from "react";

/** Scroll progress bar, spotlight-card tracking and preview tilt (pointer events delegated). */
export default function LandingFx() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = document.documentElement;
        bar.current?.style.setProperty("--p", String(h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)));
      });
    };
    const clamp = (v: number) => Math.max(-0.5, Math.min(0.5, v));
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.(
        ".lp-glass,.landing-card"
      ) as HTMLElement | null;
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      }
      const tilt = document.querySelector<HTMLElement>(".tilt");
      if (tilt && !reduce && e.pointerType === "mouse") {
        const r = tilt.getBoundingClientRect();
        tilt.style.setProperty("--ry", `${clamp((e.clientX - r.left) / r.width - 0.5) * 6}deg`);
        tilt.style.setProperty("--rx", `${-clamp((e.clientY - r.top) / r.height - 0.5) * 5}deg`);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);
  return <div ref={bar} className="scroll-progress" aria-hidden />;
}

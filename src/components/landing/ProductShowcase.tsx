"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import BrandLockup from "./BrandLockup";
import { useInView } from "@/hooks/useInView";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

/** Coordinates are % of /app-preview.png (a real screenshot of the product). */
const STOPS = [
  {
    label: "Jump anywhere",
    x: 21,
    y: 3,
    text: "Search every conversation from anywhere with ⌘K, or start a fresh chat with ⌘N.",
  },
  {
    label: "Every chat, kept",
    x: 6,
    y: 47,
    text: "Conversations are grouped by day, searchable, and easy to rename or delete.",
  },
  {
    label: "Plug in with +",
    x: 31,
    y: 94,
    text: "Type + in the composer to pull a connected plugin straight into your question.",
  },
  {
    label: "Tools at a glance",
    x: 90,
    y: 21,
    text: "See which integrations are connected, and open the Integrations page to add more.",
  },
  {
    label: "Your knowledge base",
    x: 94,
    y: 36,
    text: "Every document you've uploaded sits one click away, ready to be asked about.",
  },
  {
    label: "Make it yours",
    x: 88,
    y: 3.2,
    text: "Light or dark, plus five accent colors. The app adapts to how you like to work.",
  },
];

export default function ProductTour() {
  const frameRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const inView = useInView(frameRef, { threshold: 0.4 });
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto || !inView || reduced) return;
    const id = setInterval(() => setI((n) => (n + 1) % STOPS.length), 4200);
    return () => clearInterval(id);
  }, [auto, inView, reduced]);

  const pick = (n: number) => {
    setAuto(false);
    setI(n);
  };
  const stop = STOPS[i];

  return (
    <div className="wl-tourwrap">
      <div className="wl-shot wl-tilt" ref={frameRef}>
        <div className="wl-shot-chrome" aria-hidden>
          <i />
          <i />
          <i />
          <span>your-company.com/app</span>
        </div>
        <div className="wl-shot-view">
          <div
            className="wl-shot-stage"
            style={{ "--fx": `${stop.x}%`, "--fy": `${stop.y}%`, "--fxn": stop.x, "--fyn": stop.y } as CSSProperties}
          >
            <Image
              src="/app-preview.png"
              alt="A business AI chat workspace, with conversations on the left, a chat composer in the middle, and connected tools and company knowledge on the right."
              width={1920}
              height={905}
              sizes="(min-width: 1200px) 1120px, 260vw"
              quality={85}
              loading="eager"
              fetchPriority="low"
              className="wl-shot-img"
            />
            <span className="wl-shot-dim" aria-hidden />
            <span className="wl-shot-brand-overlay" aria-hidden="true"><BrandLockup size={22} /></span>
            <span className="wl-shot-core-overlay" aria-hidden="true"><b>AI</b></span>
            <span className="wl-shot-profile-overlay" aria-hidden="true"><i />Demo User</span>
            <span className="wl-shot-user-overlay" aria-hidden="true"><i />Demo User</span>
            {STOPS.map((s, n) => (
              <button
                key={s.label}
                type="button"
                tabIndex={-1}
                aria-hidden
                className={`wl-dot${n === i ? " is-active" : ""}`}
                style={{ left: `${s.x}%`, top: `${s.y}%` }}
                onClick={() => pick(n)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="wl-tour" role="group" aria-label="Product tour">
        {STOPS.map((s, n) => (
          <button
            key={s.label}
            type="button"
            className={`wl-tour-btn${n === i ? " is-active" : ""}`}
            aria-pressed={n === i}
            onClick={() => pick(n)}
            onMouseEnter={() => pick(n)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="wl-tour-text" aria-live="polite">
        {stop.text}
      </p>
    </div>
  );
}

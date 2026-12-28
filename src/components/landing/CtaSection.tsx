"use client";
import { useRef } from "react";
import { useReveal } from "@/hooks/useReveal";
import BrandLockup from "./BrandLockup";
import { openRegisterInterest } from "./RegisterInterest";
import { Ico, ICON_ARROW } from "./ui";

const TRUST = [
  { icon: "M6 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12-6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 10.5l8-3M8 13.5l8 3", label: "Cross-System Intelligence" },
  { icon: "M10 21h4M12 3a7 7 0 0 1 7 7c0 2.5-1.5 4.5-3 6H8c-1.5-1.5-3-3.5-3-6a7 7 0 0 1 7-7z", label: "Investigative Reasoning" },
  { icon: "M9 12l2 2 4-4", label: "Evidence-Backed Insights" },
];

export default function CtaSection() {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  return (
    <section ref={ref} className="lp-sec" style={{ paddingTop: "clamp(3rem,6vw,5rem)" }}>
      <div className="lp-wrap">
        <div className="lp-cta-panel reveal-hidden reveal-d1">
          <div className="lp-cta-mark" aria-hidden="true"><BrandLockup size={420} showName={false} /></div>
          <p className="lp-kicker" style={{ position: "relative", justifyContent: "center", marginBottom: 18 }}>Early access</p>
          <h2>
            <span className="block">Unlock the</span>
            <span className="block landing-gradient-text lp-h2-line2">intelligence within.</span>
          </h2>
          <p className="lp-lead">Transform the collective knowledge of your enterprise into a strategic advantage.</p>
          <div className="lp-cta-actions">
            <button type="button" onClick={openRegisterInterest} className="landing-btn-primary w-full sm:w-auto" style={{ padding: "15px 38px", fontSize: 15 }}>
              Register your interest
              <Ico d={ICON_ARROW} sw={2.5} className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

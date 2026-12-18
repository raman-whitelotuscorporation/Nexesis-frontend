"use client";
import { useRef } from "react";
import { useReveal } from "@/hooks/useReveal";
import { TOOLS, ToolLogo } from "./shared";

export default function IntegrationsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  useReveal(sectionRef, { threshold: 0.08 });

  return (
    <section ref={sectionRef} id="integrations" className="wl-section wl-section-tint">
      <div className="wl-wrap">
        <header className="wl-head reveal-hidden reveal-d1">
          <p className="wl-eyebrow">Integrations</p>
          <h2 className="wl-display wl-h2">
            <span className="block">Works where</span>
            <span className="block landing-gradient-text lp-h2-line2">you already work.</span>
          </h2>
          <p className="wl-sub">
            Authorize access once through a standard OAuth flow. The agent then queries your connected
            tools based on what your request requires, with no manual switching between applications.
          </p>
        </header>

        <ul className="wl-tools">
          {TOOLS.map((t, i) => (
            <li key={t.id} className={`wl-card wl-tool reveal-hidden reveal-d${Math.min(i + 2, 6)}`}>
              <ToolLogo id={t.id} size={40} />
              <h3>{t.name}</h3>
              <p>{t.desc}</p>
              <span className="wl-tool-ask">
                <span aria-hidden>“</span>
                {t.prompt}
                <span aria-hidden>”</span>
              </span>
            </li>
          ))}
        </ul>

        <p className="wl-fine reveal-hidden reveal-d6">
          Integrations are authorized by each user through the Integrations page. Access is limited to
          what you have authorized.
        </p>
      </div>
    </section>
  );
}

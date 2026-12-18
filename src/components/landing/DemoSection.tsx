"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useReveal } from "@/hooks/useReveal";
import AskDemo from "./AskDemo";
import ProductTour from "./ProductShowcase";
import { Ico } from "./ui";
import { BRAND } from "@/lib/brand";

type Tab = "demo" | "app";
const TABS: { id: Tab; label: string; icon: string; lead: string }[] = [
  {
    id: "demo",
    label: "Live demo",
    icon: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z",
    lead: `Experience how ${BRAND.name} connects fragmented knowledge, uncovers hidden relationships and turns complex business questions into verifiable intelligence.`,
  },
  {
    id: "app",
    label: "Inside the app",
    icon: "M3 5h18v14H3zM3 9h18M7 7h.01",
    lead: "Take a guided look at the workspace and explore the details that help teams move faster.",
  },
];

/** "See it in action": the interactive demo and the real-app tour in one section. */
export default function DemoSection() {
  const ref = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<Tab>("demo");
  useReveal(ref);

  // The command palette's "ask a question" action always lands on the live demo.
  useEffect(() => {
    const onAsk = () => setTab("demo");
    window.addEventListener("wl:ask", onAsk);
    return () => window.removeEventListener("wl:ask", onAsk);
  }, []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next: Tab = tab === "demo" ? "app" : "demo";
    setTab(next);
    document.getElementById(`demo-tab-${next}`)?.focus();
  };
  const active = TABS.find((t) => t.id === tab)!;

  return (
    <section ref={ref} id="demo" className="lp-sec lp-sec-tint">
      <div className="lp-glow" style={{ width: 640, height: 360, top: "4%", left: "50%", marginLeft: -320, background: "rgba(99,80,255,.22)" }} aria-hidden />
      <div className="lp-wrap">
        <div className="lp-head-center reveal-hidden reveal-d1">
          <p className="lp-kicker">See it in action</p>
          <h2 className="lp-h2">
            <span className="block">Beyond answers.</span>
            <span className="block landing-gradient-text lp-h2-line2">Discover the bigger picture.</span>
          </h2>
          <p className="lp-lead lp-demo-lead" key={tab} aria-live="polite">
            {active.lead}
          </p>
        </div>

        <div className="lp-switch-wrap reveal-hidden reveal-d2">
          <div className="lp-switch" role="tablist" aria-label="See it in action" data-tab={tab} onKeyDown={onKey}>
            <span className="lp-switch-thumb" aria-hidden />
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`demo-tab-${t.id}`}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                aria-controls={`demo-panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                className="lp-switch-btn"
                onClick={() => setTab(t.id)}
              >
                <Ico d={t.icon} sw={1.9} />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="lp-demo-body reveal-hidden reveal-d3">
          <div id="demo-panel-demo" role="tabpanel" aria-labelledby="demo-tab-demo" hidden={tab !== "demo"} className="lp-demo-panel">
            <AskDemo />
          </div>
          <div id="demo-panel-app" role="tabpanel" aria-labelledby="demo-tab-app" hidden={tab !== "app"} className="lp-demo-panel">
            <ProductTour />
          </div>
        </div>
      </div>
    </section>
  );
}

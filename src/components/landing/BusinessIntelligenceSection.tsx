"use client";
import { useRef } from "react";
import { useReveal } from "@/hooks/useReveal";
import BrandLockup from "./BrandLockup";
import { BRAND } from "@/lib/brand";
import { Ico, SectionHead } from "./ui";

const INPUTS = [
  { icon: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6", label: "Uploaded Documents", color: "#818cf8" },
  { icon: "M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5zM16 8l-2 2", label: "Business Integrations", color: "#34d399" },
  { icon: "M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5", label: "Company Knowledge", color: "#60a5fa" },
];
const PROCESSING = [
  { icon: "M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0z", label: "Context Retrieval", color: "#a78bfa" },
  { icon: "M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 0 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 0-2-2V9m0 0h18", label: "Tool Selection", color: "#f472b6" },
  { icon: "M9 19v-6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2zm0 0V9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10m-6 0a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2m0 0V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v14a2 2 0 0 0-2 2h-2a2 2 0 0 0-2-2z", label: "Information Analysis", color: "#fb923c" },
];
const OUTPUTS = [
  { icon: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", label: "Contextual Answers", color: "#4ade80" },
  { icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z", label: "Summaries", color: "#60a5fa" },
  { icon: "M13.828 10.172a4 4 0 0 0-5.656 0l-4 4a4 4 0 1 0 5.656 5.656l1.102-1.101m-.758-4.899a4 4 0 0 0 5.656 0l4-4a4 4 0 0 0-5.656-5.656l-1.1 1.1", label: "Source References", color: "#a78bfa" },
];

type Node = { icon: string; label: string; color: string };

function FlowNode({ n }: { n: Node }) {
  return (
    <div className="lp-glass lp-chip-node" style={{ flex: 1 }}>
      <span className="lp-ico" style={{ color: n.color, background: `${n.color}1a`, borderColor: `${n.color}40` }}>
        <Ico d={n.icon} sw={1.7} />
      </span>
      {n.label}
    </div>
  );
}

/** Dashed connectors; `rev` mirrors them for the output side. */
function Links({ rev = false }: { rev?: boolean }) {
  const d = rev
    ? ["M0 150 C55 150 45 50 100 50", "M0 150 L100 150", "M0 150 C55 150 45 250 100 250"]
    : ["M0 50 C55 50 45 150 100 150", "M0 150 L100 150", "M0 250 C55 250 45 150 100 150"];
  return (
    <div className="lp-links" aria-hidden>
      <svg viewBox="0 0 100 300" preserveAspectRatio="none">
        {d.map((p) => (
          <path key={p} d={p} />
        ))}
      </svg>
    </div>
  );
}

export default function BusinessIntelligenceSection() {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref, { threshold: 0.06 });
  return (
    <section ref={ref} id="how-it-thinks" className="lp-sec lp-sec-tint">
      <div className="lp-glow" style={{ width: 620, height: 380, top: "10%", left: "50%", marginLeft: -310, background: "rgba(99,80,255,.25)" }} aria-hidden />
      <svg width="0" height="0" aria-hidden style={{ position: "absolute" }}>
        <defs>
          <linearGradient id="lpLink" x1="0" x2="1">
            <stop offset="0" stopColor="#6366f1" stopOpacity=".15" />
            <stop offset=".5" stopColor="#a99dff" />
            <stop offset="1" stopColor="#6366f1" stopOpacity=".15" />
          </linearGradient>
        </defs>
      </svg>
      <div className="lp-wrap">
        <SectionHead
          center
          kicker="How it thinks"
          lead="The assistant draws from your documents and authorized tools, selects what's relevant, and delivers grounded answers — not guesses."
        >
          <span className="block">Your business knowledge.</span>
          <span className="block landing-gradient-text lp-h2-line2">One intelligent assistant.</span>
        </SectionHead>

        <div className="lp-flow reveal-hidden reveal-d2">
          <div className="lp-flow-col" role="group" aria-label="Input">
            <span className="lp-flow-label">Input</span>
            {INPUTS.map((n) => (
              <FlowNode key={n.label} n={n} />
            ))}
          </div>
          <Links />
          <div className="lp-vlink" aria-hidden />
          <div className="lp-glass lp-core">
            <div className="lp-core-mark">
              <BrandLockup size={52} showName={false} />
              <div>
                <strong>{BRAND.name}</strong>
                <span>Plans, retrieves and answers</span>
              </div>
            </div>
            <span className="lp-flow-label" style={{ marginBottom: 0 }}>Processing</span>
            <ol className="lp-steps">
              {PROCESSING.map((n, i) => (
                <li key={n.label}>
                  <b>{i + 1}</b>
                  {n.label}
                </li>
              ))}
            </ol>
          </div>
          <div className="lp-vlink" aria-hidden />
          <Links rev />
          <div className="lp-flow-col" role="group" aria-label="Output">
            <span className="lp-flow-label">Output</span>
            {OUTPUTS.map((n) => (
              <FlowNode key={n.label} n={n} />
            ))}
          </div>
        </div>

        <p className="lp-note mt-10 text-center reveal-hidden reveal-d4">The agent only accesses tools and documents you have explicitly authorized.</p>
      </div>
    </section>
  );
}

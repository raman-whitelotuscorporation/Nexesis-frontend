"use client";
import { useRef } from "react";
import { useReveal } from "@/hooks/useReveal";
import { Ico, ICON_CHECK, SectionHead } from "./ui";
import { BRAND } from "@/lib/brand";

const STEPS = [
  {
    n: "01",
    title: "Bring Your Knowledge",
    body: `Upload supported business documents — PDFs, reports, policies, spreadsheets, and more. ${BRAND.name} indexes them so they are immediately queryable.`,
    icon: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
    color: "#818cf8",
    detail: "PDF, DOCX, XLSX, PPTX, CSV, and more",
  },
  {
    n: "02",
    title: "Connect Your Tools",
    body: "Authorize the integrations your team uses — Gmail, Google Drive, Google Calendar, Jira, Slack, and Microsoft Teams — through a standard OAuth flow.",
    icon: "M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5zM16 8l-2 2",
    color: "#34d399",
    detail: "Standard OAuth · Read by default",
  },
  {
    n: "03",
    title: "Ask and Get Answers",
    body: "Ask questions in natural language. The agent uses relevant available sources and clearly identifies when information is missing or outside its scope.",
    icon: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
    color: "#a78bfa",
    detail: "Source references included",
  },
];

export default function HowItWorksSection() {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  return (
    <section id="how-it-works" ref={ref} className="lp-sec lp-sec-tint">
      <div className="lp-wrap">
        <SectionHead center kicker="How it works" lead="Give your team a single place to find answers across documents and connected tools.">
          <span className="block">Three steps to</span>
          <span className="block landing-gradient-text lp-h2-line2">get started</span>
        </SectionHead>
        <div className="lp-steps-row">
          {STEPS.map((step, i) => (
            <div key={step.n} className={`reveal-hidden reveal-d${i + 2}`}>
              <div className="lp-glass lp-step" style={{ height: "100%" }}>
                <div className="flex items-center justify-between">
                  <span className="lp-step-n" aria-hidden>{step.n}</span>
                  <span className="lp-ico" style={{ color: step.color, background: `${step.color}1a`, borderColor: `${step.color}40` }}>
                    <Ico d={step.icon} sw={1.8} />
                  </span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <span className="lp-tag">
                  <Ico d={ICON_CHECK} sw={2.4} />
                  {step.detail}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

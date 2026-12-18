"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReveal } from "@/hooks/useReveal";
import CapabilityOrbit from "./CapabilityOrbit";
import { CLAIMS } from "./claims";
import { TOOLS, ToolLogo } from "./shared";

const DocIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="w-3.5 h-3.5 shrink-0">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <path d="M14 2v6h6" />
  </svg>
);

interface Feature {
  title: string;
  body: string;
  visual: ReactNode;
}

const FEATURES: Feature[] = [
  {
    title: "Company knowledge",
    body: "Ask questions about uploaded documents, policies, reports, and other supported files. Answers reference the actual content available to you.",
    visual: (
      <>
        <div className="wl-viz-files">
          {["Q3_Budget.xlsx", "Company_Policies.pdf", "Team_Handbook.docx"].map((f) => (
            <span key={f} className="wl-file">
              <DocIcon />
              {f}
            </span>
          ))}
        </div>
        <div className="wl-viz-meter">
          <span />
        </div>
        <p className="wl-viz-cap">Indexed · searchable · ready to ask</p>
      </>
    ),
  },
  {
    title: "Connected work tools",
    body: "Find relevant information across Gmail, Google Drive, Google Calendar, Jira, Slack, and Teams, without manually switching between applications.",
    visual: (
      <div className="wl-viz-tools">
        {TOOLS.map((t) => (
          <span key={t.id} className="wl-tool-chip">
            <ToolLogo id={t.id} size={18} />
            {t.name.replace("Google ", "").replace("Microsoft ", "")}
            <i />
          </span>
        ))}
      </div>
    ),
  },
  {
    title: "An agent that picks the tool",
    body: "Summarize, compare, explain, and analyze. You don't choose where to look; the agent reads your request and selects the relevant tools.",
    visual: (
      <>
        <p className="wl-viz-q">“Why is the launch late?”</p>
        <div className="wl-route">
          <span className="is-on">
            <ToolLogo id="jira" size={14} /> Jira
          </span>
          <span className="is-on">
            <ToolLogo id="slack" size={14} /> Slack
          </span>
          <span>
            <ToolLogo id="gmail" size={14} /> Gmail
          </span>
          <span>
            <ToolLogo id="teams" size={14} /> Teams
          </span>
        </div>
        <p className="wl-viz-cap">Picks the sources that matter. Skips the rest.</p>
      </>
    ),
  },
  {
    title: "Answers with receipts",
    body: "Document references and tool sources are shown when the underlying retrieval and integration implementations provide them, so you can verify what you receive.",
    visual: (
      <>
        <p className="wl-viz-text">
          The launch slipped because of rate-limit errors<sup>1</sup> and an unfinished design review
          <sup>2</sup>.
        </p>
        <div className="wl-sources">
          <span className="wl-source">
            <b>1</b>
            <ToolLogo id="jira" size={13} /> OPS-412
          </span>
          <span className="wl-source">
            <b>2</b>
            <ToolLogo id="slack" size={13} /> #launch
          </span>
        </div>
      </>
    ),
  },
  CLAIMS.writeApproval
    ? {
        title: "You stay in control",
        body: "Read operations are allowed by default. Anything that writes or deletes waits for your confirmation before it runs, and every integration is authorized by you through OAuth.",
        visual: (
          <div className="wl-approve">
            <p>
              <b>Write action</b> · Jira
            </p>
            <p className="wl-approve-what">Move OPS-412 to Done</p>
            <div className="wl-approve-btns">
              <span className="is-ok">Approve</span>
              <span>Deny</span>
            </div>
          </div>
        ),
      }
    : {
        title: "You stay in control",
        body: "Read access by default, and every integration is authorized by you through OAuth. The agent only reaches what you have permitted.",
        visual: (
          <>
            {[
              ["read", "Jira · search and view issues"],
              ["read", "Slack · search channel history"],
              ["oauth", "Scopes you approve, per tool"],
            ].map(([tag, text]) => (
              <div key={text} className="wl-mem">
                <span className="wl-tag">{tag}</span>
                {text}
              </div>
            ))}
          </>
        ),
      },
  {
    title: "Memory you own",
    body: "Optionally remember your preferences, profile, and projects so you don't repeat yourself. See what it saved, edit or delete any item, or switch memory off.",
    visual: (
      <>
        {[
          ["preference", "Prefers short, bulleted summaries"],
          ["project", "Working on the Q4 launch"],
          ["profile", "Product lead, Platform team"],
        ].map(([tag, text]) => (
          <div key={tag} className="wl-mem">
            <span className="wl-tag">{tag}</span>
            {text}
          </div>
        ))}
        <div className="wl-mem-foot">
          <span className="wl-switch" aria-hidden />
          Memory is on
        </div>
      </>
    ),
  },
];

export default function FeaturesSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(-1);
  useReveal(sectionRef);

  // Highlight the matching capability as its step crosses the middle of the screen.
  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    const steps = Array.from(root.querySelectorAll<HTMLElement>("[data-step]"));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
        });
      },
      { rootMargin: "-42% 0px -42% 0px" },
    );
    steps.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  const goTo = (i: number) =>
    sectionRef.current
      ?.querySelector(`[data-step="${i}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <section ref={sectionRef} id="features" className="wl-section">
      <div className="wl-wrap">
        <header className="wl-head reveal-hidden reveal-d1">
          <p className="wl-eyebrow">What it does</p>
          <h2 className="wl-display wl-h2">
            <span className="block">Six capabilities.</span>
            <span className="block landing-gradient-text lp-h2-line2">One assistant.</span>
          </h2>
          <p className="wl-sub">
            Explore the capabilities around a shared intelligence core, from company knowledge to the tools your team uses every day.
          </p>
        </header>

        <div className="wl-capabilities-layout">
          <div className="wl-capabilities-side">
            <div className="wl-capabilities-sticky">
              <CapabilityOrbit active={active} onSelect={goTo} />
              <p className="wl-capabilities-status" aria-hidden>
                {active >= 0 ? (
                  <>
                    <b>{active + 1}</b> / 6 · {FEATURES[active].title}
                  </>
                ) : (
                  "Explore the capability network"
                )}
              </p>
            </div>
          </div>

          <ol className="wl-capabilities-steps">
            {FEATURES.map((f, i) => (
              <li
                key={f.title}
                data-step={i}
                className={`wl-capability-step${i === active ? " is-active" : ""}${i < active ? " is-past" : ""}`}
              >
                <div className="wl-card wl-capability-step-card">
                  <span className="wl-capability-step-number" aria-hidden>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                  <div className="wl-viz" aria-hidden>
                    {f.visual}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

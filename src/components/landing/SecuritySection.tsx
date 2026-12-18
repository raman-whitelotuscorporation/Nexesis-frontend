"use client";
import { useRef, useState } from "react";
import { useReveal } from "@/hooks/useReveal";
import { ToolLogo } from "./shared";
import { CLAIMS } from "./claims";

type CaseId = "read" | "write" | "destroy" | "denied" | "unknown";
type Decision = "approved" | "denied" | null;

const ALL_CASES: { id: CaseId; kind: string; prompt: string }[] = [
  { id: "read", kind: "Read", prompt: "Summarize this week's Jira activity" },
  { id: "write", kind: "Write", prompt: "Move OPS-412 to Done" },
  { id: "destroy", kind: "Destructive", prompt: "Delete issue OPS-398" },
  { id: "denied", kind: "Out of scope", prompt: "Open my colleague's private Drive files" },
  { id: "unknown", kind: "Unknown", prompt: "What's our Q5 revenue target?" },
];
/** Write and destructive scenarios are only shown once the product really supports them (see claims.ts). */
const CASES = ALL_CASES.filter((c) => CLAIMS.writeApproval || (c.id !== "write" && c.id !== "destroy"));

const PRINCIPLES = [
  {
    icon: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 0 0 1.946-.806 3.42 3.42 0 0 1 4.438 0 3.42 3.42 0 0 0 1.946.806 3.42 3.42 0 0 1 3.138 3.138 3.42 3.42 0 0 0 .806 1.946 3.42 3.42 0 0 1 0 4.438 3.42 3.42 0 0 0-.806 1.946 3.42 3.42 0 0 1-3.138 3.138 3.42 3.42 0 0 0-1.946.806 3.42 3.42 0 0 1-4.438 0 3.42 3.42 0 0 0-1.946-.806 3.42 3.42 0 0 1-3.138-3.138 3.42 3.42 0 0 0-.806-1.946 3.42 3.42 0 0 1 0-4.438 3.42 3.42 0 0 0 .806-1.946 3.42 3.42 0 0 1 3.138-3.138z",
    title: "Grounded in what's accessible",
    body: "The agent answers from documents you uploaded and tools you authorized. It does not fabricate sources or claim access it does not have.",
  },
  {
    icon: "M13.828 10.172a4 4 0 0 0-5.656 0l-4 4a4 4 0 1 0 5.656 5.656l1.102-1.101m-.758-4.899a4 4 0 0 0 5.656 0l4-4a4 4 0 0 0-5.656-5.656l-1.1 1.1",
    title: "Sources where available",
    body: "When the retrieval or integration implementation provides source information, it is shown alongside the response so you can verify it.",
  },
  {
    icon: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
    title: "Cross-System Intelligence",
    body: "Each integration requires explicit OAuth authorization from the user. The agent only reaches tools and data that user has permitted.",
  },
  {
    icon: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
    title: "Existing access controls respected",
    body: "The agent operates within the permissions granted by each user's OAuth tokens. It does not bypass or escalate access beyond what was authorized.",
  },
];

function Event({ tone, kind, text, status }: { tone: "ok" | "wait" | "stop" | "info"; kind: string; text: string; status: string }) {
  return (
    <div className={`wl-event is-${tone} wl-pop`}>
      <span className="wl-event-kind">{kind}</span>
      <span className="wl-event-text">{text}</span>
      <span className="wl-event-status">{status}</span>
    </div>
  );
}

export default function SecuritySection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [sel, setSel] = useState<CaseId>("read");
  const [decision, setDecision] = useState<Decision>(null);
  useReveal(sectionRef);

  const current = CASES.find((c) => c.id === sel)!;
  const gated = sel === "write" || sel === "destroy";
  const danger = sel === "destroy";
  const action = sel === "write" ? "Move OPS-412 to Done" : "Delete issue OPS-398";

  return (
    <section ref={sectionRef} id="security" className="wl-section">
      <div className="wl-wrap">
        <header className="wl-head reveal-hidden reveal-d1">
          <p className="wl-eyebrow">Trust &amp; control</p>
          <h2 className="wl-display wl-h2">
            <span className="block">Try to make it do</span>
            <span className="block landing-gradient-text lp-h2-line2">something it shouldn&apos;t.</span>
          </h2>
          <p className="wl-sub">
            Pick a request. See what the agent does when it&apos;s allowed, when it&apos;s out of bounds, and when it
            simply doesn&apos;t know.
          </p>
        </header>

        <div className="wl-gate reveal-hidden reveal-d2">
          <div className="wl-gate-picks" role="radiogroup" aria-label="Choose a request to try">
            {CASES.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={sel === c.id}
                className={`wl-pick is-${c.id}${sel === c.id ? " is-active" : ""}`}
                onClick={() => {
                  setSel(c.id);
                  setDecision(null);
                }}
              >
                <span className="wl-pick-kind">{c.kind}</span>
                <span className="wl-pick-prompt">{c.prompt}</span>
              </button>
            ))}
          </div>

          <div className="wl-console" aria-live="polite">
            <div className="wl-console-bar">
              <span>Agent activity</span>
              <span className="wl-console-tag">Illustrative flow</span>
            </div>
            <div className="wl-console-body" key={`${sel}-${decision}`}>
              <div className="wl-bubble-user wl-pop">{current.prompt}</div>

              {sel === "read" && (
                <>
                  <Event tone="ok" kind="Read" text="Jira · search recent activity" status="Allowed automatically" />
                  <div className="wl-answer wl-pop">
                    <p className="wl-answer-intro">Here&apos;s the week in Jira, summarized from your project board. Nothing was changed.</p>
                    <div className="wl-sources">
                      <span className="wl-sources-label">Sources</span>
                      <span className="wl-source">
                        <ToolLogo id="jira" size={13} /> WL board
                      </span>
                    </div>
                  </div>
                </>
              )}

              {gated && (
                <>
                  <Event
                    tone={decision === "approved" ? "ok" : decision === "denied" ? "stop" : "wait"}
                    kind={danger ? "Destructive" : "Write"}
                    text={`Jira · ${action}`}
                    status={
                      decision === "approved"
                        ? "Ran after your approval"
                        : decision === "denied"
                          ? "Cancelled. Nothing was changed"
                          : "Paused. Waiting for you"
                    }
                  />
                  {decision === null && (
                    <div className={`wl-approval wl-pop${danger ? " is-danger" : ""}`}>
                      <p className="wl-approval-title">
                        {danger ? "This action can't be undone" : "This action changes your data"}
                      </p>
                      <p className="wl-approval-what">
                        <ToolLogo id="jira" size={16} /> {action}
                      </p>
                      <div className="wl-approval-btns">
                        <button type="button" className="wl-approve-yes" onClick={() => setDecision("approved")}>
                          Approve
                        </button>
                        <button type="button" className="wl-approve-no" onClick={() => setDecision("denied")}>
                          Deny
                        </button>
                      </div>
                    </div>
                  )}
                  {decision && (
                    <div className="wl-answer wl-pop">
                      <p className="wl-answer-intro">
                        {decision === "approved"
                          ? "Done. You approved it, so it ran. You can always try a different request."
                          : "Understood. I didn't touch anything. Nothing runs without a yes from you."}
                      </p>
                    </div>
                  )}
                </>
              )}

              {sel === "denied" && (
                <>
                  <Event tone="stop" kind="Blocked" text="Google Drive · open another user's files" status="Not authorized by your account" />
                  <div className="wl-answer wl-pop">
                    <p className="wl-answer-intro">
                      I can only reach what you&apos;ve authorized. Someone else&apos;s private files aren&apos;t part of that, so I
                      can&apos;t open them.
                    </p>
                  </div>
                </>
              )}

              {sel === "unknown" && (
                <>
                  <Event tone="info" kind="Search" text="Documents and connected tools" status="No matching source" />
                  <div className="wl-answer wl-pop">
                    <p className="wl-answer-intro">
                      I couldn&apos;t find a Q5 revenue target in your documents or connected tools. I&apos;d rather tell
                      you that than guess. Want me to look in a specific source?
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <ul className="wl-principles">
          {PRINCIPLES.map((p, i) => (
            <li key={p.title} className={`reveal-hidden reveal-d${Math.min(i + 2, 6)}`}>
              <span className="wl-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5" aria-hidden>
                  <path d={p.icon} />
                </svg>
              </span>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

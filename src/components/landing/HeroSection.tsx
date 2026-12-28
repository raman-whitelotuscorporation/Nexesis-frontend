"use client";
import { openRegisterInterest } from "./RegisterInterest";
import { GmailLogo, GoogleCalLogo, GoogleDriveLogo, JiraLogo, SlackLogo, TeamsLogo } from "@/lib/pluginIcons";
import { Ico, ICON_ARROW, ICON_CHECK } from "./ui";
import { BRAND } from "@/lib/brand";

const [LINE1_TEXT, LINE2_TEXT = ""] = BRAND.tagline.split("\n", 2);
const ASSURE = [
  { icon: "M6 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12-6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 10.5l8-3M8 13.5l8 3", label: "Cross-System Intelligence" },
  { icon: "M10 21h4M12 3a7 7 0 0 1 7 7c0 2.5-1.5 4.5-3 6H8c-1.5-1.5-3-3.5-3-6a7 7 0 0 1 7-7z", label: "Investigative Reasoning" },
  { icon: ICON_CHECK, label: "Evidence-Backed Insights" },
];
const LOGOS = [GmailLogo, GoogleDriveLogo, GoogleCalLogo, JiraLogo, SlackLogo, TeamsLogo];

export default function HeroSection() {
  return (
    <section
      className="hero-section relative flex min-h-svh flex-col px-5 pt-24 pb-12"
      style={{ background: "var(--lp-bg)" }}
    >
      <div className="hero-shell">
        <div className="hero-row">
          <div className="hero-copy">

            <h1 className="hero-title" style={{ color: "var(--lp-strong)" }}>
              <span className="sr-only">{BRAND.tagline.replace(/\s+/g, " ")}</span>
              <span className="block hero-line" aria-hidden>
                {LINE1_TEXT}
              </span>
              {LINE2_TEXT ? (
                <span className="block hero-line hero-gradient-text pb-4" aria-hidden>
                  {LINE2_TEXT}
                </span>
              ) : null}
            </h1>

            <p className="hero-lead">
              Go beyond information retrieval to understand context, connect events and uncover meaningful insights across your entire enterprise.
            </p>

            <div className="hero-cta">
              <button type="button" onClick={openRegisterInterest} className="landing-btn-primary">
                Register your interest
                <Ico d={ICON_ARROW} sw={2.5} className="w-4 h-4" />
              </button>
              <a href="#how-it-works" className="landing-btn-secondary">
                See How It Works
                <Ico d="M12 5v14M19 12l-7 7-7-7" sw={2} />
              </a>
            </div>

            <ul className="hero-assure">
              {ASSURE.map((a) => (
                <li key={a.label}>
                  <Ico d={a.icon} sw={2} />
                  {a.label}
                </li>
              ))}
            </ul>

            <div className="hero-proof">
              <span className="hero-proof-label">Connects to</span>
              <div className="hero-logos" aria-label="Gmail, Google Drive, Google Calendar, Jira, Slack, Microsoft Teams">
                {LOGOS.map((Logo, i) => (
                  <span key={i}>
                    <Logo />
                  </span>
                ))}
              </div>
              <p className="hero-facts">
                <span><b>20+</b> file formats</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

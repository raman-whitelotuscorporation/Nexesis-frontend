"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import LandingFooter from "@/components/landing/LandingFooter";
import { fetchTermsVersion } from "@/lib/api";
import { BRAND } from "@/lib/brand";

function effectiveDate(version: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(version) ? new Date(`${version}T00:00:00Z`) : null;
  return date && !Number.isNaN(date.valueOf())
    ? date.toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })
    : "As shown by the current version";
}

const sections = [
  {
    title: "1. Acceptance of these terms",
    paragraphs: [
      "These Terms & Conditions apply when you access or use Nexesis AI. By creating an account and selecting the acceptance box, you confirm that you have read and agree to the version displayed during registration. If you do not agree, do not create an account or use the service.",
    ],
  },
  {
    title: "2. Eligibility and account registration",
    paragraphs: [
      "You must be able to enter into an agreement under the rules that apply to you. Registration details must be accurate and kept current. You may join a workspace through its invitation process; invitation access remains subject to the role and permissions assigned to your account.",
    ],
  },
  {
    title: "3. Organisations and workspaces",
    paragraphs: [
      "Nexesis AI supports organisation workspaces, colleagues, departments, documents, and connected tools. Workspace owners and administrators can configure access. You are responsible for using workspace resources only within the access granted to you and for having authority to invite people or share content.",
    ],
  },
  {
    title: "4. Account security and responsibilities",
    paragraphs: [
      "Keep your sign-in credentials and invitation links secure. Do not share an account or allow another person to use your credentials. Tell the workspace administrator if you believe an account or permission has been misused. You are responsible for activity performed through your account, subject to applicable law.",
    ],
  },
  {
    title: "5. Acceptable use",
    paragraphs: [
      "Do not use Nexesis AI to break the law, infringe another person’s rights, access data without permission, evade access controls, interfere with the service, distribute malicious code, or misuse connected accounts. Do not attempt to access another organisation’s workspace or documents.",
    ],
  },
  {
    title: "6. AI-generated content",
    paragraphs: [
      "The assistant can search authorised knowledge sources and connected tools and can generate summaries and responses. AI output may be inaccurate, incomplete, or out of date. Review important output and verify source material before relying on it. Nexesis AI output is not a substitute for professional advice or your own judgment.",
    ],
  },
  {
    title: "7. Your content and document processing",
    paragraphs: [
      "You retain the rights you have in content you submit. You must have permission to upload, process, or share that content. You allow the service to host and process submitted content as needed to provide the features you request, including document indexing, search, retrieval, and responses. When a feature uses a configured AI or connected provider, relevant content may be sent to that provider and is also subject to its applicable terms and privacy information.",
      "Do not submit content that you are not authorised to process. Workspace permissions and document visibility settings should be used to limit access, but you remain responsible for choosing appropriate content and sharing settings.",
    ],
  },
  {
    title: "8. Connected third-party services",
    paragraphs: [
      "Nexesis AI can connect to services such as Gmail, Google Calendar, Google Drive, Jira, Slack, and Microsoft Teams when configured. You control whether to connect an account and which permissions to grant. Your use of a connected provider is governed by that provider’s terms. Provider availability, features, and permissions can change independently of Nexesis AI.",
    ],
  },
  {
    title: "9. Intellectual property",
    paragraphs: [
      "The Nexesis AI application, interface, and related materials are protected by applicable intellectual property rights. These terms do not transfer ownership of the service or of content you provide. Use the service and its materials only as permitted by these terms and applicable law.",
    ],
  },
  {
    title: "10. Availability and service changes",
    paragraphs: [
      "Features and integrations may change, become unavailable, or be discontinued. The service depends in part on network, infrastructure, AI, and third-party providers. No uptime or uninterrupted availability commitment is stated here.",
    ],
  },
  {
    title: "11. Suspension and termination",
    paragraphs: [
      "Access may be restricted or an account may be suspended when needed to protect users, workspaces, providers, or the service, or when these terms are violated. Workspace owners and administrators may also change or remove access within their workspace. Applicable rights and obligations that should continue after access ends remain in effect.",
    ],
  },
  {
    title: "12. Disclaimers and liability",
    paragraphs: [
      "To the extent permitted by applicable law, the service is provided without guarantees beyond those expressly required by law. Nothing in these terms excludes a right or liability that cannot lawfully be excluded. Any final limitation of liability must be reviewed and completed for the operator and jurisdiction before production publication.",
    ],
  },
  {
    title: "13. Changes to these terms",
    paragraphs: [
      "The service may publish a revised version with a new version identifier and effective date. New registrations must accept the currently published version. Existing accounts are not recorded as accepting a new version unless they explicitly do so through an applicable acceptance flow.",
    ],
  },
  {
    title: "14. Contact and governing law",
    paragraphs: [
      "The operating legal entity, legal contact details, and governing jurisdiction have not been provided in the application source. These details must be confirmed by the service operator and inserted before these terms are treated as final or published for production use.",
    ],
  },
];

export default function TermsPage() {
  const [version, setVersion] = useState("");
  const [versionError, setVersionError] = useState(false);

  useEffect(() => {
    let active = true;
    fetchTermsVersion().then((current) => {
      if (active) setVersion(current);
    }).catch(() => {
      if (active) setVersionError(true);
    });
    return () => { active = false; };
  }, []);

  return <main className="landing min-h-screen" style={{ background: "var(--lp-bg, #060814)", color: "var(--lp-text, rgba(255,255,255,.94))" }}>
    <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-6 sm:px-8">
      <Link href="/" aria-label={`${BRAND.name} home`} className="text-lg font-semibold tracking-tight">{BRAND.name}</Link>
      <Link href="/login" className="landing-btn-primary" style={{ padding: "10px 16px", fontSize: 13 }}>Back to sign in</Link>
    </header>
    <section className="mx-auto max-w-5xl px-5 pb-16 pt-8 sm:px-8 sm:pt-14">
      <p className="lp-kicker">Legal</p>
      <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">Terms &amp; Conditions</h1>
      <p className="mt-4 max-w-2xl text-base leading-7" style={{ color: "var(--lp-dim, rgba(255,255,255,.66))" }}>
        These terms describe the rules for using Nexesis AI, its organisation workspaces, AI assistant, documents, and connected services.
      </p>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-sm" style={{ color: "var(--lp-faint, rgba(255,255,255,.5))" }}>
        <span>Version: {version || (versionError ? "Unavailable" : "Loading…")}</span>
        <span>Effective date: {version ? effectiveDate(version) : "—"}</span>
      </div>

      <aside className="lp-glass mt-8 rounded-2xl p-5 sm:p-6" style={{ borderColor: "rgba(245, 158, 11, .4)" }}>
        <h2 className="text-sm font-semibold" style={{ color: "#fbbf24" }}>Operator details need confirmation before production publication</h2>
        <p className="mt-2 text-sm leading-6" style={{ color: "var(--lp-dim, rgba(255,255,255,.66))" }}>
          The repository does not identify the operating legal entity, legal contact, or governing jurisdiction. This product-specific draft leaves those details open and should be reviewed and completed by the operator’s legal adviser before production use.
        </p>
      </aside>

      <div className="mt-8 space-y-4">
        {sections.map((section) => <section key={section.title} className="lp-glass rounded-2xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          {section.paragraphs.map((paragraph) => <p key={paragraph} className="mt-3 text-sm leading-7" style={{ color: "var(--lp-dim, rgba(255,255,255,.66))" }}>{paragraph}</p>)}
        </section>)}
      </div>
      <div className="mt-8"><Link href="/login" className="landing-btn-primary">Back to sign in</Link></div>
    </section>
    <LandingFooter />
  </main>;
}

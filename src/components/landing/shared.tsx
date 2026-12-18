import type { ReactElement } from "react";
import {
  GmailLogo,
  GoogleCalLogo,
  GoogleDriveLogo,
  JiraLogo,
  SlackLogo,
  TeamsLogo,
} from "@/lib/pluginIcons";

export type ToolId = "gmail" | "drive" | "calendar" | "jira" | "slack" | "teams";

export interface Tool {
  id: ToolId;
  name: string;
  Logo: () => ReactElement;
  desc: string;
  /** A realistic example question for this tool. */
  prompt: string;
}

/** Order matters: it is the clockwise order around the hero constellation. */
export const TOOLS: Tool[] = [
  {
    id: "jira",
    name: "Jira",
    Logo: JiraLogo,
    desc: "Track issues, sprints, and boards",
    prompt: "Which open issues are blocking the release?",
  },
  {
    id: "slack",
    name: "Slack",
    Logo: SlackLogo,
    desc: "Search messages and read channel history",
    prompt: "What did the team decide in #launch?",
  },
  {
    id: "gmail",
    name: "Gmail",
    Logo: GmailLogo,
    desc: "Search and read emails, threads, and attachments",
    prompt: "Show unread emails from this week",
  },
  {
    id: "drive",
    name: "Google Drive",
    Logo: GoogleDriveLogo,
    desc: "Search and read files, documents, and spreadsheets",
    prompt: "Find the Q3 budget spreadsheet",
  },
  {
    id: "calendar",
    name: "Google Calendar",
    Logo: GoogleCalLogo,
    desc: "Search and view calendar events and schedules",
    prompt: "What's on my calendar tomorrow?",
  },
  {
    id: "teams",
    name: "Microsoft Teams",
    Logo: TeamsLogo,
    desc: "Search messages and read channel conversations",
    prompt: "What was discussed in the design channel?",
  },
];

export const TOOL_BY_ID = Object.fromEntries(
  TOOLS.map((t) => [t.id, t]),
) as Record<ToolId, Tool>;

/** Brand logos ship with a fixed Tailwind size; this wrapper makes them scale. */
export function ToolLogo({ id, size = 28 }: { id: ToolId; size?: number }) {
  const { Logo } = TOOL_BY_ID[id];
  return (
    <span className="wl-logo" style={{ width: size, height: size }} aria-hidden>
      <Logo />
    </span>
  );
}

/* ─────────────────────────── Demo scenarios ───────────────────────────
   Everything below is SAMPLE DATA for the interactive demo. The page labels it
   as illustrative; it must never be presented as a customer result.            */

export interface Scenario {
  id: string;
  chip: string;
  question: string;
  steps: { label: string; tool?: ToolId }[];
  answer: { title: string; intro: string; bullets: string[] };
  sources: { tool: ToolId; label: string }[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: "risks",
    chip: "Project risks",
    question: "Summarize this quarter's project risks and find the related discussions.",
    steps: [
      { label: "Understanding the request…" },
      { label: "Searching Jira for open issues…", tool: "jira" },
      { label: "Reading Slack discussions…", tool: "slack" },
      { label: "Checking the roadmap in Drive…", tool: "drive" },
      { label: "Writing a source-grounded summary…" },
    ],
    answer: {
      title: "Project risk summary",
      intro: "Three active risks, based on Jira issues and Slack threads:",
      bullets: [
        "API rate-limit errors in the integration layer (Jira OPS-412)",
        "A design review that keeps slipping and now blocks the Q4 launch (Jira OPS-398)",
        "Onboarding doc gaps flagged in #team-updates (Slack)",
      ],
    },
    sources: [
      { tool: "jira", label: "OPS-412, OPS-398" },
      { tool: "slack", label: "#team-updates" },
      { tool: "drive", label: "Product_Roadmap.pdf" },
    ],
  },
  {
    id: "calendar",
    chip: "Tomorrow",
    question: "What does tomorrow look like, and is anything unprepared?",
    steps: [
      { label: "Understanding the request…" },
      { label: "Reading Google Calendar…", tool: "calendar" },
      { label: "Checking related email threads…", tool: "gmail" },
      { label: "Writing a source-grounded summary…" },
    ],
    answer: {
      title: "Tomorrow at a glance",
      intro: "Three meetings, and one of them needs prep:",
      bullets: [
        "10:00 · Sprint planning",
        "13:30 · Q4 launch design review (no agenda attached yet)",
        "16:00 · 1:1 with your manager",
      ],
    },
    sources: [
      { tool: "calendar", label: "Tomorrow" },
      { tool: "gmail", label: "Design review thread" },
    ],
  },
  {
    id: "email",
    chip: "Unread email",
    question: "Which unread emails need an answer today?",
    steps: [
      { label: "Understanding the request…" },
      { label: "Searching Gmail for unread messages…", tool: "gmail" },
      { label: "Cross-checking the budget file in Drive…", tool: "drive" },
      { label: "Writing a source-grounded summary…" },
    ],
    answer: {
      title: "Needs a reply today",
      intro: "Two unread emails look time-sensitive:",
      bullets: [
        "Finance: the Q3 budget sign-off is due by end of day",
        "Vendor: contract renewal terms expire on Friday",
      ],
    },
    sources: [
      { tool: "gmail", label: "Unread · this week" },
      { tool: "drive", label: "Q3_Budget.xlsx" },
    ],
  },
  {
    id: "decision",
    chip: "Launch decision",
    question: "Where did we land on the launch date?",
    steps: [
      { label: "Understanding the request…" },
      { label: "Searching Slack…", tool: "slack" },
      { label: "Searching Microsoft Teams…", tool: "teams" },
      { label: "Reviewing the roadmap…", tool: "drive" },
      { label: "Writing a source-grounded summary…" },
    ],
    answer: {
      title: "Launch date",
      intro: "Slack and the roadmap agree. Teams is out of date:",
      bullets: [
        "#launch (Slack): moved to the 14th after the design review",
        "Product_Roadmap.pdf, p. 3: also says the 14th",
        "A Teams thread from last month still says the 7th",
      ],
    },
    sources: [
      { tool: "slack", label: "#launch" },
      { tool: "drive", label: "Product_Roadmap.pdf" },
      { tool: "teams", label: "Launch sync" },
    ],
  },
];

/* ─────────────── Free-text routing for the interactive demo ───────────────
   Keyword routing only: this is an illustration, not a model. Anything it can't
   match gets an honest "I couldn't find that" instead of an invented answer.   */

const BUDGET: Scenario = {
  id: "budget",
  chip: "Q3 budget",
  question: "Where is the Q3 budget and who needs to approve it?",
  steps: [
    { label: "Understanding the request…" },
    { label: "Searching Google Drive…", tool: "drive" },
    { label: "Checking email for approvals…", tool: "gmail" },
    { label: "Writing a source-grounded summary…" },
  ],
  answer: {
    title: "Q3 budget",
    intro: "Found the file and the pending approval:",
    bullets: [
      "Q3_Budget.xlsx is in Drive and was edited this week",
      "Finance is waiting on your sign-off (Gmail), due by end of day",
    ],
  },
  sources: [
    { tool: "drive", label: "Q3_Budget.xlsx" },
    { tool: "gmail", label: "Finance request" },
  ],
};

export function matchScenario(raw: string): Scenario {
  const q = raw.trim().slice(0, 120);
  const t = q.toLowerCase();
  const pick = (id: string) => SCENARIOS.find((s) => s.id === id)!;
  let base: Scenario | undefined;
  if (/budget|finance|q3|spreadsheet/.test(t)) base = BUDGET;
  else if (/calendar|tomorrow|meeting|schedule|agenda/.test(t)) base = pick("calendar");
  else if (/e-?mail|inbox|unread|reply/.test(t)) base = pick("email");
  else if (/date|decid|decision|roadmap|land on/.test(t)) base = pick("decision");
  else if (/risk|block|late|launch|jira|issue|ticket|delay|slip/.test(t)) base = pick("risks");
  if (base) return { ...base, id: `custom-${base.id}`, question: q };

  return {
    id: "custom-unknown",
    chip: "",
    question: q,
    steps: [
      { label: "Understanding the request…" },
      { label: "Searching your documents…", tool: "drive" },
      { label: "Searching Jira…", tool: "jira" },
      { label: "Searching Slack…", tool: "slack" },
      { label: "Searching Gmail…", tool: "gmail" },
    ],
    answer: {
      title: "No match found",
      intro: `I couldn't find anything about “${q}” in your documents or connected tools. I'd rather say so than guess.`,
      bullets: ["Try naming a project, person, or file", "Or connect another tool so I can look there too"],
    },
    sources: [],
  };
}

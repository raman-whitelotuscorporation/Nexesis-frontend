import type { SVGProps } from "react";

type IconName = "people" | "teams" | "roles" | "my_access" | "billing" | "activity" | "platform" | "building" | "plus";

const paths: Record<IconName, React.ReactNode> = {
  people: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1" /></>,
  teams: <><rect x="3" y="4" width="8" height="7" rx="1.5" /><rect x="13" y="13" width="8" height="7" rx="1.5" /><path d="M7 11v6h6M17 13V7h-6" /></>,
  roles: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9h8M8 13h5" /></>,
  my_access: <><circle cx="8" cy="10" r="4" /><path d="m11 13 7 7 3-3-2-2-2 2-2-2" /></>,
  billing: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18M7 15h4" /></>,
  activity: <path d="M2 12h5l3-8 4 16 3-8h5" />,
  platform: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></>,
  building: <><path d="M4 21V5l10-2v18M14 9h6v12M2 21h20M8 8v2m0 3v2m0 3v3m9-9v2m0 3v2" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
};

export function OrganisationIcon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4 shrink-0" {...props}>{paths[name]}</svg>;
}

export function MemberAvatar({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
  return <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold" style={{ background: "var(--accent-glow)", color: "var(--accent)" }}>{initials}</span>;
}

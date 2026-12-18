import type { ReactNode } from "react";

/** Stroke icon from a single SVG path. */
export function Ico({ d, sw = 1.7, className }: { d: string; sw?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={d} />
    </svg>
  );
}

export const ICON_CHECK = "M20 6 9 17l-5-5";
export const ICON_ARROW = "M5 12h14M12 5l7 7-7 7";
export const ICON_EXT = "M7 17 17 7M8 7h9v9";
export const ICON_UP = "M12 19V5M5 12l7-7 7 7";

/** Shared section heading: kicker + headline + lead. */
export function SectionHead({
  kicker,
  children,
  lead,
  center = false,
}: {
  kicker: string;
  children: ReactNode;
  lead?: ReactNode;
  center?: boolean;
}) {
  return (
    <div className={`${center ? "lp-head-center " : ""}reveal-hidden reveal-d1`}>
      <p className="lp-kicker">{kicker}</p>
      <h2 className="lp-h2">{children}</h2>
      {lead ? <p className="lp-lead">{lead}</p> : null}
    </div>
  );
}

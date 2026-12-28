"use client";
import Image from "next/image";
import { BRAND } from "@/lib/brand";
import { TOOLS, ToolLogo, type ToolId } from "./shared";

const C = 200; // viewBox centre
const R = 148; // orbit radius
const r2 = (n: number) => Math.round(n * 100) / 100;

const NODES = TOOLS.map((t, i) => {
  const a = ((-90 + i * 60) * Math.PI) / 180;
  return { id: t.id, name: t.name, x: r2(C + R * Math.cos(a)), y: r2(C + R * Math.sin(a)) };
});

interface Props {
  /** Tools the agent has already used in this run. */
  lit: ToolId[];
  /** Tool being queried right now. */
  current?: ToolId;
  /** The answer is ready: connected sources resolve into a response. */
  done: boolean;
}

/**
 * The active deployment logo sits at the centre, with six integrations orbiting it.
 * Beams of light travel from a tool to the core while the agent queries it.
 */
export default function Constellation({ lit, current, done }: Props) {
  return (
    <div className={`wl-const${done ? " is-done" : ""}`} aria-hidden>
      <span className="wl-ripple wl-ripple-1" />
      <span className="wl-ripple wl-ripple-2" />
      <span className="wl-ripple wl-ripple-3" />

      <svg viewBox="0 0 400 400" className="wl-const-svg">
        <defs>
          <linearGradient
            id="wl-beam-grad"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="400"
            y2="400"
          >
            <stop offset="0" stopColor="#a78bfa" />
            <stop offset="1" stopColor="#b4a9ff" />
          </linearGradient>
        </defs>
        <circle cx={C} cy={C} r={96} className="wl-ring" />
        <circle cx={C} cy={C} r={R} className="wl-ring wl-ring-orbit" />
        <circle cx={C} cy={C} r={192} className="wl-ring wl-ring-faint" />
        {NODES.map((n) => {
          const on = lit.includes(n.id);
          return (
            <line
              key={n.id}
              x1={n.x}
              y1={n.y}
              x2={C}
              y2={C}
              pathLength={1}
              stroke={on ? "url(#wl-beam-grad)" : "rgba(var(--lp-ink),0.12)"}
              className={`wl-beam${on ? " is-on" : ""}`}
            />
          );
        })}
        {current &&
          NODES.filter((n) => n.id === current).map((n) => (
            <line key={`pulse-${n.id}`} x1={n.x} y1={n.y} x2={C} y2={C} pathLength={1} className="wl-pulse" />
          ))}
      </svg>

      {NODES.map((n) => (
        <div
          key={n.id}
          className={`wl-node${lit.includes(n.id) ? " is-on" : ""}${current === n.id ? " is-run" : ""}`}
          style={{ left: `${n.x / 4}%`, top: `${n.y / 4}%` }}
        >
          <ToolLogo id={n.id} size={26} />
          <span className="wl-node-label">{n.name.replace("Google ", "").replace("Microsoft ", "")}</span>
        </div>
      ))}

      <div className="wl-core">
        <Image src={BRAND.logo} alt={`${BRAND.name} logo`} width={104} height={104} className="wl-core-img" />
      </div>
    </div>
  );
}

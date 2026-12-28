"use client";
import { useEffect, useRef, useState } from "react";
import { useInView } from "@/hooks/useInView";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useReveal } from "@/hooks/useReveal";
import { TOOL_BY_ID, ToolLogo, type ToolId } from "./shared";

type Kind = ToolId | "person";
interface GNode {
  id: string;
  kind: Kind;
}

/** Sample entities. This is an illustration of cross-tool links, not customer data. */
const NODES: GNode[] = [
  { id: "OPS-412", kind: "jira" },
  { id: "OPS-398", kind: "jira" },
  { id: "OPS-377", kind: "jira" },
  { id: "#launch", kind: "slack" },
  { id: "#design", kind: "slack" },
  { id: "#team-updates", kind: "slack" },
  { id: "Product_Roadmap.pdf", kind: "drive" },
  { id: "Q3_Budget.xlsx", kind: "drive" },
  { id: "Onboarding.docx", kind: "drive" },
  { id: "Vendor email", kind: "gmail" },
  { id: "Finance email", kind: "gmail" },
  { id: "Design review", kind: "calendar" },
  { id: "Sprint planning", kind: "calendar" },
  { id: "Launch sync", kind: "teams" },
  { id: "Design channel", kind: "teams" },
  { id: "Priya", kind: "person" },
  { id: "Marco", kind: "person" },
  { id: "Aisha", kind: "person" },
];

const LINKS: [string, string][] = [
  ["OPS-412", "#launch"],
  ["OPS-412", "Priya"],
  ["OPS-412", "Product_Roadmap.pdf"],
  ["OPS-412", "Vendor email"],
  ["OPS-398", "Design review"],
  ["OPS-398", "#design"],
  ["OPS-398", "Marco"],
  ["OPS-377", "Onboarding.docx"],
  ["OPS-377", "#team-updates"],
  ["#launch", "Launch sync"],
  ["#launch", "Product_Roadmap.pdf"],
  ["#launch", "Priya"],
  ["#design", "Design channel"],
  ["#design", "Marco"],
  ["Design review", "Aisha"],
  ["Design review", "Design channel"],
  ["Vendor email", "Aisha"],
  ["Finance email", "Q3_Budget.xlsx"],
  ["Finance email", "Aisha"],
  ["Sprint planning", "Aisha"],
  ["Onboarding.docx", "#team-updates"],
  ["Launch sync", "Priya"],
];

const COLOR: Record<Kind, string> = {
  jira: "#4c9aff",
  slack: "#ecb22e",
  gmail: "#f2665a",
  drive: "#3ccf6e",
  calendar: "#60a5fa",
  teams: "#8b93f5",
  person: "#b4a9ff",
};
const FEATURED = ["OPS-412", "#launch", "Product_Roadmap.pdf", "Design review", "Finance email", "Priya"];

const INDEX = new Map(NODES.map((n, i) => [n.id, i]));
const EDGES = LINKS.map(([a, b]) => [INDEX.get(a)!, INDEX.get(b)!] as [number, number]);
const ADJ: number[][] = NODES.map(() => []);
EDGES.forEach(([a, b]) => {
  ADJ[a].push(b);
  ADJ[b].push(a);
});

const kindLabel = (k: Kind) => (k === "person" ? "Person" : TOOL_BY_ID[k].name);

export default function ContextGraph() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef(-1);
  const pinRef = useRef(-1);
  const inViewRef = useRef(false);
  const kickRef = useRef<() => void>(() => {});
  const reduced = usePrefersReducedMotion();
  const inView = useInView(wrapRef, { threshold: 0.1 });
  const [focus, setFocus] = useState(-1);
  useReveal(sectionRef);

  const setFocusBoth = (i: number) => {
    focusRef.current = i;
    setFocus(i);
    kickRef.current();
  };

  useEffect(() => {
    inViewRef.current = inView;
    if (inView) kickRef.current();
  }, [inView]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !wrap || !ctx) return;

    const N = NODES.length;
    const px = new Float32Array(N);
    const py = new Float32Array(N);
    const vx = new Float32Array(N);
    const vy = new Float32Array(N);
    const pulses = Array.from({ length: 14 }, (_, i) => ({ e: i % EDGES.length, t: (i * 0.37) % 1, s: 0.004 + (i % 5) * 0.0013 }));
    const mouse = { x: -999, y: -999 };
    ctx.font = "500 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    const half = NODES.map((n) => ctx.measureText(n.id).width / 2 + 8); // keep labels inside the frame
    let W = 0;
    let H = 0;
    let raf = 0;
    let running = false;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const first = W === 0;
      const sx = first ? 1 : r.width / W;
      const sy = first ? 1 : r.height / H;
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = 0; i < N; i++) {
        if (first) {
          const a = (i / N) * Math.PI * 2;
          const rad = Math.min(W, H) * (0.18 + 0.2 * ((i * 7) % 5) / 5);
          px[i] = W / 2 + Math.cos(a) * rad;
          py[i] = H / 2 + Math.sin(a) * rad;
        } else {
          px[i] *= sx;
          py[i] *= sy;
        }
      }
    };

    const step = () => {
      const rest = Math.min(W, H) * 0.2 + 16;
      const pad = 36;
      for (let i = 0; i < N; i++) {
        for (let j = i + 1; j < N; j++) {
          let dx = px[i] - px[j];
          let dy = py[i] - py[j];
          const d2 = Math.max(dx * dx + dy * dy, 80);
          const d = Math.sqrt(d2);
          const f = 5200 / d2;
          dx /= d;
          dy /= d;
          vx[i] += dx * f;
          vy[i] += dy * f;
          vx[j] -= dx * f;
          vy[j] -= dy * f;
        }
      }
      for (const [a, b] of EDGES) {
        const dx = px[b] - px[a];
        const dy = py[b] - py[a];
        const d = Math.max(Math.hypot(dx, dy), 1);
        const f = (d - rest) * 0.012;
        vx[a] += (dx / d) * f;
        vy[a] += (dy / d) * f;
        vx[b] -= (dx / d) * f;
        vy[b] -= (dy / d) * f;
      }
      for (let i = 0; i < N; i++) {
        vx[i] += (W / 2 - px[i]) * 0.0035;
        vy[i] += (H / 2 - py[i]) * 0.0035;
        const mx = px[i] - mouse.x;
        const my = py[i] - mouse.y;
        const md = Math.hypot(mx, my);
        if (md < 120 && md > 0.1) {
          const f = (1 - md / 120) * 1.1;
          vx[i] += (mx / md) * f;
          vy[i] += (my / md) * f;
        }
        vx[i] *= 0.84;
        vy[i] *= 0.84;
        const hx = Math.max(pad, half[i]);
        px[i] = Math.min(W - hx, Math.max(hx, px[i] + vx[i]));
        py[i] = Math.min(H - pad, Math.max(pad, py[i] + vy[i]));
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const css = getComputedStyle(document.documentElement);
      const ink = css.getPropertyValue("--lp-ink").trim();
      const strong = css.getPropertyValue("--lp-strong").trim();
      const f = focusRef.current;
      const near = f >= 0 ? new Set([f, ...ADJ[f]]) : null;

      EDGES.forEach(([a, b]) => {
        const hot = f >= 0 && (a === f || b === f);
        ctx.beginPath();
        ctx.moveTo(px[a], py[a]);
        ctx.lineTo(px[b], py[b]);
        ctx.lineWidth = hot ? 1.8 : 1;
        ctx.strokeStyle = hot ? "rgba(249,168,212,.85)" : f >= 0 ? `rgba(${ink},.06)` : `rgba(${ink},.16)`;
        ctx.stroke();
      });

      pulses.forEach((p) => {
        const [a, b] = EDGES[p.e];
        if (f >= 0 && a !== f && b !== f) return;
        const x = px[a] + (px[b] - px[a]) * p.t;
        const y = py[a] + (py[b] - py[a]) * p.t;
        ctx.beginPath();
        ctx.arc(x, y, f >= 0 ? 7 : 5.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(249,168,212,.28)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, f >= 0 ? 3 : 2.2, 0, Math.PI * 2);
        ctx.fillStyle = strong;
        ctx.fill();
      });

      NODES.forEach((n, i) => {
        const dim = near && !near.has(i);
        const r = n.kind === "person" ? 5.5 : 7;
        const c = COLOR[n.kind];
        ctx.globalAlpha = dim ? 0.2 : 1;
        if (i === f || (near && near.has(i))) {
          ctx.beginPath();
          ctx.arc(px[i], py[i], r + 7, 0, Math.PI * 2);
          ctx.fillStyle = `${c}33`;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(px[i], py[i], r, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
        if (i === f) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = strong;
          ctx.stroke();
        }
        ctx.font = `${i === f ? 700 : 500} 11px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = "center";
        ctx.fillStyle = dim ? `rgba(${ink},.5)` : i === f ? strong : `rgba(${ink},.78)`;
        ctx.fillText(n.id, px[i], py[i] + r + 15);
        ctx.globalAlpha = 1;
      });
    };

    const frame = () => {
      if (!reduced) {
        step();
        pulses.forEach((p) => {
          p.t += p.s;
          if (p.t > 1) {
            p.t = 0;
            p.e = (p.e + 7) % EDGES.length;
          }
        });
      }
      draw();
      if (!reduced && inViewRef.current && !document.hidden) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const kick = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(frame);
    };
    kickRef.current = kick;

    resize();
    if (reduced) for (let i = 0; i < 420; i++) step(); // settle once, then draw on demand

    const nearest = (x: number, y: number) => {
      let best = -1;
      let bd = 26;
      for (let i = 0; i < N; i++) {
        const d = Math.hypot(px[i] - x, py[i] - y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    };
    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e: PointerEvent) => {
      const { x, y } = local(e);
      mouse.x = x;
      mouse.y = y;
      const hit = nearest(x, y);
      canvas.style.cursor = hit >= 0 ? "pointer" : "default";
      const want = hit >= 0 ? hit : pinRef.current;
      if (want !== focusRef.current) {
        focusRef.current = want;
        setFocus(want);
      }
      kick();
    };
    const onLeave = () => {
      mouse.x = mouse.y = -999;
      focusRef.current = pinRef.current;
      setFocus(pinRef.current);
      kick();
    };
    const onClick = (e: PointerEvent) => {
      const { x, y } = local(e);
      const hit = nearest(x, y);
      pinRef.current = hit >= 0 && hit !== pinRef.current ? hit : -1;
      focusRef.current = hit >= 0 ? hit : -1;
      setFocus(focusRef.current);
      kick();
    };

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointerdown", onClick);
    const ro = new ResizeObserver(() => {
      resize();
      kick();
    });
    ro.observe(wrap);
    document.addEventListener("visibilitychange", kick);
    kick();

    return () => {
      cancelAnimationFrame(raf);
      running = false;
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerdown", onClick);
      document.removeEventListener("visibilitychange", kick);
    };
  }, [reduced]);

  const node = focus >= 0 ? NODES[focus] : null;

  return (
    <section ref={sectionRef} id="graph" className="wl-section">
      <div className="wl-wrap">
        <header className="wl-head reveal-hidden reveal-d1">
          <p className="wl-eyebrow">Context graph</p>
          <h2 className="wl-display wl-h2">
            <span className="block">Different systems.</span>
            <span className="block landing-gradient-text lp-h2-line2">One intelligence layer.</span>
          </h2>
          <p className="wl-sub">
            Nexesis works across your existing digital ecosystem, intelligently accessing relevant information from authorized applications and connecting context without disrupting the way you work.
          </p>
        </header>

        <div className="wl-graph reveal-hidden reveal-d2">
          <div className="wl-graph-canvas" ref={wrapRef}>
            <canvas ref={canvasRef} aria-hidden />
            <span className="wl-graph-tag">Illustration · sample data</span>
          </div>

          <div className="wl-graph-panel" aria-live="polite">
            <p className="wl-graph-kicker">{node ? kindLabel(node.kind) : "Pick a node"}</p>
            <h3 className="wl-graph-title">{node ? node.id : "One entity, many sources"}</h3>
            {node ? (
              <ul className="wl-graph-links">
                {ADJ[focus].map((j) => (
                  <li key={NODES[j].id}>
                    {NODES[j].kind === "person" ? (
                      <span className="wl-graph-avatar" aria-hidden>
                        {NODES[j].id[0]}
                      </span>
                    ) : (
                      <ToolLogo id={NODES[j].kind as ToolId} size={16} />
                    )}
                    <span>{NODES[j].id}</span>
                    <em>{kindLabel(NODES[j].kind)}</em>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="wl-graph-blurb">
                Ask about one thing and the agent can follow its links into the others, so the answer
                arrives with the surrounding context attached.
              </p>
            )}
            <div className="wl-graph-picks" role="group" aria-label="Explore an example">
              {FEATURED.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`wl-graph-pick${node?.id === id ? " is-active" : ""}`}
                  onClick={() => {
                    const i = INDEX.get(id)!;
                    pinRef.current = i === pinRef.current ? -1 : i;
                    setFocusBoth(pinRef.current);
                  }}
                >
                  {id}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

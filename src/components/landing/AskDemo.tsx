"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useInView } from "@/hooks/useInView";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import Constellation from "./Constellation";
import { SCENARIOS, TOOL_BY_ID, ToolLogo, matchScenario, type Scenario, type ToolId } from "./shared";

type Run = { id: number; sc: number; auto: boolean; idle: boolean; custom: Scenario | null };
type Prog = { id: number; typed: number; step: number; lines: number };

const IDLE = { typed: 0, step: -1, lines: 0 };
const TYPE_MS = 22; // per character
const STEP_MS = 650; // per agent step
const LINE_MS = 230; // per answer line
const HOLD_MS = 5600; // how long a finished answer stays before the next scenario

/**
 * A miniature of the product. It auto-plays sample questions until the visitor
 * takes over: pick a chip, or click into the composer and ask anything.
 * All timers live in one effect; every setState happens inside a timer callback.
 */
export default function AskDemo() {
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { threshold: 0.25 });

  const [run, setRun] = useState<Run>({ id: 0, sc: 0, auto: true, idle: false, custom: null });
  const [prog, setProg] = useState<Prog>({ id: -1, ...IDLE });
  const [text, setText] = useState("");

  const sc = run.custom ?? SCENARIOS[run.sc];
  const hasSources = sc.sources.length > 0;
  const totalLines = 2 + sc.answer.bullets.length + (hasSources ? 1 : 0);
  const FINAL = { typed: sc.question.length, step: sc.steps.length, lines: totalLines };
  const p = run.idle ? IDLE : reduced ? FINAL : prog.id === run.id ? prog : IDLE;

  useEffect(() => {
    if (reduced || !inView || run.idle) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(setTimeout(fn, ms));
    };
    const patch = (next: Partial<Prog>) =>
      setProg((prev) => ({ ...(prev.id === run.id ? prev : { id: run.id, ...IDLE }), ...next }));

    const q = sc.question;
    const custom = run.custom !== null; // the visitor already typed it themselves
    const tTyped = custom ? 150 : 450 + q.length * TYPE_MS;
    const tSteps = tTyped + 380 + sc.steps.length * STEP_MS;
    const tLines = tSteps + 260 + totalLines * LINE_MS;

    at(0, () => setProg({ id: run.id, ...IDLE }));
    if (custom) {
      at(100, () => patch({ typed: q.length }));
    } else {
      for (let n = 2; n < q.length + 2; n += 2) {
        const upTo = Math.min(n, q.length);
        at(450 + upTo * TYPE_MS, () => patch({ typed: upTo }));
      }
    }
    sc.steps.forEach((_, i) => at(tTyped + 380 + i * STEP_MS, () => patch({ typed: q.length, step: i })));
    at(tSteps, () => patch({ step: sc.steps.length }));
    for (let i = 0; i < totalLines; i++) at(tSteps + 260 + i * LINE_MS, () => patch({ lines: i + 1 }));
    at(tLines + HOLD_MS, () =>
      setRun((r) =>
        r.id === run.id && r.auto
          ? { id: r.id + 1, sc: (r.sc + 1) % SCENARIOS.length, auto: true, idle: false, custom: null }
          : r,
      ),
    );

    return () => timers.forEach(clearTimeout);
  }, [run.id, run.idle, run.custom, sc, totalLines, reduced, inView]);

  // The command palette (and anything else) can ask the demo a question.
  useEffect(() => {
    const onAsk = (e: Event) => {
      const q = (e as CustomEvent<string>).detail;
      if (typeof q !== "string" || !q.trim()) return;
      setRun((r) => ({ id: r.id + 1, sc: r.sc, auto: false, idle: false, custom: matchScenario(q) }));
    };
    window.addEventListener("wl:ask", onAsk);
    return () => window.removeEventListener("wl:ask", onAsk);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    if (!q) return;
    setRun((r) => ({ id: r.id + 1, sc: r.sc, auto: false, idle: false, custom: matchScenario(q) }));
    setText("");
  };

  const used: ToolId[] = [];
  sc.steps.slice(0, Math.max(0, p.step + 1)).forEach((s) => {
    if (s.tool && !used.includes(s.tool)) used.push(s.tool);
  });
  const running = p.step >= 0 && p.step < sc.steps.length ? sc.steps[p.step] : undefined;
  const done = p.step >= sc.steps.length;
  const typing = p.step < 0;
  const ghost = !run.idle && !run.custom && typing && p.typed > 0 && !text ? sc.question.slice(0, p.typed) : "";

  return (
    <div className="wl-stage" ref={rootRef} id="demo">
      <div className="wl-stage-top">
        <div className="wl-chips" role="group" aria-label="Try a sample question">
          {SCENARIOS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`wl-chip${i === run.sc && !run.custom && !run.idle ? " is-active" : ""}`}
              aria-pressed={i === run.sc && !run.custom && !run.idle}
              onClick={() => setRun((r) => ({ id: r.id + 1, sc: i, auto: false, idle: false, custom: null }))}
            >
              {s.chip}
            </button>
          ))}
        </div>
        <span className="wl-stage-tag">
          <span className="wl-live" aria-hidden /> Live demo · sample data
        </span>
      </div>

      <div className="wl-stage-grid">
        <div className="wl-chat">
          <div className="wl-chat-scroll" aria-live={run.auto ? "off" : "polite"}>
            {run.idle && p.step < 0 && (
              <p className="wl-idle wl-pop">
                Your turn. Ask anything, like <em>“What&apos;s blocking the launch?”</em> or <em>“Where&apos;s the Q3 budget?”</em>.
                If it can&apos;t find an answer, it will tell you so instead of guessing.
              </p>
            )}

            {p.step >= 0 && <div className="wl-bubble-user wl-pop">{sc.question}</div>}

            {p.step >= 0 && (
              <ol className="wl-steps">
                {sc.steps.slice(0, Math.min(p.step + 1, sc.steps.length)).map((s, i) => {
                  const finished = i < p.step;
                  return (
                    <li key={s.label} className={`wl-step wl-pop${finished ? " is-done" : ""}`}>
                      {finished ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} className="wl-step-ico">
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      ) : (
                        <span className="wl-spinner" aria-hidden />
                      )}
                      <span>{s.label}</span>
                      {s.tool && <ToolLogo id={s.tool} size={14} />}
                    </li>
                  );
                })}
              </ol>
            )}

            {p.lines > 0 && (
              <div className="wl-answer wl-pop">
                <p className="wl-answer-title">{sc.answer.title}</p>
                {p.lines >= 2 && <p className="wl-answer-intro wl-pop">{sc.answer.intro}</p>}
                {sc.answer.bullets.slice(0, Math.max(0, p.lines - 2)).map((b) => (
                  <p key={b} className="wl-answer-bullet wl-pop">
                    <span className="wl-bullet-dot" aria-hidden />
                    {b}
                  </p>
                ))}
                {hasSources && p.lines >= totalLines && (
                  <div className="wl-sources wl-pop">
                    <span className="wl-sources-label">Sources</span>
                    {sc.sources.map((s) => (
                      <span key={s.tool + s.label} className="wl-source">
                        <ToolLogo id={s.tool} size={13} />
                        {s.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <form className="wl-composer" onSubmit={submit}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="wl-composer-plus" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
            <div className="wl-composer-field">
              <input
                className="wl-composer-input"
                value={text}
                maxLength={120}
                autoComplete="off"
                aria-label="Ask the demo a question"
                placeholder={ghost ? "" : "Ask your own question…"}
                onChange={(e) => setText(e.target.value)}
                onFocus={() =>
                  setRun((r) =>
                    r.auto && !r.idle ? { id: r.id + 1, sc: r.sc, auto: false, idle: true, custom: null } : r,
                  )
                }
              />
              {ghost && (
                <span className="wl-composer-ghost" aria-hidden>
                  {ghost}
                  <span className="wl-caret" />
                </span>
              )}
            </div>
            <button
              type="submit"
              aria-label="Send question"
              className={`wl-send${text.trim() || (ghost && ghost.length >= sc.question.length) ? " is-ready" : ""}`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </form>
        </div>

        <div className="wl-orbit">
          <Constellation lit={used} current={running?.tool} done={done} />
          <p className="wl-orbit-caption" aria-hidden>
            {running?.tool
              ? `Querying ${TOOL_BY_ID[running.tool].name}…`
              : done
                ? hasSources
                  ? "Answer ready · every source attached"
                  : "Nothing found · no guessing"
                : "Your tools, one conversation"}
          </p>
        </div>
      </div>
    </div>
  );
}

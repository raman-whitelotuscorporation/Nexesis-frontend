"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { openRegisterInterest } from "./RegisterInterest";

interface Item {
  id: string;
  label: string;
  hint: string;
  kind: "Ask" | "Jump" | "Go";
  run: () => void;
}

const SECTIONS: [string, string, string][] = [
  ["demo", "See it in action", "Live demo and a tour of the real app"],
  ["how-it-thinks", "How it thinks", "Inputs, agent, answers"],
  ["how-it-works", "How it works", "Three steps"],
  ["features", "Features", "Six capabilities"],
  ["graph", "Context graph", "How things connect across tools"],
  ["integrations", "Integrations", "Gmail, Drive, Calendar, Jira, Slack, Teams"],
  ["security", "Trust & control", "Try the scenarios"],
  ["faq", "FAQ", "Common questions"],
];

/**
 * ⌘K / Ctrl+K (or "/") opens a command menu, the same shortcut the real app uses.
 * Jump to a section, register interest, or type any question and send it to the demo.
 */
export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const prevFocus = useRef<HTMLElement | null>(null);

  const openIt = () => {
    prevFocus.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setQuery("");
    setIndex(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else openIt();
        return;
      }
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (e.key === "/" && !typing && !open) {
        e.preventDefault();
        openIt();
      }
    };
    const onEvent = () => openIt();
    window.addEventListener("keydown", onKey);
    window.addEventListener("wl:palette", onEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wl:palette", onEvent);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    document.body.style.overflow = "hidden";
    const back = prevFocus.current;
    return () => {
      document.body.style.overflow = "";
      back?.focus?.(); // hand focus back to whatever opened the menu
    };
  }, [open]);

  if (!open) return null;

  const q = query.trim();
  const jump = (id: string) => () => {
    close();
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  };
  const go = (href: string) => () => {
    close();
    router.push(href);
  };

  const items: Item[] = [];
  const askItem: Item | null =
    q.length > 1
      ? {
          id: "ask",
          label: `Ask the demo: “${q}”`,
          hint: "Sent to the live demo",
          kind: "Ask",
          run: () => {
            close();
            setTimeout(() => {
              document.getElementById("demo")?.scrollIntoView({ behavior: "smooth", block: "center" });
              window.dispatchEvent(new CustomEvent("wl:ask", { detail: q }));
            }, 30);
          },
        }
      : null;
  SECTIONS.forEach(([id, label, hint]) => {
    const hay = `${label} ${hint}`.toLowerCase();
    if (!q || hay.includes(q.toLowerCase())) items.push({ id, label, hint, kind: "Jump", run: jump(id) });
  });
  [
    ["login", "Sign in", "Open your workspace", "/login"],
  ].forEach(([id, label, hint, href]) => {
    if (!q || `${label} ${hint}`.toLowerCase().includes(q.toLowerCase()))
      items.push({ id, label, hint, kind: "Go", run: go(href) });
  });

  if (!q || "register your interest".includes(q.toLowerCase()))
    items.push({ id: "interest", label: "Register your interest", hint: "Tell us about your firm", kind: "Go", run: () => { close(); setTimeout(openRegisterInterest, 30); } });

  // A real match should win Enter; "Ask the demo" leads only when nothing else matches.
  if (askItem) {
    items.push(askItem);
  }

  const active = Math.min(index, Math.max(0, items.length - 1));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((active + 1) % Math.max(1, items.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((active - 1 + items.length) % Math.max(1, items.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[active]?.run();
    }
  };

  return (
    <div className="wl-pal-backdrop animate-fade-in" onMouseDown={close}>
      <div
        className="wl-pal"
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="wl-pal-input">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4" aria-hidden>
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            placeholder="Jump to a section, or type a question…"
            role="combobox"
            aria-expanded="true"
            aria-controls="wl-pal-list"
            aria-activedescendant={items[active] ? `wl-pal-${items[active].id}` : undefined}
            aria-label="Search or ask"
            autoComplete="off"
          />
          <kbd>Esc</kbd>
        </div>
        <ul id="wl-pal-list" role="listbox" className="wl-pal-list">
          {items.length === 0 && <li className="wl-pal-empty">No matches. Press Enter on a question to ask the demo.</li>}
          {items.map((it, i) => (
            <li
              key={it.id}
              id={`wl-pal-${it.id}`}
              role="option"
              aria-selected={i === active}
              className={`wl-pal-item${i === active ? " is-active" : ""}`}
              onMouseMove={() => setIndex(i)}
              onClick={it.run}
            >
              <span className={`wl-pal-kind is-${it.kind.toLowerCase()}`}>{it.kind}</span>
              <span className="wl-pal-label">{it.label}</span>
              <span className="wl-pal-hint">{it.hint}</span>
            </li>
          ))}
        </ul>
        <div className="wl-pal-foot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> navigate
          </span>
          <span>
            <kbd>↵</kbd> select
          </span>
          <span>
            <kbd>/</kbd> opens this anywhere
          </span>
        </div>
      </div>
    </div>
  );
}

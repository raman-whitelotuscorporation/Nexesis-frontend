"use client";
import Image from "next/image";
import { BRAND } from "@/lib/brand";
import { dispatchAppEvent } from "@/lib/events";

const SUGGESTIONS = [
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
      </svg>
    ),
    label: "Summarize documents",
    prompt: "Summarize the key points from my organization's documents",
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
        <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
      </svg>
    ),
    label: "Search knowledge base",
    prompt: "Find relevant information from your workspace about",
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
        <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>
      </svg>
    ),
    label: "Check connected tools",
    prompt: "Find important updates from my connected tools",
  },
  {
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
      </svg>
    ),
    label: "Compare documents",
    prompt: "Compare information across multiple documents",
  },
];

export default function ChatEmptyState({ onOpenKB, canUpload = true }: { onOpenKB: () => void; canUpload?: boolean }) {
  function inject(prompt: string) {
    dispatchAppEvent("chat:inject", prompt);
  }

  return (
    <div className="flex flex-col items-center justify-center h-full px-6 py-12 text-center">
      {/* Logo + greeting */}
      <div className="mb-6 animate-fade-up" style={{ animationDelay: "0ms", animationFillMode: "both" }}>
        <div className="relative inline-block">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{
              background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
              boxShadow: "0 8px 32px rgba(99,102,241,0.35)",
            }}
          >
            <Image src={BRAND.logo} alt={BRAND.name} width={36} height={36} className="rounded-xl" />
          </div>
          <span
            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center"
            style={{ background: "#10b981", border: "2.5px solid var(--surface-chat)" }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={3} className="w-2.5 h-2.5">
              <path d="M20 6 9 17l-5-5"/>
            </svg>
          </span>
        </div>
      </div>

      <div className="animate-fade-up" style={{ animationDelay: "60ms", animationFillMode: "both" }}>
        <h1 className="text-2xl font-bold tracking-tight mb-2" style={{ color: "var(--text-primary)", letterSpacing: "-0.02em" }}>
          What would you like to know?
        </h1>
        <p className="text-sm max-w-sm mx-auto mb-8 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          I can search your documents, query connected tools, and help you make sense of your organization&apos;s information.
        </p>
      </div>

      {/* Suggestion cards */}
      <div
        className="grid grid-cols-2 gap-2.5 w-full max-w-lg mb-8 animate-fade-up"
        style={{ animationDelay: "120ms", animationFillMode: "both" }}
      >
        {SUGGESTIONS.map((s) => (
          <button
            key={s.label}
            onClick={() => inject(s.prompt)}
            className="welcome-prompt-card px-4 py-3.5 flex flex-col gap-2"
          >
            <span style={{ color: "var(--accent)" }}>{s.icon}</span>
            <span className="text-sm font-medium leading-snug" style={{ color: "var(--text-primary)" }}>
              {s.label}
            </span>
          </button>
        ))}
      </div>

      {/* KB shortcut */}
      {canUpload && <div className="animate-fade-up" style={{ animationDelay: "180ms", animationFillMode: "both" }}>
        <button
          onClick={onOpenKB}
          className="hover-dashed-accent inline-flex items-center gap-2 text-xs font-medium px-4 py-2.5 rounded-xl"
          style={{ color: "var(--text-secondary)", border: "1.5px dashed var(--border)" }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-3.5 h-3.5" style={{ color: "var(--accent)" }}>
            <path d="M12 5v14M5 12h14"/>
          </svg>
          Add documents to knowledge base
        </button>
      </div>}
    </div>
  );
}

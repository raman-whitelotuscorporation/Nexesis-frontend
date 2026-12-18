"use client";

import React, { useState, memo, useMemo, useEffect, useRef } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/cjs/styles/prism";
import { oneLight } from "react-syntax-highlighter/dist/cjs/styles/prism";
import { ShareIcon, EditIcon, RegenerateIcon, CopyIcon, CheckIcon } from "@/components/icons";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { formatRelativeTime } from "@/lib/utils";
import { normalizeMessageContent } from "@/lib/messageNormalizer";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { DocumentChoice, Message } from "@/types/chat";
import ActivityTimeline from "@/components/ActivityTimeline";
import SourceChips from "@/components/SourceChips";
import Image from "next/image";
import { BRAND } from "@/lib/brand";

const REMARK_PLUGINS = [remarkGfm];

// ── Helpers ──────────────────────────────────────────────────────────────────

// Subscribes to theme changes so code blocks re-render when the user toggles.
function useDarkMode(): boolean {
  const [dark, setDark] = useState(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark")
  );
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() =>
      setDark(root.classList.contains("dark"))
    );
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return dark;
}

// Streaming cursor — appended to the last rendered node.
function StreamingCursor() {
  return <span className="streaming-cursor" />;
}

// ── Code block with syntax highlighting ──────────────────────────────────────

function CodeBlock({ children, className }: { children: React.ReactNode; className?: string }) {
  const lang = className?.replace("language-", "").trim() ?? "";
  // Flatten children to a plain string; react-markdown v10 passes a string child inside <code>.
  const text = (function flatten(node: React.ReactNode): string {
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(flatten).join("");
    if (node && typeof node === "object" && "props" in (node as object)) {
      const p = (node as { props?: { children?: React.ReactNode } }).props;
      return flatten(p?.children);
    }
    return String(node ?? "");
  })(children).replace(/\n$/, "");
  const isDark = useDarkMode();
  const { copied, copy } = useCopyToClipboard();

  return (
    <div className="relative group/code my-4 rounded-xl overflow-hidden" style={{ border: "1px solid var(--code-border)" }}>
      {/* Header bar */}
      <div
        className="flex items-center justify-between px-4 py-2"
        style={{ background: "var(--code-bg)", borderBottom: "1px solid var(--code-border)" }}
      >
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider" style={{ color: "var(--code-text)", opacity: 0.5 }}>
          {lang || "code"}
        </span>
        <button
          onClick={() => copy(text)}
          title="Copy code"
          className="flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md transition-all"
          style={{
            color: copied ? "var(--accent)" : "var(--code-text)",
            opacity: copied ? 1 : 0.5,
            background: "transparent",
            border: "none",
            cursor: "pointer",
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.opacity = "1"; (e.currentTarget as HTMLButtonElement).style.background = "rgba(255,255,255,0.06)"; }}
          onMouseLeave={(e) => { if (!copied) { (e.currentTarget as HTMLButtonElement).style.opacity = "0.5"; } (e.currentTarget as HTMLButtonElement).style.background = "transparent"; }}
        >
          {copied
            ? <><CheckIcon className="w-3.5 h-3.5" strokeWidth={2.5} /> Copied</>
            : <><CopyIcon className="w-3.5 h-3.5" /> Copy</>
          }
        </button>
      </div>

      {/* Syntax-highlighted code */}
      <SyntaxHighlighter
        language={lang || "text"}
        style={isDark ? oneDark : oneLight}
        customStyle={{
          margin: 0,
          borderRadius: 0,
          fontSize: "13px",
          lineHeight: "1.65",
          background: "var(--code-bg)",
          padding: "1rem 1.25rem",
          overflowX: "auto",
        }}
        codeTagProps={{ style: { fontFamily: '"JetBrains Mono", "Fira Code", ui-monospace, monospace' } }}
        wrapLongLines={false}
        PreTag="div"
      >
        {text}
      </SyntaxHighlighter>
    </div>
  );
}

// ── Action button ─────────────────────────────────────────────────────────────

function ActionBtn({ onClick, title, active = false, children }: {
  onClick: () => void; title: string; active?: boolean; children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="flex items-center justify-center w-7 h-7 rounded-lg transition-all"
      style={{ color: active ? "var(--accent)" : "var(--text-muted)", background: "transparent", border: "none" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "var(--surface-hover)"; (e.currentTarget as HTMLButtonElement).style.color = active ? "var(--accent)" : "var(--text-secondary)"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = active ? "var(--accent)" : "var(--text-muted)"; }}
    >
      {children}
    </button>
  );
}

// ── Markdown component map ────────────────────────────────────────────────────

type NodeProps = { children?: React.ReactNode; node?: unknown };
// react-markdown v10: `inline` prop is removed; block vs inline is determined
// by whether the <code> is a direct child of <pre> (handled via `pre` override).
type CodeProps = NodeProps & { className?: string };
type AnchorProps = NodeProps & { href?: string };
// remark-gfm passes column alignment as inline style on th/td.
type CellProps = NodeProps & { style?: React.CSSProperties; align?: string };
type ImgProps = { src?: string | Blob; alt?: string; node?: unknown };
// Custom prop injected by our `pre` override to signal a fenced code block.
type PreCodeProps = CodeProps & { "data-code-block"?: boolean };

// Stable component definitions — defined outside the render function so React
// never sees new object references for elements that haven't changed.
// The `isStreaming` flag is threaded in via a ref to avoid recreating the map.

function makeComponents(isStreamingRef: React.RefObject<boolean>) {
  // Cursor is only appended to the very last paragraph/heading/list-item
  // while streaming. We use a sentinel class on the prose wrapper instead of
  // trying to walk the AST (the node.parent shape changed in v10).
  // The CSS `.prose-ai.is-streaming > :last-child::after` approach is simpler
  // and avoids per-node checks entirely.

  const Anchor = ({ href, children }: AnchorProps) => {
    const safe = href && (
      href.startsWith("http://") || href.startsWith("https://") ||
      href.startsWith("/") || href.startsWith("#")
    );
    return (
      <a
        href={safe ? href : "#"}
        target={href?.startsWith("http") ? "_blank" : undefined}
        rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
      >
        {children}
      </a>
    );
  };

  const Img = ({ src, alt }: ImgProps) => {
    const srcStr = typeof src === "string" ? src : undefined;
    const safe = srcStr && (
      srcStr.startsWith("http://") || srcStr.startsWith("https://") || srcStr.startsWith("/")
    );
    if (!safe) return null;
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={srcStr} alt={alt ?? ""} loading="lazy" />;
  };

  // `pre` wraps fenced code blocks. We clone the child <code> element and
  // inject a data prop so the Code renderer knows it's a block (not inline).
  const Pre = ({ children }: NodeProps) => {
    const child = Array.isArray(children) ? children[0] : children;
    if (child && typeof child === "object" && "props" in (child as object)) {
      const el = child as React.ReactElement<PreCodeProps>;
      if (el.type === "code") {
        return <>{React.cloneElement(el, { "data-code-block": true })}</>;
      }
    }
    return <pre>{children}</pre>;
  };

  const Code = ({ children, className, "data-code-block": isBlock }: PreCodeProps) => {
    if (isBlock) {
      return <CodeBlock className={className}>{children}</CodeBlock>;
    }
    return (
      <code
        className="rounded-md px-1.5 py-0.5 text-[12.5px] font-mono"
        style={{ background: "var(--inline-code-bg)", color: "var(--inline-code-text)" }}
      >
        {children}
      </code>
    );
  };

  const Table = ({ children }: NodeProps) => (
    <div className="prose-ai-table-wrap"><table>{children}</table></div>
  );

  // th/td: remark-gfm passes text-align via the style prop.
  const Th = ({ children, style }: CellProps) => <th style={style}>{children}</th>;
  const Td = ({ children, style }: CellProps) => <td style={style}>{children}</td>;

  // Streaming cursor: appended inside the last block-level element.
  // We check the ref at render time so the component map itself is stable.
  const P  = ({ children }: NodeProps) => <p>{children}{isStreamingRef.current && <StreamingCursor />}</p>;
  const Li = ({ children }: NodeProps) => <li>{children}</li>;

  return {
    p:          P,
    h1:         ({ children }: NodeProps) => <h1>{children}</h1>,
    h2:         ({ children }: NodeProps) => <h2>{children}</h2>,
    h3:         ({ children }: NodeProps) => <h3>{children}</h3>,
    h4:         ({ children }: NodeProps) => <h4>{children}</h4>,
    h5:         ({ children }: NodeProps) => <h5>{children}</h5>,
    h6:         ({ children }: NodeProps) => <h6>{children}</h6>,
    ul:         ({ children }: NodeProps) => <ul>{children}</ul>,
    ol:         ({ children }: NodeProps) => <ol>{children}</ol>,
    li:         Li,
    hr:         () => <hr />,
    blockquote: ({ children }: NodeProps) => <blockquote>{children}</blockquote>,
    strong:     ({ children }: NodeProps) => <strong>{children}</strong>,
    em:         ({ children }: NodeProps) => <em>{children}</em>,
    del:        ({ children }: NodeProps) => <del>{children}</del>,
    pre:        Pre,
    code:       Code,
    table:      Table,
    thead:      ({ children }: NodeProps) => <thead>{children}</thead>,
    tbody:      ({ children }: NodeProps) => <tbody>{children}</tbody>,
    tr:         ({ children }: NodeProps) => <tr>{children}</tr>,
    th:         Th,
    td:         Td,
    a:          Anchor,
    img:        Img,
  };
}

// ── Approval card ─────────────────────────────────────────────────────────────

type Approval = { action_id: string; plugin: string; category: string; summary: string };

const DECIDED: Record<string, [string, string]> = {
  done: ["Ran after your approval", "#22c55e"],
  denied: ["Cancelled. Nothing was changed", "#94a3b8"],
  failed: ["Did not complete", "#ef4444"],
  unknown: ["Result not confirmed. Check the app before retrying", "#f59e0b"],
  expired: ["No longer available. Ask again to redo it", "#94a3b8"],
};

function ApprovalCard({ item, state, disabled, onDecide }: {
  item: Approval; state?: string; disabled: boolean; onDecide: (d: "approve" | "deny") => void;
}) {
  const [clicked, setClicked] = useState(false);
  const running = clicked && disabled && !state;
  const destructive = item.category.toUpperCase().includes("DESTRUCTIVE");
  const [status, color] = state
    ? DECIDED[state] ?? DECIDED.unknown
    : [running ? "Running..." : "Paused. Waiting for you", destructive ? "#ef4444" : "#f59e0b"];
  const app = item.plugin.replace(/^google_cal$/, "calendar").replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  const decide = (d: "approve" | "deny") => { setClicked(true); onDecide(d); };
  return (
    <div className="mb-3 max-w-lg rounded-2xl p-3.5" style={{ border: `1px solid ${color}66`, background: `${color}12` }}>
      <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color }}>
        {state ? (destructive ? "Destructive" : "Write") : destructive ? "This action can't be undone" : "This action changes your data"}
      </p>
      <p className="text-sm font-semibold mt-1.5" style={{ color: "var(--text-primary)" }}>{app} · {item.summary}</p>
      <p className="text-xs mt-1" style={{ color }}>{status}</p>
      {!state && !running && (
        <div className="flex gap-2 mt-3">
          <button type="button" disabled={disabled} onClick={() => decide("approve")}
            className="rounded-xl px-4 py-1.5 text-sm font-bold disabled:opacity-40"
            style={{ background: destructive ? "#ef4444" : "#4ade80", color: destructive ? "#fff" : "#06240f" }}>
            Approve
          </button>
          <button type="button" disabled={disabled} onClick={() => decide("deny")}
            className="rounded-xl px-4 py-1.5 text-sm font-bold disabled:opacity-40"
            style={{ border: "1px solid var(--border)", color: "var(--text-primary)" }}>
            Deny
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main ChatMessage component ────────────────────────────────────────────────

const ChatMessage = memo(function ChatMessage({
  message,
  userInitials = "U",
  onDocumentAction,
  decisions,
  isStreaming = false,
  onRegenerate,
  onEdit,
}: {
  message: Message;
  userInitials?: string;
  onDocumentAction?: (label: string, action: string, payload: Record<string, unknown>) => void;
  decisions?: Record<string, string>;
  isStreaming?: boolean;
  onRegenerate?: () => void;
  onEdit?: (content: string) => void;
}) {
  const isUser = message.role === "user";
  const approvals = (Array.isArray(message.data?.approvals) ? message.data.approvals : []) as Approval[];
  const [selectionSubmitted, setSelectionSubmitted] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [shareCopied, setShareCopied] = useState(false);
  const { copied: msgCopied, copy: copyMsg } = useCopyToClipboard();

  // Keep a ref so the stable component map can read the latest isStreaming
  // value without being recreated on every token.
  const isStreamingRef = useRef(isStreaming);
  // eslint-disable-next-line react-hooks/refs -- "latest value" ref
  isStreamingRef.current = isStreaming;

  // Component map is created once per message instance.
  // eslint-disable-next-line react-hooks/refs -- stable markdown component map reads the latest streaming flag via a ref
  const mdComponents = useMemo(() => makeComponents(isStreamingRef), []);

  function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url).then(() => {
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 1800);
      }).catch(() => {});
    }
  }

  const selectorDocuments: DocumentChoice[] = message.type === "document_selector"
    && Array.isArray(message.data?.documents)
    ? message.data.documents as DocumentChoice[]
    : [];
  const selectorPrompt = message.type === "document_selector"
    ? String(message.data?.prompt ?? message.content ?? "Which document would you like me to continue with?")
    : "";
  const selectorOperation = message.type === "document_selector"
    ? String(message.data?.operation ?? "document_summary")
    : "document_summary";
  const rawSelectorActionLabel = message.type === "document_selector"
    ? String(message.data?.action_label ?? "Continue")
    : "Continue";
  const isCompareSelector = message.type === "document_selector" && (
    selectorOperation === "document_comparison" || selectorOperation === "compare" || rawSelectorActionLabel.toLowerCase().startsWith("compare")
  );
  const selectorActionLabel = isCompareSelector ? "Compare" : rawSelectorActionLabel;
  const selectorMultiSelect = message.type === "document_selector" && (Boolean(message.data?.multi_select) || isCompareSelector);
  const rawMinSelection = message.type === "document_selector" ? Number(message.data?.min_selection ?? (isCompareSelector ? 2 : 1)) : 1;
  const minSelection = Number.isFinite(rawMinSelection) ? Math.max(1, Math.floor(rawMinSelection)) : 1;

  const rawContent = normalizeMessageContent(message.content);
  const visibleContent = approvals.length
    ? rawContent.replace(/^(Ready when you are\.|I prepared \d+ changes\.)[\s\S]*?(drop it\.|to approve\.)\s*/, "")
    : rawContent;

  function toggleDocument(doc: DocumentChoice) {
    if (selectionSubmitted) return;
    if (!selectorMultiSelect) {
      setSelectionSubmitted(true);
      setSelectedDocIds([doc.doc_id]);
      onDocumentAction?.(
        `${selectorActionLabel} ${doc.source}`,
        selectorOperation,
        { doc_id: doc.doc_id, document_ids: [doc.doc_id] },
      );
      return;
    }
    setSelectedDocIds((current) =>
      current.includes(doc.doc_id)
        ? current.filter((id) => id !== doc.doc_id)
        : [...current, doc.doc_id]
    );
  }

  function submitSelection() {
    if (selectionSubmitted || !selectorMultiSelect || selectedDocIds.length < minSelection) return;
    setSelectionSubmitted(true);
    const selectedDocs = selectorDocuments.filter((doc) => selectedDocIds.includes(doc.doc_id));
    const names = selectedDocs.map((doc) => doc.source).join(", ");
    onDocumentAction?.(
      `${selectorActionLabel} ${selectedDocs.length} document${selectedDocs.length === 1 ? "" : "s"}${names ? `: ${names}` : ""}`,
      selectorOperation,
      { doc_ids: selectedDocIds, document_ids: selectedDocIds },
    );
  }

  // ── User message ─────────────────────────────────────────────────────────────
  if (isUser) {
    return (
      <div className="flex gap-3 group justify-end animate-fade-up">
        <div className="flex flex-col items-end max-w-[75%] sm:max-w-[60%]">
          <div
            className="rounded-2xl rounded-br-sm px-4 py-3 text-sm leading-relaxed text-white"
            style={{
              background: "linear-gradient(135deg, var(--bubble-user-from), var(--bubble-user-to))",
              boxShadow: "0 2px 16px rgba(99,102,241,0.25)",
            }}
          >
            <p className="whitespace-pre-wrap">{visibleContent}</p>
          </div>
          <div className="flex items-center gap-1 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
            <ActionBtn onClick={() => copyMsg(visibleContent)} title="Copy">
              {msgCopied ? <CheckIcon className="w-3.5 h-3.5" strokeWidth={2.5} /> : <CopyIcon className="w-3.5 h-3.5" />}
            </ActionBtn>
            {onEdit && (
              <ActionBtn onClick={() => onEdit(visibleContent)} title="Edit">
                <EditIcon />
              </ActionBtn>
            )}
          </div>
        </div>
        <div className="shrink-0 mt-0.5">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: "var(--avatar-bg)", border: "1.5px solid var(--avatar-border)", color: "var(--accent)" }}
          >
            {userInitials}
          </div>
        </div>
      </div>
    );
  }

  // ── Assistant message ─────────────────────────────────────────────────────────
  return (
    <div className="flex gap-4 group animate-fade-up">
      {/* AI avatar */}
      <div className="shrink-0 mt-0.5">
        <div
          className="w-7 h-7 rounded-lg overflow-hidden flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)", boxShadow: "0 2px 8px rgba(99,102,241,0.30)" }}
        >
          <Image src={BRAND.logo} alt={BRAND.name} width={28} height={28} className="object-contain" />
        </div>
      </div>

      {/* Content column */}
      <div className="flex-1 min-w-0 max-w-[calc(100%-3rem)]">

        {/* Activity timeline */}
        {(message.activities ?? []).length > 0 && (
          <ActivityTimeline activities={message.activities!} isStreaming={isStreaming} />
        )}

        {/* Status pill — only before first activity */}
        {message.status && !visibleContent && message.type !== "document_selector"
          && (message.activities ?? []).length === 0 && (
          <div className="flex items-center gap-2 mb-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full"
              style={{ background: "rgba(99,102,241,0.08)", color: "var(--accent-text)", border: "1px solid rgba(99,102,241,0.15)" }}
            >
              <span className="inline-flex gap-0.5">
                <span className="typing-dot" style={{ width: 4, height: 4 }} />
                <span className="typing-dot" style={{ width: 4, height: 4 }} />
                <span className="typing-dot" style={{ width: 4, height: 4 }} />
              </span>
              {message.status}
            </span>
          </div>
        )}

        {!isUser && approvals.map((item) => (
          <ApprovalCard
            key={item.action_id}
            item={item}
            state={decisions?.[item.action_id]}
            disabled={isStreaming || !onDocumentAction}
            onDecide={(decision) => onDocumentAction?.(
              `${decision === "approve" ? "Approve" : "Deny"}: ${item.summary}`,
              "action_decision",
              { decision, action_id: item.action_id, label: `${decision === "approve" ? "Approve" : "Deny"}: ${item.summary}` },
            )}
          />
        ))}

        {/* Document selector */}
        {message.type === "document_selector" && (
          <div className="space-y-2 max-w-lg">
            <p className="text-sm font-medium mb-3" style={{ color: "var(--text-primary)" }}>{selectorPrompt}</p>
            {selectorDocuments.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>No documents are ready yet. Upload documents in the Knowledge Base to get started.</p>
            ) : (
              <>
                {selectorDocuments.map((doc) => {
                  const isSelected = selectedDocIds.includes(doc.doc_id);
                  const ext = doc.file_type?.toUpperCase() ?? "DOC";
                  const sizeKb = doc.file_size ? `${Math.round(doc.file_size / 1024)} KB` : null;
                  return (
                    <button
                      key={doc.doc_id}
                      type="button"
                      disabled={selectionSubmitted}
                      onClick={() => toggleDocument(doc)}
                      className="hover-lift w-full text-left rounded-xl px-3.5 py-3 disabled:opacity-40"
                      style={{
                        border: `1.5px solid ${isSelected ? "var(--accent)" : "var(--border)"}`,
                        background: isSelected ? "rgba(99,102,241,0.06)" : "var(--surface-card)",
                        boxShadow: isSelected ? "0 0 0 3px rgba(99,102,241,0.10)" : "0 1px 3px rgba(0,0,0,0.05)",
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: isSelected ? "rgba(99,102,241,0.12)" : "var(--surface-hover)" }}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4"
                            style={{ color: isSelected ? "var(--accent)" : "var(--text-muted)" }}>
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate" style={{ color: "var(--text-primary)" }}>{doc.source}</p>
                          <p className="text-[11px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                            {ext}{sizeKb ? ` · ${sizeKb}` : ""}
                          </p>
                        </div>
                        {selectorMultiSelect && (
                          <span className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                            style={{ borderColor: isSelected ? "var(--accent)" : "var(--border)", background: isSelected ? "var(--accent)" : "transparent" }}>
                            {isSelected && (
                              <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={3} className="w-3.5 h-3.5">
                                <path d="M20 6 9 17l-5-5"/>
                              </svg>
                            )}
                          </span>
                        )}
                        {!selectorMultiSelect && isSelected && (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4 shrink-0"
                            style={{ color: "var(--accent)" }}>
                            <path d="M20 6 9 17l-5-5"/>
                          </svg>
                        )}
                      </div>
                    </button>
                  );
                })}
                {selectorMultiSelect && (
                  <button
                    type="button"
                    disabled={selectionSubmitted || selectedDocIds.length < minSelection}
                    onClick={submitSelection}
                    className="w-full rounded-xl px-4 py-3 text-sm font-semibold transition-all disabled:opacity-40"
                    style={{ background: "var(--accent)", color: "white", boxShadow: "0 2px 8px rgba(99,102,241,0.25)" }}
                  >
                    {selectedDocIds.length < minSelection
                      ? `${selectorActionLabel} · Select ${minSelection} or more`
                      : `${selectorActionLabel} (${selectedDocIds.length})`}
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* Main prose content */}
        {visibleContent && message.type !== "document_selector" && (
          <div
            className="prose-ai bubble-ai rounded-2xl px-4 py-3"
          >
            <ReactMarkdown
              remarkPlugins={REMARK_PLUGINS}
              components={mdComponents}
            >
              {visibleContent}
            </ReactMarkdown>

            {/* Sources inside the bubble */}
            {(message.sources ?? []).length > 0 && (
              <SourceChips sources={message.sources!} />
            )}
          </div>
        )}

        {/* Sources — fallback for messages without visible content */}
        {!visibleContent && (message.sources ?? []).length > 0 && message.type !== "document_selector" && (
          <SourceChips sources={message.sources!} />
        )}

        {/* Assistant action bar */}
        {visibleContent && message.type !== "document_selector" && !isStreaming && (
          <div className="flex items-center gap-0.5 mt-3 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
            <ActionBtn onClick={() => copyMsg(visibleContent)} title="Copy response">
              {msgCopied ? <CheckIcon className="w-3.5 h-3.5" strokeWidth={2.5} /> : <CopyIcon className="w-3.5 h-3.5" />}
            </ActionBtn>
            <ActionBtn onClick={handleShare} title={shareCopied ? "Link copied!" : "Share"} active={shareCopied}>
              <ShareIcon />
            </ActionBtn>
            {onRegenerate && (
              <ActionBtn onClick={onRegenerate} title="Regenerate response">
                <RegenerateIcon />
              </ActionBtn>
            )}
            {message.created_at && (
              <span className="text-[10px] ml-2" style={{ color: "var(--text-muted)" }}>
                {formatRelativeTime(message.created_at)}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export default ChatMessage;

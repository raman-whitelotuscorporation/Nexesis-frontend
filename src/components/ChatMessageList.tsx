"use client";
import { memo } from "react";
import type { RefObject } from "react";
import type { Message } from "@/types/chat";
import ChatMessage from "@/components/ChatMessage";
import TypingIndicator from "@/components/TypingIndicator";

interface ChatMessageListProps {
  messages: Message[];
  visibleCount: number;
  onLoadMore: () => void;
  /** Older messages exist on the server beyond what is loaded in the browser. */
  hasMoreHistory?: boolean;
  isLoadingEarlier?: boolean;
  userInitials: string;
  onDocumentAction: (label: string, action: string, payload: Record<string, unknown>) => void;
  isStreaming: boolean;
  isLoadingHistory: boolean;
  showTyping: boolean;
  lastAssistantIdx: number;
  onRegenerate: () => void;
  onEdit?: (content: string) => void;
  bottomRef: RefObject<HTMLDivElement | null>;
}

// A button click is stored as a message but not shown as a chat bubble.
const isDecision = (m: { type?: string; data?: Record<string, unknown> }) =>
  m.type === "action" && (m.data?.action === "action_decision"
    || String(m.data?.transport ?? "").includes('"action":"action_decision"'));

const ChatMessageList = memo(function ChatMessageList({
  messages, visibleCount, onLoadMore, hasMoreHistory = false, isLoadingEarlier = false, userInitials, onDocumentAction,
  isStreaming, isLoadingHistory, showTyping, lastAssistantIdx, onRegenerate, onEdit, bottomRef,
}: ChatMessageListProps) {
  const decisions: Record<string, string> = Object.assign({}, ...messages.map((m) => m.data?.decisions ?? {}));
  return (
    <div className="max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 space-y-8">
      {(messages.length > visibleCount || hasMoreHistory) && (
        <div className="flex justify-center">
          <button
            onClick={onLoadMore}
            disabled={isLoadingEarlier}
            className="text-xs px-4 py-2 rounded-full transition-all"
            style={{
              color: "var(--text-muted)",
              border: "1px solid var(--border)",
              background: "var(--surface-card)",
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-hover)"; (e.currentTarget as HTMLButtonElement).style.color = "var(--text-secondary)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)"; }}
          >
            {isLoadingEarlier
              ? "Loading earlier messages…"
              : messages.length > visibleCount
                ? `↑ Load ${Math.min(20, messages.length - visibleCount)} older messages`
                : "↑ Load earlier messages"}
          </button>
        </div>
      )}

      {messages.slice(-visibleCount).filter((m) => !isDecision(m)).map((m, idx) =>
        (!showTyping || m.role !== "assistant" || m.content !== "") && (
          <div
            key={m.id}
            className="animate-fade-up"
            style={{ animationDelay: `${Math.min(idx, 5) * 30}ms`, animationFillMode: "both" }}
          >
            <ChatMessage
              message={m}
              userInitials={userInitials}
              onDocumentAction={onDocumentAction}
              decisions={decisions}
              isStreaming={isStreaming && m.id === messages[messages.length - 1]?.id && m.role === "assistant"}
              onRegenerate={m.role === "assistant" && messages.findLastIndex((x) => x.role === "assistant") === messages.slice(-visibleCount).indexOf(m) + (messages.length - visibleCount) ? onRegenerate : undefined}
              onEdit={m.role === "user" ? onEdit : undefined}
            />
          </div>
        )
      )}

      {isLoadingHistory && messages.length === 0 && (
        <div className="space-y-8">
          {[...Array(3)].map((_, i) => (
            <div key={i} className={`flex gap-4 ${i % 2 === 0 ? "justify-start" : "justify-end"}`}>
              {i % 2 === 0 && (
                <div className="w-7 h-7 rounded-xl shrink-0 animate-pulse" style={{ background: "var(--surface-hover)" }} />
              )}
              <div className="space-y-2 flex-1 max-w-lg">
                <div className="h-3 rounded-full animate-pulse" style={{ background: "var(--surface-hover)", width: "35%" }} />
                <div className="h-20 rounded-2xl animate-pulse" style={{ background: "var(--surface-hover)" }} />
              </div>
              {i % 2 !== 0 && (
                <div className="w-8 h-8 rounded-full shrink-0 animate-pulse" style={{ background: "var(--surface-hover)" }} />
              )}
            </div>
          ))}
        </div>
      )}

      {showTyping && <TypingIndicator />}

      <div ref={bottomRef} />
    </div>
  );
});

export default ChatMessageList;

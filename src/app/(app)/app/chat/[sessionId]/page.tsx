"use client";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useChat } from "@/hooks/useChat";
import { useAuth } from "@/hooks/useAuth";
import { useSessionStore } from "@/store/sessionStore";
import { useShellStore } from "@/store/shellStore";
import ChatInput from "@/components/ChatInput";
import ChatEmptyState from "@/components/ChatEmptyState";
import ChatMessageList from "@/components/ChatMessageList";
import AppLoadingScreen from "@/components/AppLoadingScreen";
const KnowledgeBase = lazy(() => import("@/components/KnowledgeBase"));
const PluginsPage   = lazy(() => import("@/components/PluginsPage"));
import type { IntegrationProvider } from "@/types/chat";
import { getInitials } from "@/lib/utils";
import { useAuthorization } from "@/hooks/useAuthorization";
import { useConnectedPlugins } from "@/hooks/useConnectedPlugins";
import { useScrollManager } from "@/hooks/useScrollManager";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useDocuments } from "@/hooks/useDocuments";
import { pushNotification } from "@/hooks/useNotifications";
import { ingestFile } from "@/lib/api";
import { dispatchAppEvent, listenAppEvent } from "@/lib/events";
import { useQueryClient } from "@tanstack/react-query";

export default function ChatPage() {
  const router = useRouter();
  const params = useParams();
  const initialSessionId = typeof params.sessionId === "string" ? params.sessionId : "";

  const { user, authState } = useAuth();
  const { can } = useAuthorization();
  const isViewer = user?.role === "VIEWER";
  const canUploadDocuments = can("documents.create", "organization");
  const storeSetActive = useSessionStore((s) => s.setActiveSessionId);

  const setChatCallbacks   = useShellStore((s) => s.setChatCallbacks);
  const clearChatCallbacks = useShellStore((s) => s.clearChatCallbacks);
  const setConnectedPlugins = useShellStore((s) => s.setConnectedPlugins);
  const setKbDocs           = useShellStore((s) => s.setKbDocs);
  const setStreamingSessionId = useShellStore((s) => s.setStreamingSessionId);

  useEffect(() => {
    if (initialSessionId) storeSetActive(initialSessionId);
  }, [initialSessionId, storeSetActive]);

  const handleNavigate = useCallback((id: string) => {
    router.replace(`/app/chat/${id}`);
  }, [router]);

  const {
    messages, sessionId, isStreaming, isLoadingHistory, error,
    historyError, retryHistory, hasMoreHistory, isLoadingEarlier, loadEarlierHistory,
    sendMessage, sendDocumentAction, startNewChat, stopStreaming, regenerate,
  } = useChat(
    user?.user_id ?? "",
    undefined,
    handleNavigate,
  );

  const [kbOpenTab, setKbOpenTab] = useState<"docs" | "text" | "file" | null>(null);
  const [pluginsOpen, setPluginsOpen] = useState(false);
  const { docs: kbDocs, refresh: refreshDocs } = useDocuments();
  const { connected: connectedPlugins, pluginStatuses, add: addConnectedPlugin } = useConnectedPlugins(authState, user);
  const { scrollContainerRef, bottomRef, handleScroll, showScrollBtn, visibleCount, setVisibleCount, scrollToBottom } = useScrollManager(messages, sessionId, isStreaming);
  const { searchInputRef } = useKeyboardShortcuts(startNewChat);

  const handleOpenKBDocs   = useCallback(() => setKbOpenTab("docs"), []);
  const handleOpenKBFile   = useCallback(() => setKbOpenTab("file"), []);
  const handleOpenPlugins  = useCallback(() => setPluginsOpen(true), []);
  const handleClosePlugins = useCallback(() => setPluginsOpen(false), []);
  const handleCloseKB      = useCallback(() => { setKbOpenTab(null); refreshDocs(); }, [refreshDocs]);

  useEffect(() => {
    setChatCallbacks(handleOpenKBDocs, handleOpenPlugins, sendMessage, searchInputRef);
    return () => clearChatCallbacks();
  }, [setChatCallbacks, clearChatCallbacks, handleOpenKBDocs, handleOpenPlugins, sendMessage, searchInputRef]);

  useEffect(() => { setConnectedPlugins(connectedPlugins); }, [connectedPlugins, setConnectedPlugins]);
  useEffect(() => { setKbDocs(kbDocs); }, [kbDocs, setKbDocs]);
  useEffect(() => {
    setStreamingSessionId(isStreaming ? (sessionId || null) : null);
  }, [isStreaming, sessionId, setStreamingSessionId]);

  // Resolve current session title for the header
  const qc = useQueryClient();
  const userId = user?.user_id ?? "";
  const rawSessions = qc.getQueryData<Array<{ session_id: string; title: string; updated_at: string }>>(["sessions", userId]) ?? [];
  const activeSessionId = useSessionStore((s) => s.activeSessionId);
  const sessionTitle = rawSessions.find((s) => s.session_id === activeSessionId)?.title ?? "";

  const lastAssistantIdx = useMemo(
    () => messages.findLastIndex((m) => m.role === "assistant"),
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
    [messages.length, messages[messages.length - 1]?.id]
  );
  const showTyping = useMemo(() => {
    const lastMsg = messages[messages.length - 1];
    return isStreaming && lastMsg?.role === "assistant" && lastMsg.content === "" && lastMsg.type === "text";
  }, [messages, isStreaming]);
  const isEmpty = useMemo(
    () => messages.length === 0 && !isLoadingHistory && !historyError,
    [messages.length, isLoadingHistory, historyError]
  );

  const handleFileUpload = useCallback(async (file: File) => {
    try {
      pushNotification("info", "Uploading", `Uploading ${file.name}…`);
      await ingestFile(file);
      pushNotification("success", "File uploaded", `${file.name} added to your knowledge base.`);
      refreshDocs();
    } catch (err) {
      pushNotification("error", "Upload failed", err instanceof Error ? err.message : "Upload failed");
    }
  }, [refreshDocs]);

  const handlePluginConnected = useCallback((id: IntegrationProvider) => {
    addConnectedPlugin(id);
  }, [addConnectedPlugin]);

  const handleLoadMore = useCallback(async () => {
    // Reveal messages already in the browser first; only then page older ones in from the server.
    if (messages.length > visibleCount) {
      setVisibleCount((c) => Math.min(c + 20, messages.length));
      return;
    }
    if (hasMoreHistory) {
      const added = await loadEarlierHistory();
      if (added > 0) setVisibleCount((c) => c + added);
    }
  }, [messages.length, visibleCount, hasMoreHistory, loadEarlierHistory, setVisibleCount]);
  const handleEdit = useCallback((content: string) => {
    dispatchAppEvent("chat:inject", content);
  }, []);

  const userInitials = useMemo(
    () => (user ? getInitials(user.display_name) : "U"),
    [user]
  );

  const injectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const unlisten = listenAppEvent("plugin:chat", (name) => {
      setPluginsOpen(false);
      if (injectTimerRef.current) clearTimeout(injectTimerRef.current);
      injectTimerRef.current = setTimeout(
        () => dispatchAppEvent("chat:inject", `@${name} `), 150
      );
    });
    return () => {
      unlisten();
      if (injectTimerRef.current) clearTimeout(injectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (authState === "unauthenticated") router.replace("/login");
  }, [authState, router]);

  if (authState === "loading") return <AppLoadingScreen />;
  if (!user) return null;

  const connectedCount = connectedPlugins.size;

  return (
    <div className="flex flex-col flex-1 min-w-0 ">

      {/* ── Conversation header ── */}
      {!isEmpty && (
        <div
          className="conv-header flex items-center justify-between px-5 py-3 shrink-0"
          style={{ minHeight: 52 }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <h1
              className="text-sm font-semibold truncate"
              style={{ color: "var(--text-primary)", maxWidth: 320 }}
              title={sessionTitle}
            >
              {sessionTitle && sessionTitle !== "New chat" ? sessionTitle : "New conversation"}
            </h1>
            {isStreaming && (
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full shrink-0"
                style={{ background: "rgba(99,102,241,0.08)", color: "var(--accent-text)", border: "1px solid rgba(99,102,241,0.15)" }}
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--accent)" }} />
                Generating
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {connectedCount > 0 && (
              <button
                onClick={handleOpenPlugins}
                className="flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-lg transition-all"
                style={{ color: "var(--text-muted)", border: "1px solid var(--border)", background: "transparent" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-hover)"; (e.currentTarget as HTMLButtonElement).style.color = "var(--text-secondary)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)"; }}
                title="Connected integrations"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-3.5 h-3.5">
                  <path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>
                </svg>
                {connectedCount} tool{connectedCount !== 1 ? "s" : ""}
              </button>
            )}
            <button
              onClick={handleOpenKBDocs}
              className="flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-lg transition-all"
              style={{ color: "var(--text-muted)", border: "1px solid var(--border)", background: "transparent" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border-hover)"; (e.currentTarget as HTMLButtonElement).style.color = "var(--text-secondary)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = "var(--border)"; (e.currentTarget as HTMLButtonElement).style.color = "var(--text-muted)"; }}
              title="Knowledge base"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-3.5 h-3.5">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
              </svg>
              Docs
            </button>
          </div>
        </div>
      )}

      {/* ── Error banners ── */}
      {historyError && (
        <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl text-sm shrink-0 animate-fade-up flex items-center justify-between gap-3"
          style={{ background: "var(--status-error-bg)", border: "1px solid var(--status-error-border)", borderLeft: "3px solid var(--status-error-text)", color: "var(--status-error-text)" }}>
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4 shrink-0">
              <circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>
            </svg>
            <span>Could not load conversation history.</span>
          </div>
          <button onClick={retryHistory}
            className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors"
            style={{ background: "var(--status-error-bg)", color: "var(--status-error-text)", border: "1px solid var(--status-error-border)" }}>
            Retry
          </button>
        </div>
      )}

      {error && (
        <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl text-sm shrink-0 animate-fade-up flex items-center justify-between gap-3"
          style={{ background: "var(--status-error-bg)", border: "1px solid var(--status-error-border)", borderLeft: "3px solid var(--status-error-text)", color: "var(--status-error-text)" }}>
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4 shrink-0">
              <circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>
            </svg>
            <span>{error}</span>
          </div>
          <button onClick={regenerate}
            className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors"
            style={{ background: "var(--status-error-bg)", color: "var(--status-error-text)", border: "1px solid var(--status-error-border)" }}>
            Try again
          </button>
        </div>
      )}

      {/* ── Message area ── */}
      <div ref={scrollContainerRef} onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden chat-area">
        {isEmpty ? (
          <ChatEmptyState onOpenKB={handleOpenKBFile} canUpload={canUploadDocuments} />
        ) : (
          <ChatMessageList
            messages={messages}
            visibleCount={visibleCount}
            onLoadMore={handleLoadMore}
            hasMoreHistory={hasMoreHistory}
            isLoadingEarlier={isLoadingEarlier}
            userInitials={userInitials}
            onDocumentAction={sendDocumentAction}
            isStreaming={isStreaming}
            isLoadingHistory={isLoadingHistory}
            showTyping={showTyping}
            lastAssistantIdx={lastAssistantIdx}
            onRegenerate={regenerate}
            onEdit={handleEdit}
            bottomRef={bottomRef}
          />
        )}
      </div>

      {/* ── Composer area ── */}
      <div className="relative px-3 sm:px-6 pb-5 pt-3 shrink-0 input-area">
        {showScrollBtn && (
          <div className="absolute -top-14 left-1/2 -translate-x-1/2 animate-fade-up">
            <button
              onClick={scrollToBottom}
              className="scroll-btn w-9 h-9 rounded-full flex items-center justify-center"
              title="Scroll to bottom"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4">
                <path d="M12 5v14M5 12l7 7 7-7"/>
              </svg>
            </button>
          </div>
        )}
        <div className="max-w-3xl mx-auto">
          <ChatInput
            onSend={sendMessage} disabled={isStreaming} blocked={isViewer} onStop={stopStreaming}
            connectedPlugins={connectedPlugins} onOpenPlugins={handleOpenPlugins}
            onFileUpload={canUploadDocuments ? handleFileUpload : undefined}
          />
          <p className="text-center text-[11px] mt-2.5" style={{ color: "var(--text-muted)" }}>
            {isViewer ? "Chat is not available for Viewer accounts." : "Nexesis can make mistakes. Verify important information."}
          </p>
        </div>
      </div>

      {kbOpenTab && (
        <Suspense fallback={null}>
          <KnowledgeBase onClose={handleCloseKB} defaultTab={kbOpenTab} />
        </Suspense>
      )}
      {pluginsOpen && (
        <Suspense fallback={null}>
          <PluginsPage
            onClose={handleClosePlugins}
            connected={connectedPlugins}
            pluginStatuses={pluginStatuses}
            onConnected={handlePluginConnected}
          />
        </Suspense>
      )}
    </div>
  );
}

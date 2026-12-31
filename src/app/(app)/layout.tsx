"use client";
import type { ReactNode } from "react";
import { Suspense, useEffect, useMemo, useCallback, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useSessionStore } from "@/store/sessionStore";
import { useShellStore } from "@/store/shellStore";
import { fetchSessions, createSession, authFetch, BASE_URL } from "@/lib/api";
import Sidebar from "@/components/Sidebar";
import AppNavbar from "@/components/AppNavbar";
import AppLoadingScreen from "@/components/AppLoadingScreen";
import UsageWarning from "@/components/UsageWarning";
import MembershipModal from "@/components/MembershipModal";
import type { ChatSession } from "@/types/chat";

function activeKey(userId: string) { return `wl_active_${userId}`; }

function AppLayoutInner({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, authState, logout } = useAuth();
  const userId = user?.user_id ?? "";

  const resolveActiveSession = useSessionStore((s) => s.resolveActiveSession);
  const startNewChat         = useSessionStore((s) => s.startNewChat);
  const switchSession        = useSessionStore((s) => s.switchSession);
  const deleteSession        = useSessionStore((s) => s.deleteSession);
  const renameSession        = useSessionStore((s) => s.renameSession);
  const activeSessionId      = useSessionStore((s) => s.activeSessionId);

  const sidebarMode    = useShellStore((s) => s.sidebarMode);
  const sidebarOpen   = useShellStore((s) => s.sidebarOpen);
  const toggleSidebar = useShellStore((s) => s.toggleSidebar);
  const setSidebarOpen = useShellStore((s) => s.setSidebarOpen);
  const searchQuery   = useShellStore((s) => s.searchQuery);
  const setSearchQuery = useShellStore((s) => s.setSearchQuery);
  const onOpenKB      = useShellStore((s) => s.onOpenKB);
  const onOpenPlugins = useShellStore((s) => s.onOpenPlugins);

  const searchInputRef = useShellStore((s) => s.searchInputRef);

  // Show "Back to chat" on non-chat pages
  const backHref = pathname.startsWith("/app/chat") ? undefined : "/app";

  // ── Plan gate: no plan, no app ────────────────────────────────────────────
  const gate = useQuery({
    queryKey: ["plan-gate", userId],
    queryFn: async () => {
      const res = await authFetch(`${BASE_URL}/api/billing/gate`);
      if (!res.ok) throw new Error("Plan check failed");
      return res.json() as Promise<{ has_plan: boolean; is_owner: boolean }>;
    },
    enabled: authState === "authenticated" && !!userId,
  });

  // ── Sessions fetch — single owner, staleTime 60s ──────────────────────────
  const { data: rawSessions } = useQuery({
    queryKey: ["sessions", userId],
    queryFn: async () => {
      const sessions = await fetchSessions();
      if (sessions.length === 0) {
        const id = await createSession();
        const newSession = { session_id: id, title: "New chat", updated_at: new Date().toISOString() };
        localStorage.setItem(activeKey(userId), id);
        return [newSession];
      }
      return sessions;
    },
    enabled: authState === "authenticated" && !!userId,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!rawSessions?.length || !userId) return;
    resolveActiveSession(userId, rawSessions.map((s) => ({ sessionId: s.session_id })));
  }, [rawSessions, userId, resolveActiveSession]);

  const sessions = useMemo<ChatSession[]>(
    () => (rawSessions ?? []).map((s) => ({
      sessionId: s.session_id,
      title: s.title || "New chat",
      createdAt: s.updated_at,
    })),
    [rawSessions],
  );

  const handleNewChat = useCallback(async () => {
    const id = await startNewChat(userId);
    if (id) router.push(`/app/chat/${id}`);
  }, [startNewChat, userId, router]);

  // ── Auth guard ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (authState === "unauthenticated") router.replace("/login");
  }, [authState, router]);

  if (authState === "loading") return <AppLoadingScreen />;
  if (authState === "unauthenticated" || !user) return null;
  if (gate.isLoading) return <AppLoadingScreen />;
  // If the check itself fails, the app opens; chat and uploads are still enforced by the server.
  if (gate.data && !gate.data.has_plan) {
    return <MembershipModal isOwner={gate.data.is_owner} onDone={() => gate.refetch()} onSignOut={logout} />;
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "var(--surface-page)" }}>
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onNewChat={handleNewChat}
        onSwitch={(id) => {
          switchSession(userId, id);
          router.push(`/app/chat/${id}`);
          if (typeof window !== "undefined" && window.innerWidth < 768) {
            setSidebarOpen(false);
          }
        }}
        onDelete={(id) => deleteSession(userId, id, sessions)}
        onRename={renameSession}
        onOpenKB={onOpenKB ?? (() => router.push("/app"))}
        onOpenPlugins={onOpenPlugins ?? (() => router.push("/plugins"))}
        sidebarMode={sidebarMode}
        isMobileOpen={sidebarOpen}
        onToggle={toggleSidebar}
        onMobileClose={() => setSidebarOpen(false)}
        user={user}
        searchQuery={searchQuery}
        isLoadingSessions={!rawSessions && !!userId}
      />

      <div className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden">
        <AppNavbar
          sidebarMode={sidebarMode}
          onToggleSidebar={toggleSidebar}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          showSearch={!!searchInputRef}
          searchInputRef={searchInputRef ?? undefined}
          searchPlaceholder="Search  ⌘K"
          backHref={backHref}
          user={user}
          onLogout={logout}
        />
        <UsageWarning />
        {children}
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppLoadingScreen />}>
      <AppLayoutInner>{children}</AppLayoutInner>
    </Suspense>
  );
}

import { create } from "zustand";
import type { RefObject } from "react";
import type { IntegrationProvider, KBDocument } from "@/types/chat";

const SIDEBAR_WIDTH_KEY = "wl_sidebar_width";
const SIDEBAR_MODE_KEY  = "wl_sidebar_mode";
const DEFAULT_SIDEBAR_WIDTH = 240;
const MIN_SIDEBAR_WIDTH = 180;
const MAX_SIDEBAR_WIDTH = 480;

export type SidebarMode = "open" | "rail";

function getInitialSidebarWidth(): number {
  if (typeof window === "undefined") return DEFAULT_SIDEBAR_WIDTH;
  const stored = parseInt(localStorage.getItem(SIDEBAR_WIDTH_KEY) ?? "", 10);
  if (!isNaN(stored) && stored >= MIN_SIDEBAR_WIDTH && stored <= MAX_SIDEBAR_WIDTH) return stored;
  return DEFAULT_SIDEBAR_WIDTH;
}

function getInitialSidebarMode(): SidebarMode {
  if (typeof window === "undefined") return "open";
  const stored = localStorage.getItem(SIDEBAR_MODE_KEY);
  return stored === "rail" ? "rail" : "open";
}

export { MIN_SIDEBAR_WIDTH, MAX_SIDEBAR_WIDTH };

interface ShellStore {
  sidebarMode: SidebarMode;
  /** kept for mobile overlay — true when sidebar drawer is visible on mobile */
  sidebarOpen: boolean;
  sidebarWidth: number;
  searchQuery: string;
  // Chat page writes these on mount, clears on unmount.
  // Non-chat pages leave them null — sidebar hides KB/plugins buttons.
  onOpenKB: (() => void) | null;
  onOpenPlugins: (() => void) | null;
  onSendMessage: ((text: string, transportText?: string) => void) | null;
  // Search input ref forwarded from chat page's useKeyboardShortcuts
  searchInputRef: RefObject<HTMLInputElement | null> | null;
  // RightPanel data — pushed by ChatPage, consumed by chat/layout.tsx
  connectedPlugins: Set<IntegrationProvider>;
  kbDocs: KBDocument[];
  streamingSessionId: string | null;

  setSidebarMode: (mode: SidebarMode) => void;
  toggleSidebar: () => void;
  /** mobile only — open/close the overlay drawer */
  setSidebarOpen: (open: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setSearchQuery: (q: string) => void;
  setChatCallbacks: (onOpenKB: () => void, onOpenPlugins: () => void, onSendMessage: (text: string, transportText?: string) => void, searchInputRef: RefObject<HTMLInputElement | null>) => void;
  clearChatCallbacks: () => void;
  setConnectedPlugins: (plugins: Set<IntegrationProvider>) => void;
  setKbDocs: (docs: KBDocument[]) => void;
  setStreamingSessionId: (id: string | null) => void;
}

export const useShellStore = create<ShellStore>((set) => ({
  sidebarMode: getInitialSidebarMode(),
  sidebarOpen: true,
  sidebarWidth: getInitialSidebarWidth(),
  searchQuery: "",
  onOpenKB: null,
  onOpenPlugins: null,
  onSendMessage: null,
  searchInputRef: null,
  connectedPlugins: new Set(),
  kbDocs: [],
  streamingSessionId: null,

  setSidebarMode: (mode) => {
    localStorage.setItem(SIDEBAR_MODE_KEY, mode);
    set({ sidebarMode: mode });
  },
  toggleSidebar: () => set((s) => {
    const next: SidebarMode = s.sidebarMode === "open" ? "rail" : "open";
    localStorage.setItem(SIDEBAR_MODE_KEY, next);
    return { sidebarMode: next };
  }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setSidebarWidth: (width) => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
    set({ sidebarWidth: width });
  },
  setSearchQuery: (q) => set({ searchQuery: q }),
  setChatCallbacks: (onOpenKB, onOpenPlugins, onSendMessage, searchInputRef) => set({ onOpenKB, onOpenPlugins, onSendMessage, searchInputRef }),
  // Only clear overlay callbacks + searchInputRef on ChatPage unmount.
  // onSendMessage, connectedPlugins, kbDocs are intentionally kept so
  // RightPanel (in chat/layout.tsx) doesn't flash stale/empty state
  // between session switches. They are overwritten by the next setChatCallbacks.
  clearChatCallbacks: () => set({ onOpenKB: null, onOpenPlugins: null, searchInputRef: null }),
  setConnectedPlugins: (plugins) => set({ connectedPlugins: plugins }),
  setKbDocs: (docs) => set({ kbDocs: docs }),
  setStreamingSessionId: (id) => set({ streamingSessionId: id }),
}));

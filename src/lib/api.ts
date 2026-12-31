import type { ChatStreamEvent, KBDocument, User, AuthTokens } from "@/types/chat";
import type { MemorySettingsResponse, MemoryWrite, SavedMemory } from "@/types/memory";
import { dispatchAppEvent } from "@/lib/events";

// Normalize: strip a trailing /api so that endpoint paths like /api/session/...
// are never doubled to /api/api/session/... when the env var includes the prefix.
const _rawBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
export const BASE_URL = _rawBase.replace(/\/api\/?$/, "");

// ── Token storage ─────────────────────────────────────────────────────────────

// Tokens are stored in HttpOnly cookies set by the backend.
// The frontend never reads or writes token values directly.
const USER_ID_KEY = "wl_user_id";

// No-op stubs kept for call-site compatibility; tokens live in HttpOnly cookies.
export function getAccessToken(): string | null { return null; }
export function getRefreshToken(): string | null { return null; }

export function getUserId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(USER_ID_KEY);
}

// Only persist the non-sensitive user_id for UI use.
export function saveTokens(tokens: AuthTokens): void {
  if (tokens.user?.user_id && typeof window !== "undefined") {
    localStorage.setItem(USER_ID_KEY, tokens.user.user_id);
  }
}

export function clearTokens(): void {
  if (typeof window !== "undefined") localStorage.removeItem(USER_ID_KEY);
}

// ── Authenticated fetch helper ────────────────────────────────────────────────

function apiError(err: Record<string, unknown>, fallback: string): string {
  const d = err.detail ?? err.message;
  if (Array.isArray(d)) {
    const msg = d.map((x) => (x && typeof x === "object" && "msg" in x ? String((x as { msg: unknown }).msg) : String(x))).join("; ");
    return msg || fallback;
  }
  if (d == null || typeof d === "object") return fallback;
  return String(d);
}

async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE_URL}/api/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) return false;
    const tokens: AuthTokens = await res.json();
    saveTokens(tokens);
    return true;
  } catch {
    return false;
  }
}

// Single-flight refresh: concurrent 401s share one refresh attempt.
// The promise is cleared after resolution so the next genuine 401 retries.
let _refreshPromise: Promise<boolean> | null = null;
function singleFlightRefresh(): Promise<boolean> {
  if (!_refreshPromise) {
    _refreshPromise = tryRefresh().finally(() => { _refreshPromise = null; });
  }
  return _refreshPromise;
}

// Shared 401 → singleFlightRefresh → retry logic used by both authFetch and streamChat.
async function withTokenRefresh(makeRequest: () => Promise<Response>): Promise<Response> {
  const res = await makeRequest();
  if (res.status !== 401) return res;
  const refreshed = await singleFlightRefresh();
  if (refreshed) return makeRequest();
  clearTokens();
  return res; // caller decides what to do with a 401
}

// Endpoints where a 401-after-refresh means the session is truly gone.
// Peripheral endpoints (integrations/status, etc.) returning 401 should NOT
// trigger a global sign-out — they may have their own auth issues.
const AUTH_SENSITIVE_PATHS = ["/api/profile", "/api/session", "/api/chat", "/api/rag", "/api/organizations", "/api/rbac", "/api/memory"];

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const makeRequest = () =>
    fetch(input, { ...init, credentials: "include" });

  const res = await withTokenRefresh(makeRequest);
  if (res.status === 401) {
    clearTokens();
    // Only fire session-expired for core endpoints when a real session existed.
    const isSensitive = AUTH_SENSITIVE_PATHS.some((p) => input.includes(p));
    // wl_auth=1 is a non-HttpOnly sentinel cookie set by _set_auth_cookies() in
    // rest_api/package/app/api/auth.py alongside the HttpOnly access token.
    // It has the same max_age as the access token and is cleared on logout.
    // Its sole purpose is to let the frontend distinguish a genuine session
    // expiry (cookie present but 401 returned) from an unauthenticated request
    // (cookie never set), without exposing the token value to JavaScript.
    if (isSensitive && typeof window !== "undefined" && document.cookie.includes("wl_auth=1")) {
      dispatchAppEvent("wl:auth:expired", undefined);
    }
  }
  return res;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function logout(refreshToken?: string): Promise<void> {
  await authFetch(`${BASE_URL}/api/auth/logout`, {
    method: "POST",
    ...(refreshToken ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: refreshToken }) } : {}),
  }).catch(() => {});
  clearTokens();
}

export async function fetchTermsVersion(): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/terms-version`, { credentials: "include" });
  if (!res.ok) throw new Error("Could not load the current Terms & Conditions version.");
  const data = await res.json();
  const version = typeof data?.terms_version === "string" ? data.terms_version.trim() : "";
  if (!version) throw new Error("The current Terms & Conditions version is unavailable.");
  return version;
}

export async function register(
  email: string,
  displayName: string,
  password: string,
  termsAccepted: boolean,
  termsVersion: string,
  organizationName?: string,
  inviteToken?: string,
  captchaToken?: string,
): Promise<AuthTokens> {
  const res = await fetch(`${BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      display_name: displayName,
      password,
      terms_accepted: termsAccepted,
      terms_version: termsVersion,
      ...(organizationName ? { organization_name: organizationName } : {}),
      ...(inviteToken ? { invite_token: inviteToken } : {}),
      ...(captchaToken ? { captcha_token: captchaToken } : {}),
    }),
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Registration failed" }));
    if (res.status === 503) throw new Error(err.message ?? "Session storage is temporarily unavailable. Please try again.");
    throw new Error(apiError(err, `HTTP ${res.status}`));
  }
  return res.json();
}

export async function login(email: string, password: string, captchaToken?: string): Promise<AuthTokens> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, ...(captchaToken ? { captcha_token: captchaToken } : {}) }),
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Invalid email or password" }));
    if (res.status === 503) throw new Error(err.message ?? "Session storage is temporarily unavailable. Please try again.");
    throw new Error(apiError(err, `HTTP ${res.status}`));
  }
  return res.json();
}

export async function getMe(): Promise<User> {
  const res = await authFetch(`${BASE_URL}/api/profile`);
  if (!res.ok) throw new Error("Failed to fetch profile");
  const raw = await res.json();
  return {
    ...raw,
    role: String(raw?.role ?? "MEMBER").trim().toUpperCase() as User["role"],
  } as User;
}

export async function updateProfile(
  displayName?: string,
  avatarUrl?: string
): Promise<User> {
  const res = await authFetch(`${BASE_URL}/api/profile`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ display_name: displayName, avatar_url: avatarUrl }),
  });
  if (!res.ok) throw new Error("Failed to update profile");
  return res.json();
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const res = await authFetch(`${BASE_URL}/api/profile/password`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to change password" }));
    throw new Error(apiError(err, `HTTP ${res.status}`));
  }
}

// ── Chat ──────────────────────────────────────────────────────────────────────

export async function createSession(): Promise<string> {
  const res = await authFetch(`${BASE_URL}/api/session`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to create session");
  const data = await res.json();
  return data.session_id as string;
}

function clientTimezoneHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return timezone ? { "X-User-Timezone": timezone } : {};
  } catch {
    return {};
  }
}

export async function* streamChat(
  sessionId: string,
  message: string,
  signal: AbortSignal,
  displayMessage?: string,
): AsyncGenerator<ChatStreamEvent> {
  const makeRequest = (): Promise<Response> => {
    return fetch(`${BASE_URL}/api/chat/stream`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...clientTimezoneHeaders() },
      body: JSON.stringify({
        session_id: sessionId,
        message,
        display_message: displayMessage || undefined,
      }),
      signal,
      credentials: "include",
    });
  };

  let res = await withTokenRefresh(makeRequest);
  if (res.status === 401) {
    clearTokens();
    throw new Error("Your session has expired. Please sign in again.");
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: "Unable to connect to the chat service." }));
    const messageText = String(err.message ?? err.error ?? `HTTP ${res.status}`);
    if (res.status === 413) throw new Error("This request is too large.");
    if (res.status >= 500) throw new Error("The chat service is temporarily unavailable. Please try again.");
    throw new Error(messageText);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error("The chat service returned no response stream.");

  const decoder = new TextDecoder();
  let buffer = "";
  let receivedDone = false;

  const parseEvent = (raw: string): ChatStreamEvent | null => {
    let eventType = "message";
    const dataLines: string[] = [];
    for (const line of raw.replace(/\r/g, "").split("\n")) {
      if (line.startsWith("event:")) eventType = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
    }
    const payloadText = dataLines.join("\n");
    if (!payloadText && eventType !== "done") return null;

    if (eventType === "message" && payloadText) {
      if (payloadText === "[DONE]") return { type: "done", data: {} };
      if (payloadText.startsWith("__STATUS__:")) return { type: "status", data: { message: payloadText.slice(11) } };
      if (payloadText.startsWith("__DOCUMENT_SELECTOR__")) {
        try {
          const parsed = JSON.parse(payloadText.slice("__DOCUMENT_SELECTOR__".length));
          const data = Array.isArray(parsed)
            ? { documents: parsed }
            : parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
          return { type: "document_selector", data };
        } catch {
          return { type: "error", data: { message: "Unable to load document choices." } };
        }
      }
      return { type: "token", data: { text: payloadText } };
    }

    let data: Record<string, unknown> = {};
    if (payloadText) {
      try {
        const parsed = JSON.parse(payloadText);
        data = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : { value: parsed };
      } catch {
        data = { text: payloadText };
      }
    }
    if (["status", "token", "replace", "document_selector", "error", "done", "activity", "source_discovered", "verification_complete", "approval_required", "approval_result"].includes(eventType)) {
      return { type: eventType as ChatStreamEvent["type"], data };
    }
    return null;
  };

  try {
    while (true) {
      if (signal.aborted) break;
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.indexOf("\n\n");
      while (boundary >= 0) {
        const raw = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const parsed = parseEvent(raw);
        if (parsed) {
          if (parsed.type === "done") receivedDone = true;
          yield parsed;
          if (receivedDone) return;
        }
        boundary = buffer.indexOf("\n\n");
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      const parsed = parseEvent(buffer);
      if (parsed) {
        if (parsed.type === "done") receivedDone = true;
        yield parsed;
      }
    }
    if (!receivedDone && !signal.aborted) {
      throw new Error("The response stream ended unexpectedly. Please try again.");
    }
  } finally {
    reader.releaseLock();
  }
}

export interface HistoryPage {
  messages?: unknown[];
  /** Present only when the request used `limit`: older messages exist. */
  has_more?: boolean;
  /** Pass as `beforeId` to fetch the next (older) page. */
  next_before_id?: number | null;
}

export type HistoryResponse = HistoryPage & { response?: HistoryPage };

/**
 * Fetch a conversation's history. Without options the server returns everything (old
 * behaviour). With `limit` it returns the newest `limit` messages; add `beforeId` to
 * page backwards through older ones.
 */
export async function fetchHistory(
  sessionId: string,
  options?: { limit?: number; beforeId?: number | null },
): Promise<HistoryResponse> {
  const params = new URLSearchParams();
  if (options?.limit) params.set("limit", String(options.limit));
  if (options?.beforeId) params.set("before_id", String(options.beforeId));
  const query = params.toString();
  const res = await authFetch(`${BASE_URL}/api/session/${sessionId}/history${query ? `?${query}` : ""}`);
  if (!res.ok) throw new Error("Failed to fetch history");
  return res.json();
}

export async function deleteSession(sessionId: string): Promise<void> {
  const res = await authFetch(`${BASE_URL}/api/session/${sessionId}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error("Failed to delete session");
}

export async function fetchSessions(): Promise<Array<{ session_id: string; title: string; updated_at: string }>> {
  const res = await authFetch(`${BASE_URL}/api/session/sessions`);
  if (!res.ok) throw new Error(`Failed to fetch sessions (HTTP ${res.status})`);
  const data = await res.json();
  return Array.isArray(data) ? data : (data?.sessions ?? data?.response ?? []);
}

export async function renameSessionTitle(sessionId: string, title: string): Promise<void> {
  const res = await authFetch(`${BASE_URL}/api/session/${sessionId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  if (!res.ok) throw new Error(`Failed to rename session (HTTP ${res.status})`);
}

// ── Saved user memory ─────────────────────────────────────────────────────────

async function memoryRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authFetch(`${BASE_URL}/api/memory${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(apiError(body as Record<string, unknown>, `Memory request failed (HTTP ${res.status})`));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function fetchMemories(): Promise<MemorySettingsResponse> {
  return memoryRequest<MemorySettingsResponse>("");
}

export function addMemory(value: MemoryWrite): Promise<SavedMemory> {
  return memoryRequest<SavedMemory>("", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value),
  });
}

export function updateMemory(memoryId: number, value: MemoryWrite): Promise<SavedMemory> {
  return memoryRequest<SavedMemory>(`/${memoryId}`, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value),
  });
}

export async function deleteMemory(memoryId: number): Promise<void> {
  await memoryRequest<{ deleted_id: number }>(`/${memoryId}`, { method: "DELETE" });
}

export async function clearMemories(): Promise<number> {
  const result = await memoryRequest<{ deleted_count: number }>("", { method: "DELETE" });
  return Number(result.deleted_count || 0);
}

export async function setMemoryEnabled(enabled: boolean): Promise<boolean> {
  const result = await memoryRequest<{ memory_enabled: boolean }>("/enabled", {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled }),
  });
  return Boolean(result.memory_enabled);
}

// ── Knowledge Base (RAG) ──────────────────────────────────────────────────────

export async function fetchDocuments(limit = 200, offset = 0): Promise<KBDocument[]> {
  const res = await authFetch(`${BASE_URL}/api/rag/documents?limit=${limit}&offset=${offset}`);
  if (!res.ok) throw new Error("Failed to fetch documents");
  const data = await res.json();
  return Array.isArray(data) ? data : (data?.documents ?? data?.response ?? []);
}

export async function ingestText(text: string, source: string): Promise<KBDocument> {
  const res = await authFetch(`${BASE_URL}/api/rag/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, source }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 409) throw new Error("This document already exists in the knowledge base.");
    throw new Error(err.message ?? err.detail ?? `Upload failed (HTTP ${res.status})`);
  }
  return res.json();
}

export async function ingestFile(file: File): Promise<KBDocument> {
  const cleanSource = file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const form = new FormData();
  form.append("file", file);
  form.append("source", cleanSource || file.name);
  const res = await authFetch(`${BASE_URL}/api/rag/ingest/file`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 409) throw new Error("This file is already in the knowledge base.");
    if (res.status === 413) throw new Error(err.message ?? "File is too large.");
    if (res.status === 400) throw new Error(err.message ?? "Invalid file.");
    throw new Error(err.message ?? err.detail ?? `Upload failed (HTTP ${res.status})`);
  }
  return res.json();
}

export async function deleteDocument(docId: string): Promise<void> {
  const res = await authFetch(`${BASE_URL}/api/rag/document/${docId}`, { method: "DELETE" });
  // 200 (deleted or already gone) and 404 are both success for the caller.
  if (!res.ok && res.status !== 404) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? err.detail ?? `Delete failed (HTTP ${res.status})`);
  }
}

export interface DocumentViewLink {
  url: string;
  disposition: "inline" | "attachment";
  filename: string;
  mime_type?: string;
  expires_in?: number;
}

const INLINE_DOCUMENT_EXTENSIONS = new Set([
  "pdf", "png", "jpg", "jpeg", "gif", "webp", "txt", "md", "csv", "tsv",
]);

export async function getDocumentViewUrl(docId: string): Promise<DocumentViewLink> {
  const res = await authFetch(`${BASE_URL}/api/rag/document/${encodeURIComponent(docId)}/view-url`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    throw new Error(String(data.message ?? data.detail ?? `Could not open document (HTTP ${res.status})`));
  }
  const filename = String(data.filename ?? "document");
  const extension = filename.split(".").pop()?.toLowerCase() ?? "";
  const disposition = data.disposition === "inline" || data.disposition === "attachment"
    ? data.disposition
    : (INLINE_DOCUMENT_EXTENSIONS.has(extension) ? "inline" : "attachment");
  return {
    url: String(data.url),
    disposition,
    filename,
    mime_type: data.mime_type ? String(data.mime_type) : undefined,
    expires_in: Number.isFinite(Number(data.expires_in)) ? Number(data.expires_in) : undefined,
  };
}

export async function publishDocument(docId: string, published = true): Promise<KBDocument> {
  const res = await authFetch(`${BASE_URL}/api/rag/document/${encodeURIComponent(docId)}/publish?published=${published ? "true" : "false"}`, {
    method: "POST",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(String(data.message ?? data.detail ?? `Publish failed (HTTP ${res.status})`));
  }
  return data as KBDocument;
}

export type RbacScopeType = "platform" | "organization" | "team" | "resource";
export type DocumentVisibility = "private" | "team" | "organization" | "public";

export interface PermissionGrant {
  key: string;
  scope_type: RbacScopeType;
  description?: string;
}

export interface RbacRole {
  id: number;
  key: string;
  name: string;
  description: string | null;
  scope_type: "platform" | "organization";
  authority_level: number;
  is_system: boolean;
  is_active: boolean;
  can_assign_organization?: boolean;
  can_assign_scope?: boolean;
  can_update?: boolean;
  permissions: PermissionGrant[];
}

export interface RbacPermission {
  key: string;
  resource: string;
  action: string;
  description: string;
  grantable_scopes: Array<"organization" | "team" | "resource">;
}

export interface AuthorizationAssignment {
  assignment_id: number;
  assignment_scope_type: RbacScopeType;
  assignment_scope_id: string;
  role_key: string;
  role_name: string;
  authority_level: number;
  permissions: PermissionGrant[];
}

export interface AuthorizationSnapshot {
  user_id: string;
  tenant_id: string;
  assignments: AuthorizationAssignment[];
  direct_grants?: Array<PermissionGrant & { scope_id: string }>;
}

export interface PermissionRequestOption {
  permission_key: string;
  description: string;
  resource: string;
  action: string;
  scope_type: "organization" | "team";
  scope_id: string;
  scope_name: string;
}

export interface PermissionAccessRequest {
  request_id: number;
  permission_key: string;
  description: string;
  scope_type: "organization" | "team";
  scope_id: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  requested_at: string;
  decided_at: string | null;
}

export interface OrganizationActivityEvent {
  event_id: number;
  actor_name: string;
  action: string;
  resource_type: string;
  resource_name: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface PendingPermissionAccessRequest {
  request_id: number;
  user_id: string;
  requester_name: string;
  permission_key: string;
  description: string;
  scope_type: "organization" | "team";
  scope_id: string;
  reason: string;
  requested_at: string;
}

export interface RbacTeam {
  team_id: string;
  name: string;
  slug: string;
  description: string | null;
  is_creator?: boolean;
  created_at?: string;
}

export interface TeamMember {
  user_id: string;
  email: string;
  display_name: string;
  joined_at: string;
  roles?: Array<{ role_id: number; role_key: string; role_name: string; authority_level: number }>;
}

export interface TeamMembershipRequest {
  request_id: number;
  user_id: string;
  display_name: string;
  requested_at: string;
}

export type TeamEligibleMember = Pick<TeamMember, "user_id" | "email" | "display_name">;

export interface PlatformOrganization {
  tenant_id: string;
  name: string;
  slug: string;
  owner_user_id: string | null;
  is_active: boolean;
  created_at: string;
}

export interface PlatformOrganizationMember {
  user_id: string;
  email: string;
  display_name: string;
  legacy_role: string;
  membership_role: string;
  is_active: boolean;
  is_owner: boolean;
  rbac_roles?: Array<{ role_id: number; key: string; name: string; authority_level: number }>;
}

export interface PlatformRoleAssignment {
  assignment_id: number;
  user_id: string;
  email: string;
  display_name: string;
  role_id: number;
  role_key: string;
  role_name: string;
  authority_level: number;
}

async function rbacRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authFetch(`${BASE_URL}/api/rbac${path}`, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(apiError(body as Record<string, unknown>, `Access control request failed (HTTP ${res.status})`));
  return body as T;
}

const jsonRequest = (method: string, value: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(value),
});

export function fetchMyAuthorization(): Promise<AuthorizationSnapshot> {
  return rbacRequest<AuthorizationSnapshot>("/me");
}

export function fetchPermissionRequestOptions(): Promise<PermissionRequestOption[]> {
  return rbacRequest<PermissionRequestOption[]>("/me/access-requests/options");
}

export function fetchMyPermissionAccessRequests(): Promise<PermissionAccessRequest[]> {
  return rbacRequest<PermissionAccessRequest[]>("/me/access-requests");
}

export function createPermissionAccessRequest(value: Pick<PermissionRequestOption, "permission_key" | "scope_type" | "scope_id"> & { reason: string }): Promise<{ request_id: number; status: string }> {
  return rbacRequest("/me/access-requests", jsonRequest("POST", value));
}

export function fetchOrganizationActivity(): Promise<{ events: OrganizationActivityEvent[]; pending_requests: PendingPermissionAccessRequest[] }> {
  return rbacRequest("/activity");
}

export function resolvePermissionAccessRequest(requestId: number, decision: "approve" | "reject"): Promise<{ request_id: number; status: string }> {
  return rbacRequest(`/access-requests/${requestId}/resolve`, jsonRequest("POST", { decision }));
}

export function fetchRbacRoles(scope?: { scope_type?: "organization" | "team"; scope_id?: string }): Promise<RbacRole[]> {
  const query = new URLSearchParams();
  if (scope?.scope_type) query.set("scope_type", scope.scope_type);
  if (scope?.scope_id) query.set("scope_id", scope.scope_id);
  const search = query.toString();
  return rbacRequest<RbacRole[]>(`/roles${search ? `?${search}` : ""}`);
}

export function fetchRbacPermissions(): Promise<RbacPermission[]> {
  return rbacRequest<RbacPermission[]>("/permissions");
}

export function registerRbacPermission(value: { resource: string; action: string; description?: string }): Promise<RbacPermission> {
  return rbacRequest<RbacPermission>("/permissions", jsonRequest("POST", value));
}

export function createRbacRole(value: { key: string; name: string; description?: string; authority_level: number; permissions: PermissionGrant[] }): Promise<RbacRole> {
  return rbacRequest<RbacRole>("/roles", jsonRequest("POST", value));
}

export function updateRbacRole(roleId: number, value: Partial<Pick<RbacRole, "name" | "description" | "authority_level" | "permissions">>): Promise<RbacRole> {
  return rbacRequest<RbacRole>(`/roles/${roleId}`, jsonRequest("PUT", value));
}

export function deactivateRbacRole(roleId: number): Promise<{ role_id: number; is_active: false }> {
  return rbacRequest(`/roles/${roleId}`, { method: "DELETE" });
}

export function assignRbacRole(value: { target_user_id: string; role_id: number; scope_type: "organization" | "team" | "resource"; scope_id?: string }): Promise<{ assignment_id: number }> {
  return rbacRequest("/assignments", jsonRequest("POST", value));
}

export function revokeRbacRole(value: { target_user_id: string; role_id: number; scope_type: "organization" | "team" | "resource"; scope_id?: string }): Promise<{ revoked: boolean }> {
  return rbacRequest("/assignments", jsonRequest("DELETE", value));
}

export function fetchTeams(): Promise<RbacTeam[]> {
  return rbacRequest<RbacTeam[]>("/teams");
}

export function createTeam(name: string, description?: string): Promise<RbacTeam> {
  return rbacRequest("/teams", jsonRequest("POST", { name, description }));
}

export function updateTeam(teamId: string, name: string, description?: string): Promise<RbacTeam> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}`, jsonRequest("PUT", { name, description }));
}

export function deactivateTeam(teamId: string): Promise<{ team_id: string; deleted: boolean }> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}`, { method: "DELETE" });
}

export function fetchTeamMembers(teamId: string): Promise<TeamMember[]> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}/members`);
}

export function fetchTeamEligibleMembers(teamId: string): Promise<TeamEligibleMember[]> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}/eligible-members`);
}

export function addTeamMember(teamId: string, targetUserId: string): Promise<{ team_id: string; user_id: string; role_id: number | null; role_key: string | null }> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}/members`, jsonRequest("POST", { target_user_id: targetUserId }));
}

export function removeTeamMember(teamId: string, userId: string): Promise<{ removed: boolean }> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
}

export function fetchTeamMembershipRequests(teamId: string): Promise<TeamMembershipRequest[]> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}/membership-requests`);
}

export function resolveTeamMembershipRequest(teamId: string, requestId: number, decision: "approve" | "reject"): Promise<{ status: string }> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}/membership-requests/${requestId}/${decision}`, { method: "POST" });
}

export function requestTeamMembership(teamId: string): Promise<{ status: string }> {
  return rbacRequest(`/teams/${encodeURIComponent(teamId)}/membership-requests`, { method: "POST" });
}

export function setDocumentVisibility(docId: string, value: {
  visibility: DocumentVisibility;
  team_ids?: string[];
  user_ids?: string[];
  permission_key?: "documents.view" | "documents.update" | "documents.delete";
}): Promise<KBDocument> {
  return authFetch(`${BASE_URL}/api/rag/document/${encodeURIComponent(docId)}/visibility`, jsonRequest("PUT", value))
    .then(async (res) => {
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiError(body as Record<string, unknown>, `Visibility update failed (HTTP ${res.status})`));
      return body as KBDocument;
    });
}

export interface DocumentVisibilityDetails {
  doc_id: string;
  visibility: DocumentVisibility;
  team_ids: string[];
  user_ids: string[];
  permission_key: "documents.view" | "documents.update" | "documents.delete";
}

export function fetchDocumentVisibility(docId: string): Promise<DocumentVisibilityDetails> {
  return authFetch(`${BASE_URL}/api/rag/document/${encodeURIComponent(docId)}/visibility`).then(async (res) => {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(apiError(body as Record<string, unknown>, `Visibility access failed (HTTP ${res.status})`));
    return body as DocumentVisibilityDetails;
  });
}

export function fetchPlatformOrganizations(): Promise<PlatformOrganization[]> {
  return rbacRequest("/platform/organizations");
}

export function fetchPlatformRoles(): Promise<RbacRole[]> {
  return rbacRequest("/platform/roles");
}

export function fetchPlatformAssignments(): Promise<PlatformRoleAssignment[]> {
  return rbacRequest("/platform/assignments");
}

export function assignPlatformSystemRole(targetUserEmail: string, roleId: number): Promise<{ assignment_id: number; role_key: string }> {
  return rbacRequest("/platform/assignments", jsonRequest("POST", { target_user_email: targetUserEmail, role_id: roleId }));
}

export function revokePlatformSystemRole(targetUserEmail: string, roleId: number): Promise<{ revoked: boolean }> {
  return rbacRequest("/platform/assignments", jsonRequest("DELETE", { target_user_email: targetUserEmail, role_id: roleId }));
}

export function createPlatformOrganization(name: string, ownerEmail: string): Promise<{ tenant_id: string; name: string; slug: string; is_active: boolean; owner_invitation: { email: string; expires_at: string; invite_token: string } }> {
  return rbacRequest("/platform/organizations", jsonRequest("POST", { name, owner_email: ownerEmail }));
}

export function updatePlatformOrganization(organizationId: string, value: { name?: string; is_active?: boolean }): Promise<PlatformOrganization> {
  return rbacRequest(`/platform/organizations/${encodeURIComponent(organizationId)}`, jsonRequest("PUT", value));
}

export function fetchPlatformOrganizationMembers(organizationId: string): Promise<PlatformOrganizationMember[]> {
  return rbacRequest(`/platform/organizations/${encodeURIComponent(organizationId)}/members`);
}

export function fetchPlatformOrganizationRoles(organizationId: string): Promise<RbacRole[]> {
  return rbacRequest(`/platform/organizations/${encodeURIComponent(organizationId)}/roles`);
}

export function transferPlatformOrganizationOwner(organizationId: string, ownerUserId: string): Promise<{ owner_user_id: string }> {
  return rbacRequest(`/platform/organizations/${encodeURIComponent(organizationId)}/owner`, jsonRequest("PUT", { owner_user_id: ownerUserId }));
}

export function platformAssignRole(organizationId: string, value: { target_user_id: string; role_id: number; scope_type: "organization" | "team" | "resource"; scope_id?: string }): Promise<{ assignment_id: number }> {
  return rbacRequest(`/platform/organizations/${encodeURIComponent(organizationId)}/assignments`, jsonRequest("POST", value));
}

export function platformRevokeRole(organizationId: string, value: { target_user_id: string; role_id: number; scope_type: "organization" | "team" | "resource"; scope_id?: string }): Promise<{ revoked: boolean }> {
  return rbacRequest(`/platform/organizations/${encodeURIComponent(organizationId)}/assignments`, jsonRequest("DELETE", value));
}

export function grantPlatformRolePermissions(roleId: number, permissions: PermissionGrant[]): Promise<{ role_id: number; granted: string[] }> {
  return rbacRequest(`/platform/roles/${roleId}/permissions`, jsonRequest("POST", { permissions }));
}

export function revokePlatformRolePermissions(roleId: number, permissions: PermissionGrant[]): Promise<{ role_id: number; revoked: string[] }> {
  return rbacRequest(`/platform/roles/${roleId}/permissions`, jsonRequest("DELETE", { permissions }));
}

// ── Organization workspace and membership ────────────────────────────────────

export interface OrganizationSummary {
  tenant_id: string;
  name: string;
  slug: string;
  owner_user_id: string | null;
  membership_role: string;
  member_count: number;
  created_at: string;
}

export interface OrganizationMember {
  user_id: string;
  email: string;
  display_name: string;
  role: "ADMIN" | "MEMBER" | "VIEWER";
  is_active: boolean;
  joined_at: string;
  is_owner: boolean;
  rbac_roles?: Array<{ role_id: number; key: string; name: string; authority_level: number }>;
}

export interface OrganizationInvitation {
  invitation_id: number;
  email: string;
  role: string;
  role_id: number | null;
  expires_at: string;
  created_at: string;
}

export type OrganizationAnalyticsRange = "7d" | "30d" | "90d" | "all";

export interface OrganizationTokenUsageSummary {
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cached_tokens: number;
  model_calls: number;
  chat_turns: number;
  members_with_usage: number;
  usage_unavailable_calls: number;
  usage_partial_calls: number;
  usage_data_completeness: "complete" | "incomplete" | "no_data";
}

export interface OrganizationTokenUsageAnalytics {
  organisation: { tenant_id: string; name: string };
  range: OrganizationAnalyticsRange;
  tracking_started_at: string | null;
  all_time: OrganizationTokenUsageSummary;
  selected_period: OrganizationTokenUsageSummary;
  time_series: Array<{ date: string; input_tokens: number; output_tokens: number; total_tokens: number; model_calls: number }>;
  members: Array<{ user_id: string; member_name: string; input_tokens: number; output_tokens: number; total_tokens: number; model_calls: number }>;
  models: Array<{ provider: string; model: string; input_tokens: number; output_tokens: number; total_tokens: number; model_calls: number }>;
}

async function organizationRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authFetch(`${BASE_URL}/api/organizations${path}`, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(apiError(body as Record<string, unknown>, `HTTP ${res.status}`));
  return body as T;
}

export function fetchOrganization(): Promise<OrganizationSummary> {
  return organizationRequest<OrganizationSummary>("/me");
}

export function transferOrganizationOwnership(targetUserId: string): Promise<{ tenant_id: string; owner_user_id: string }> {
  return organizationRequest<{ tenant_id: string; owner_user_id: string }>("/owner", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ target_user_id: targetUserId }),
  });
}

export function closeOrganization(): Promise<{ tenant_id: string; is_active: false }> {
  return organizationRequest<{ tenant_id: string; is_active: false }>("/close", { method: "POST" });
}

export async function deleteMyAccount(currentPassword: string): Promise<void> {
  const res = await authFetch(`${BASE_URL}/api/profile`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ current_password: currentPassword, confirmation: "DELETE" }),
  });
  if (res.status === 204) return;
  const body = await res.json().catch(() => ({}));
  throw new Error(apiError(body as Record<string, unknown>, `HTTP ${res.status}`));
}

export function fetchOrganizationTokenUsage(range: OrganizationAnalyticsRange): Promise<OrganizationTokenUsageAnalytics> {
  return organizationRequest<OrganizationTokenUsageAnalytics>(`/analytics/token-usage?range=${encodeURIComponent(range)}`);
}

export function fetchOrganizationMembers(): Promise<OrganizationMember[]> {
  return organizationRequest<OrganizationMember[]>("/members");
}

export function fetchOrganizationInvitations(): Promise<OrganizationInvitation[]> {
  return organizationRequest<OrganizationInvitation[]>("/invitations");
}

export function inviteOrganizationMember(email: string, roleId: number) {
  return organizationRequest<OrganizationInvitation & { invite_token: string }>("/invitations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, role_id: roleId }),
  });
}

export function updateOrganizationMemberRole(userId: string, roleId: number) {
  return organizationRequest<{ user_id: string; role: string; auth_version: number }>(`/members/${encodeURIComponent(userId)}/role`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role_id: roleId }),
  });
}

export function reissueOrganizationInvitation(invitationId: number) {
  return organizationRequest<OrganizationInvitation & { invite_token: string }>(
    `/invitations/${encodeURIComponent(invitationId)}/reissue`,
    { method: "POST" },
  );
}

export async function removeOrganizationMember(userId: string): Promise<void> {
  const res = await authFetch(`${BASE_URL}/api/organizations/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
  if (res.status === 204) return;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(apiError(body as Record<string, unknown>, `HTTP ${res.status}`));
}

// ── Jira workspace selection ──────────────────────────────────────────────────

export interface JiraWorkspace {
  cloud_id: string;
  name: string;
  url: string;
}

export interface JiraWorkspaceList {
  workspaces: JiraWorkspace[];
  selected_cloud_id: string | null;
}

export async function fetchJiraWorkspaces(): Promise<JiraWorkspaceList> {
  const res = await authFetch(`${BASE_URL}/api/integrations/jira/workspaces`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(apiError(body as Record<string, unknown>, `HTTP ${res.status}`));
  return body as JiraWorkspaceList;
}

export async function selectJiraWorkspace(cloudId: string): Promise<{
  connected: boolean;
  selected_cloud_id: string;
  workspace_name: string;
  workspace_url: string;
}> {
  const res = await authFetch(`${BASE_URL}/api/integrations/jira/workspace`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cloud_id: cloudId }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(apiError(body as Record<string, unknown>, `HTTP ${res.status}`));
  return body;
}

// ── Integrations ──────────────────────────────────────────────────────────────

export async function oauthUrl(provider: string): Promise<string> {
  const res = await authFetch(`${BASE_URL}/api/auth/oauth-code`);
  if (!res.ok) throw new Error("Failed to get OAuth code");
  const data = await res.json();
  const code = data.message as string;
  return `${BASE_URL}/api/integrations/${provider}/auth?code=${encodeURIComponent(code)}`;
}

// Providers that have a backend OAuth flow — used by PluginsPage
export const OAUTH_PROVIDERS = new Set(["gmail", "jira", "slack", "google_cal", "google_drive", "teams"]);

const _PROVIDER_ALIAS: Record<string, string> = { email: "gmail" };

export async function fetchConnectedProviders(): Promise<string[]> {
  const res = await authFetch(`${BASE_URL}/api/integrations/status`);
  if (!res.ok) throw new Error(`Failed to fetch integration status (HTTP ${res.status})`);
  const data: Record<string, unknown> = await res.json();
  return Object.entries(data)
    .filter(([, v]) => v === true)
    .map(([k]) => _PROVIDER_ALIAS[k] ?? k);
}

export async function revokeOAuthToken(provider: string): Promise<void> {
  // frontend uses "gmail", backend stores "email" — normalise here
  const backendProvider = provider === "gmail" ? "email" : provider;
  const res = await authFetch(`${BASE_URL}/api/integrations/connections/${backendProvider}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_active: false }),
  });
  if (!res.ok) throw new Error(`Failed to revoke OAuth token (HTTP ${res.status})`);
}

export async function connectPlugin(pluginName: string): Promise<void> {
  const res = await authFetch(`${BASE_URL}/api/chat/plugins/${pluginName}/connect`, {
    method: "POST",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Failed to connect plugin" }));
    throw new Error(err.detail ?? `HTTP ${res.status}`);
  }
}

export async function disconnectPlugin(pluginName: string): Promise<void> {
  const res = await authFetch(`${BASE_URL}/api/chat/plugins/${pluginName}/connect`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 404) throw new Error(`Failed to disconnect plugin (HTTP ${res.status})`);
}


// ── Billing & Subscription ────────────────────────────────────────────────────

import type {
  Plan,
  Subscription,
  SubscriptionResponse,
  UsageResponse,
  PaymentHistoryResponse,
  BillingCycle,
} from "@/types/billing";

export async function fetchPlans(currency?: string): Promise<Plan[]> {
  const params = currency ? `?currency=${encodeURIComponent(currency)}` : "";
  const res = await fetch(`${BASE_URL}/api/plans${params}`);
  if (!res.ok) throw new Error("Failed to fetch plans");
  const data = await res.json();
  return data.plans ?? [];
}

export async function fetchPlan(planKey: string, currency?: string): Promise<Plan> {
  const params = currency ? `?currency=${encodeURIComponent(currency)}` : "";
  const res = await fetch(`${BASE_URL}/api/plans/${encodeURIComponent(planKey)}${params}`);
  if (!res.ok) throw new Error("Plan not found");
  return res.json();
}

export async function fetchSubscription(): Promise<SubscriptionResponse> {
  const res = await authFetch(`${BASE_URL}/api/billing/subscription`);
  if (res.status === 404) {
    const data = await res.json().catch(() => ({}));
    return { subscription: null as unknown as Subscription, has_subscription: false, ...data };
  }
  if (!res.ok) throw new Error("Failed to fetch subscription");
  return res.json();
}

export async function fetchUsage(): Promise<UsageResponse> {
  const res = await authFetch(`${BASE_URL}/api/billing/usage`);
  if (!res.ok) throw new Error("Failed to fetch usage");
  return res.json();
}

export async function fetchPaymentHistory(
  limit = 20,
  offset = 0
): Promise<PaymentHistoryResponse> {
  const res = await authFetch(
    `${BASE_URL}/api/billing/payments?limit=${limit}&offset=${offset}`
  );
  if (!res.ok) throw new Error("Failed to fetch payment history");
  return res.json();
}

// ── Stripe Integration ────────────────────────────────────────────────────────

export interface StripeStatus {
  enabled: boolean;
  publishable_key: string | null;
  test_mode: boolean;
}

export interface CheckoutSession {
  session_id: string;
  url: string;
  message?: string;
}

export interface PortalSession {
  url: string;
}

// ── Admin Billing Dashboard ───────────────────────────────────────────────────

export interface AdminSubscription {
  id: number;
  tenant_id: string;
  organization_name: string;
  plan_key: string;
  plan_name: string;
  status: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
}

export interface AdminSubscriptionDetail extends AdminSubscription {
  billing_cycle: string | null;
  currency: string | null;
  amount_cents: number | null;
  trial_started_at: string | null;
  current_period_start: string | null;
  canceled_at: string | null;
  cancellation_reason: string | null;
  max_users: number;
  daily_document_limit: number | null;
  monthly_token_limit: number | null;
  storage_limit_mb: number | null;
  custom_max_users: number | null;
  custom_daily_document_limit: number | null;
  custom_monthly_token_limit: number | null;
  custom_storage_limit_mb: number | null;
  custom_features: Record<string, unknown> | null;
}

export interface AdminBillingAnalytics {
  summary: {
    total_subscriptions: number;
    active_subscriptions: number;
    trialing_subscriptions: number;
    canceled_subscriptions: number;
    past_due_subscriptions: number;
  };
  status_breakdown: Record<string, number>;
  plans_breakdown: Array<{ plan_key: string; plan_name: string; count: number }>;
  revenue_30d: Record<string, number>;
  mrr: Record<string, number>;
  new_subscriptions_30d: number;
  cancellations_30d: number;
  trials_ending_soon: number;
}

export interface AdminRevenueReport {
  period_days: number;
  time_series: Array<{
    date: string;
    currency: string;
    amount_cents: number;
    payment_count: number;
  }>;
  totals: Record<string, { amount_cents: number; count: number }>;
}

export async function fetchAdminSubscriptions(params?: {
  status?: string;
  plan_key?: string;
  limit?: number;
  offset?: number;
}): Promise<{ subscriptions: AdminSubscription[]; total_count: number }> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.plan_key) query.set("plan_key", params.plan_key);
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.offset) query.set("offset", String(params.offset));
  const search = query.toString();
  const res = await authFetch(`${BASE_URL}/api/admin/billing/subscriptions${search ? `?${search}` : ""}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `Failed to fetch subscriptions (HTTP ${res.status})`);
  }
  return res.json();
}

export async function fetchAdminSubscription(tenantId: string): Promise<{
  subscription: AdminSubscriptionDetail;
  usage: { tokens_used: number; documents_today: number; documents_total: number; storage_used_bytes: number } | null;
}> {
  const res = await authFetch(`${BASE_URL}/api/admin/billing/subscriptions/${encodeURIComponent(tenantId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `Failed to fetch subscription (HTTP ${res.status})`);
  }
  return res.json();
}

export async function updateAdminSubscription(
  tenantId: string,
  updates: {
    custom_max_users?: number | null;
    custom_daily_document_limit?: number | null;
    custom_monthly_token_limit?: number | null;
    custom_storage_limit_mb?: number | null;
    custom_features?: Record<string, unknown> | null;
    status?: string;
  }
): Promise<{ message: string }> {
  const res = await authFetch(`${BASE_URL}/api/admin/billing/subscriptions/${encodeURIComponent(tenantId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tenant_id: tenantId, ...updates }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `Failed to update subscription (HTTP ${res.status})`);
  }
  return res.json();
}

export async function extendAdminTrial(
  tenantId: string,
  days: number
): Promise<{ message: string; trial_ends_at: string }> {
  const res = await authFetch(`${BASE_URL}/api/admin/billing/subscriptions/${encodeURIComponent(tenantId)}/extend-trial`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tenant_id: tenantId, days }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `Failed to extend trial (HTTP ${res.status})`);
  }
  return res.json();
}

export async function fetchAdminBillingAnalytics(): Promise<AdminBillingAnalytics> {
  const res = await authFetch(`${BASE_URL}/api/admin/billing/analytics`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `Failed to fetch analytics (HTTP ${res.status})`);
  }
  return res.json();
}

export async function fetchAdminRevenueReport(days = 30): Promise<AdminRevenueReport> {
  const res = await authFetch(`${BASE_URL}/api/admin/billing/revenue?days=${days}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `Failed to fetch revenue report (HTTP ${res.status})`);
  }
  return res.json();
}

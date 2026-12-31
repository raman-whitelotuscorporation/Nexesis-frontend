"use client";

import { useEffect, useMemo, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useAuthorization } from "@/hooks/useAuthorization";
import ui from "@/components/WorkspaceUI.module.css";
import {
  addTeamMember,
  createPlatformOrganization,
  createRbacRole,
  createTeam,
  deactivateRbacRole,
  deactivateTeam,
  fetchPlatformOrganizationMembers,
  fetchPlatformOrganizations,
  fetchPlatformOrganizationRoles,
  fetchPlatformAssignments,
  fetchRbacPermissions,
  fetchRbacRoles,
  fetchPlatformRoles,
  assignPlatformSystemRole,
  revokePlatformSystemRole,
  registerRbacPermission,
  fetchTeamEligibleMembers,
  fetchTeamMembers,
  fetchTeamMembershipRequests,
  fetchTeams,
  platformAssignRole,
  platformRevokeRole,
  grantPlatformRolePermissions,
  revokePlatformRolePermissions,
  removeTeamMember,
  requestTeamMembership,
  resolveTeamMembershipRequest,
  transferPlatformOrganizationOwner,
  updatePlatformOrganization,
  updateRbacRole,
  updateTeam,
  type PermissionGrant,
  type PlatformOrganization,
  type PlatformOrganizationMember,
  type RbacPermission,
  type RbacRole,
  type RbacTeam,
  type TeamMember,
  type TeamEligibleMember,
  type TeamMembershipRequest,
  type PermissionRequestOption,
  type PermissionAccessRequest,
  type OrganizationActivityEvent,
  type PendingPermissionAccessRequest,
  fetchPermissionRequestOptions,
  fetchMyPermissionAccessRequests,
  createPermissionAccessRequest,
  fetchOrganizationActivity,
  resolvePermissionAccessRequest,
} from "@/lib/api";

type PanelName = "teams" | "roles" | "platform" | "my_access" | "activity";
type Props = { panel: PanelName };
const cardStyle = { background: "var(--surface-card)", border: "1px solid var(--border)" } as const;
const inputStyle = { background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" } as const;
const buttonStyle = { border: "1px solid var(--border)", color: "var(--text-primary)" } as const;
const permissionScopes = [
  { key: "organization", label: "Organisation" },
  { key: "team", label: "Department" },
  { key: "resource", label: "Resource" },
] as const;

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "var(--status-error-bg)", border: "1px solid var(--status-error-border)", color: "var(--status-error-text)" }}>{message}</div>;
}

function queryErrorMessage(error: unknown): string | null {
  return error instanceof Error ? error.message : error ? "Could not load department data." : null;
}

function permissionScopeLabel(scope: string): string {
  if (scope === "organization") return "Organisation";
  if (scope === "team") return "Department";
  if (scope === "resource") return "Specific resource";
  if (scope === "platform") return "Platform";
  return scope.replace(/[_-]+/g, " ");
}

function permissionName(key: string): string {
  const [resource, ...actionParts] = key.split(".");
  const resourceName = (resource || "Access").replace(/[_-]+/g, " ");
  const actionName = actionParts.join(" ").replace(/[_-]+/g, " ");
  const label = [actionName, resourceName].filter(Boolean).join(" ");
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : key;
}

function permissionCategory(key: string): string {
  const resource = key.split(".")[0] ?? "access";
  const labels: Record<string, string> = {
    activity: "Activity", analytics: "Analytics", billing: "Billing", documents: "Documents",
    organization: "Organisation", organizations: "Organisations", permissions: "Permissions",
    roles: "Roles", teams: "Departments", users: "Members",
  };
  return labels[resource] ?? resource.replace(/[_-]+/g, " ").replace(/^./, (letter) => letter.toUpperCase());
}

function groupPermissionGrants(grants: PermissionGrant[]) {
  const unique = new Map<string, { key: string; description?: string; scopes: Set<string> }>();
  grants.forEach((grant) => {
    const existing = unique.get(grant.key) ?? { key: grant.key, description: grant.description, scopes: new Set<string>() };
    existing.scopes.add(grant.scope_type);
    if (!existing.description && grant.description) existing.description = grant.description;
    unique.set(grant.key, existing);
  });
  const grouped = new Map<string, Array<{ key: string; description?: string; scopes: Set<string> }>>();
  unique.forEach((grant) => {
    const category = permissionCategory(grant.key);
    grouped.set(category, [...(grouped.get(category) ?? []), grant]);
  });
  return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function ExpandChevron() {
  return <svg className={ui.chevron} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>;
}

function activityActionLabel(action: string): string {
  const labels: Record<string, string> = {
    "team.create": "Department created",
    "team.update": "Department updated",
    "team.delete": "Department deactivated",
    "team.member.add": "Colleague added to department",
    "team.member.remove": "Colleague removed from department",
    "team.membership.request": "Department membership requested",
    "team.membership.approved": "Department membership approved",
    "team.membership.rejected": "Department membership rejected",
    "role.create": "Role created",
    "role.update": "Role updated",
    "role.permissions.update": "Role permissions updated",
    "role.deactivate": "Role deactivated",
    "role.assign": "Role assigned",
    "role.revoke": "Role removed",
    "organization.create": "Organisation created",
    "organization.activate": "Organisation activated",
    "organization.suspend": "Organisation suspended",
    "organization.owner.transfer": "Organisation owner changed",
    "permission.request": "Permission requested",
    "permission.grant": "Permission granted",
    "permission.revoke": "Permission revoked",
  };
  return labels[action] || action.replace(/[._]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function activityResourceLabel(resourceType: string): string {
  const labels: Record<string, string> = {
    team: "Department",
    organization: "Organisation",
    role_assignment: "Access",
    role: "Role",
    permission: "Permission",
    user: "Colleague",
  };
  return labels[resourceType] || resourceType.replace(/[_-]+/g, " ");
}

function activityCategory(event: OrganizationActivityEvent): string {
  const action = event.action.toLowerCase();
  if (action.includes("role") || event.resource_type === "role" || event.resource_type === "role_assignment") return "role";
  if (action.includes("permission") || event.resource_type === "permission") return "permission";
  if (action.startsWith("team.") || event.resource_type === "team") return "department";
  if (action.includes("member") || action.includes("membership") || event.resource_type === "user") return "membership";
  return "organisation";
}

function activityRoleName(event: OrganizationActivityEvent): string | null {
  const detailsRole = event.details?.Role;
  if (typeof detailsRole === "string" && detailsRole.trim()) return detailsRole;
  if (event.resource_type === "role") return event.resource_name;
  if (event.resource_type === "role_assignment" && event.resource_name) {
    const parts = event.resource_name.split(" · ");
    return parts[parts.length - 1] || null;
  }
  return null;
}

function csvValue(value: unknown): string {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadActivityCsv(events: OrganizationActivityEvent[]) {
  const rows = [
    ["Date", "Actor", "Activity", "Resource", "Role", "Details"],
    ...events.map((event) => [
      event.created_at,
      event.actor_name,
      activityActionLabel(event.action),
      [activityResourceLabel(event.resource_type), event.resource_name].filter(Boolean).join(" · "),
      activityRoleName(event) ?? "",
      Object.entries(event.details ?? {}).map(([key, value]) => `${key}: ${String(value)}`).join(" · "),
    ]),
  ];
  const blob = new Blob([`\uFEFF${rows.map((row) => row.map(csvValue).join(",")).join("\r\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `organisation-activity-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function TeamPanel() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { can, authorization } = useAuthorization();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [teamId, setTeamId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [departmentSort, setDepartmentSort] = useState<"name-asc" | "name-desc" | "newest">("name-asc");
  const [joinStates, setJoinStates] = useState<Record<string, "pending" | "joined">>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canViewTeams = can("teams.view");
  const teamsQuery = useQuery<RbacTeam[]>({ queryKey: ["rbac", "teams", authorization?.tenant_id ?? "", user?.user_id ?? ""], queryFn: fetchTeams, enabled: canViewTeams });
  const teams = Array.isArray(teamsQuery.data)
    ? teamsQuery.data.filter((team): team is RbacTeam => Boolean(team && typeof team.team_id === "string" && typeof team.name === "string"))
    : [];
  const visibleTeams = teams.filter((team) => {
    const query = departmentSearch.trim().toLowerCase();
    return !query || team.name.toLowerCase().includes(query) || (team.description ?? "").toLowerCase().includes(query);
  }).sort((a, b) => departmentSort === "name-desc"
    ? b.name.localeCompare(a.name)
    : departmentSort === "newest"
      ? (b.created_at ?? "").localeCompare(a.created_at ?? "") || a.name.localeCompare(b.name)
      : a.name.localeCompare(b.name));
  const selectedTeam = teams.find((team) => team.team_id === teamId) ?? teams[0];
  const selectedTeamId = selectedTeam?.team_id ?? "";
  const departmentOptions = selectedTeam && !visibleTeams.some((team) => team.team_id === selectedTeam.team_id)
    ? [selectedTeam, ...visibleTeams]
    : visibleTeams;
  const canManageMembers = Boolean(selectedTeamId) && can("teams.manage_members", "team", selectedTeamId);
  const eligibleMembersQuery = useQuery<TeamEligibleMember[]>({ queryKey: ["rbac", "team-eligible-members", selectedTeamId], queryFn: () => fetchTeamEligibleMembers(selectedTeamId), enabled: canManageMembers });
  const eligibleMembers = Array.isArray(eligibleMembersQuery.data) ? eligibleMembersQuery.data : [];
  const teamMembersQuery = useQuery<TeamMember[]>({ queryKey: ["rbac", "team-members", authorization?.tenant_id ?? "", user?.user_id ?? "", selectedTeamId], queryFn: () => fetchTeamMembers(selectedTeamId), enabled: Boolean(selectedTeamId) && can("teams.view", "team", selectedTeamId) });
  const teamMembers = Array.isArray(teamMembersQuery.data)
    ? teamMembersQuery.data.filter((member) => Boolean(member && typeof member.user_id === "string"))
    : [];
  const assignedIds = useMemo(() => new Set(teamMembers.map((item) => item.user_id)), [teamMembers]);
  const loadError = [teamsQuery, eligibleMembersQuery, teamMembersQuery]
    .map((query) => query.isError ? queryErrorMessage(query.error) : null)
    .find((message): message is string => Boolean(message)) ?? null;
  const joinState = joinStates[selectedTeamId];

  async function run(action: () => Promise<unknown>, success?: string) {
    setBusy(true); setError(null);
    try {
      await action();
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["rbac", "teams"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "team-members"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "team-requests"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "me"] }),
      ]);
      if (success) setError(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Department operation failed"); }
    finally { setBusy(false); }
  }

  async function joinSelectedTeam() {
    if (!selectedTeamId) return;
    setBusy(true); setError(null);
    try {
      await requestTeamMembership(selectedTeamId);
      setJoinStates((current) => ({ ...current, [selectedTeamId]: selectedTeam?.is_creator ? "joined" : "pending" }));
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["rbac", "team-members"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "team-requests"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "me"] }),
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not request department membership.";
      if (/already pending/i.test(message)) setJoinStates((current) => ({ ...current, [selectedTeamId]: "pending" }));
      else setError(message);
    } finally { setBusy(false); }
  }

  return <div className="space-y-5">
    <ErrorBox message={error} />
    <ErrorBox message={loadError} />
    {can("teams.create", "organization") && <section className="rounded-2xl p-5 space-y-3" style={cardStyle}>
      <div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Create a department</h2><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Departments organize colleagues within your organisation.</p></div>
      <form className="grid gap-3 md:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => { event.preventDefault(); if (!name.trim()) return; void run(async () => { const team = await createTeam(name.trim(), description.trim() || undefined); setTeamId(team.team_id); setName(""); setDescription(""); }); }}>
        <input aria-label="Department name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Department name" className="rounded-xl px-3 py-2.5 text-sm" style={inputStyle} />
        <input aria-label="Department description" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" className="rounded-xl px-3 py-2.5 text-sm" style={inputStyle} />
        <button disabled={busy} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>Create department</button>
      </form>
    </section>}

    <section className="rounded-2xl p-5 space-y-4" style={cardStyle}>
      <div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Departments</h2><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Membership grants access only to the selected department.</p></div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_minmax(190px,auto)]">
        <input aria-label="Search departments by name or description" value={departmentSearch} onChange={(event) => setDepartmentSearch(event.target.value)} placeholder="Search departments" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} />
        <select aria-label="Sort departments" value={departmentSort} onChange={(event) => setDepartmentSort(event.target.value as typeof departmentSort)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}>
          <option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option><option value="newest">Newest first</option>
        </select>
        <select aria-label="Selected department" value={selectedTeamId} onChange={(e) => setTeamId(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}>
          <option value="">Choose a department</option>
          {departmentOptions.map((team) => <option key={team.team_id} value={team.team_id}>{team.name}{!visibleTeams.some((visible) => visible.team_id === team.team_id) ? " · selected" : ""}</option>)}
        </select>
      </div>
      {departmentSearch && visibleTeams.length === 0 && <p className="text-xs" style={{ color: "var(--text-muted)" }}>No departments match this search.</p>}
      {!teams.length && <p className="text-sm" style={{ color: "var(--text-muted)" }}>No departments are available to your account.</p>}
      {selectedTeamId && <>
        {selectedTeam && can("teams.update", "organization") && <TeamEditForm key={selectedTeamId} team={selectedTeam} busy={busy} canDelete={can("teams.delete", "organization")} onSave={(nextName, nextDescription) => void run(() => updateTeam(selectedTeamId, nextName, nextDescription))} onDelete={() => { if (window.confirm("Deactivate this department and revoke its memberships?")) void run(() => deactivateTeam(selectedTeamId)); }} />}
        {canManageMembers && <form className="grid gap-2 sm:grid-cols-[1fr_auto]" onSubmit={(event) => { event.preventDefault(); if (!memberId) return; void run(() => addTeamMember(selectedTeamId, memberId)); }}>
          <select aria-label="Organisation colleague" value={memberId} onChange={(e) => setMemberId(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="">Select a colleague</option>{eligibleMembers.map((item) => <option key={item.user_id} value={item.user_id}>{item.display_name} · {item.email}</option>)}</select>
          <button disabled={busy || !memberId} className="rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50" style={buttonStyle}>Add member</button>
        </form>}
        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
          {teamMembers.map((member) => {
            const memberRoles = Array.isArray(member.roles) ? member.roles : [];
            return <div key={member.user_id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{member.display_name}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{member.email} · {memberRoles[0]?.role_name || "Department colleague"}</p></div>{canManageMembers && <button disabled={busy} onClick={() => void run(() => removeTeamMember(selectedTeamId, member.user_id))} className="rounded-lg px-2.5 py-1.5 text-xs" style={{ color: "var(--status-error-text)", border: "1px solid var(--border)" }}>Remove</button>}</div>;
          })}
          {teamMembers.length === 0 && <p className="py-4 text-sm" style={{ color: "var(--text-muted)" }}>No active colleagues in this department.</p>}
        </div>
      </>}
    </section>
    {selectedTeamId && !assignedIds.has(user?.user_id ?? "") && joinState !== "joined" && <section className="rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3" style={cardStyle}><div><h2 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>{joinState === "pending" ? "Request sent" : `Join ${selectedTeam?.name ?? "department"}`}</h2><p className="mt-1 text-xs" style={{ color: joinState === "pending" ? "var(--status-success-text)" : "var(--text-muted)" }} role={joinState === "pending" ? "status" : undefined}>{joinState === "pending" ? "Your request is waiting for a department manager to review it." : selectedTeam?.is_creator ? "You created this department, so you can join it right away." : "Your request must be approved by a department manager."}</p></div>{joinState === "pending" ? <span className={ui.permissionCount}>Pending approval</span> : <button disabled={busy} onClick={() => void joinSelectedTeam()} className="rounded-lg px-3 py-2 text-sm" style={buttonStyle}>{selectedTeam?.is_creator ? "Join department" : "Request to join"}</button>}</section>}
  </div>;
}

function TeamEditForm({ team, busy, canDelete, onSave, onDelete }: { team: RbacTeam; busy: boolean; canDelete: boolean; onSave: (name: string, description?: string) => void; onDelete: () => void }) {
  const [name, setName] = useState(team.name);
  const [description, setDescription] = useState(team.description ?? "");
  return <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]"><input aria-label="Edit department name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><input aria-label="Edit department description" value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><button disabled={busy} onClick={() => onSave(name, description || undefined)} className="rounded-lg px-3 py-2 text-xs" style={buttonStyle}>Save department</button>{canDelete && <button disabled={busy} onClick={onDelete} className="rounded-lg px-3 py-2 text-xs" style={{ ...buttonStyle, color: "var(--status-error-text)" }}>Deactivate department</button>}</div>;
}

function roleKeyFromName(name: string): string {
  const value = name.trim().toLowerCase().replace(/[^a-z0-9_.-]+/g, "-").replace(/^[.-]+|[.-]+$/g, "");
  if (!value) return "";
  return (/^[a-z]/.test(value) ? value : `role-${value}`).slice(0, 80);
}

function roleHierarchyRank(role: RbacRole): number {
  const rank: Record<string, number> = { owner: 0, admin: 1, manager: 2, member: 3, viewer: 4 };
  if (role.is_system && role.key in rank) return rank[role.key];
  return role.is_system ? 100 : 1000;
}

function RolesPanel() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { can, authorization } = useAuthorization();
  const actorAuthorityLevel = Math.max(0, ...(authorization?.assignments.map((item) => item.authority_level) ?? []));
  const [editing, setEditing] = useState<RbacRole | null>(null);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [roleSearch, setRoleSearch] = useState("");
  const [roleSort, setRoleSort] = useState<"hierarchy" | "name-asc" | "name-desc" | "permissions">("hierarchy");
  const [roleName, setRoleName] = useState("");
  const [authority, setAuthority] = useState("100");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [description, setDescription] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<PermissionGrant[]>([]);
  const [permissionSearch, setPermissionSearch] = useState("");
  const [permissionFilter, setPermissionFilter] = useState<"all" | "selected" | "available">("all");
  const [permissionSort, setPermissionSort] = useState<"name-asc" | "name-desc">("name-asc");
  const [expandedPermissionScopes, setExpandedPermissionScopes] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data: roleResponse = [] } = useQuery<RbacRole[]>({ queryKey: ["rbac", "roles", authorization?.tenant_id ?? "", user?.user_id ?? ""], queryFn: () => fetchRbacRoles(), enabled: can("roles.view", "organization") || can("roles.assign", "organization") || can("users.assign_role", "organization") || can("users.invite", "organization") });
  const { data: permissionResponse = [] } = useQuery<RbacPermission[]>({ queryKey: ["rbac", "permissions", authorization?.tenant_id ?? "", user?.user_id ?? ""], queryFn: fetchRbacPermissions, enabled: can("permissions.view", "organization") });
  const roles = Array.isArray(roleResponse) ? roleResponse : [];
  const permissions = Array.isArray(permissionResponse) ? permissionResponse : [];
  const roleKey = editing?.key ?? roleKeyFromName(roleName);
  const authorityValue = Number(authority);
  const authorityIsValid = Number.isInteger(authorityValue) && authorityValue > 0 && authorityValue < actorAuthorityLevel;
  const hasUndelegablePermissions = selectedPermissions.some((grant) => {
    const scope = grant.scope_type;
    if (scope === "platform") return true;
    return !permissions.some((permission) => permission.key === grant.key && permission.grantable_scopes.some((allowedScope) => allowedScope === scope));
  });

  function startCreate() {
    setEditing(null);
    setRoleName("");
    setAuthority(String(Math.max(1, Math.min(100, actorAuthorityLevel - 1))));
    setDescription("");
    setSelectedPermissions([]);
    setExpandedPermissionScopes(new Set());
    setShowAdvanced(false);
    setError(null);
    setRoleDialogOpen(true);
  }
  function startEdit(role: RbacRole) {
    setEditing(role);
    setRoleName(role.name);
    setAuthority(String(role.authority_level));
    setDescription(role.description ?? "");
    setSelectedPermissions(role.permissions);
    setExpandedPermissionScopes(new Set());
    setShowAdvanced(false);
    setError(null);
    setRoleDialogOpen(true);
  }
  function closeRoleDialog() {
    if (busy) return;
    setRoleDialogOpen(false);
    setEditing(null);
  }
  function togglePermission(key: string, scope_type: PermissionGrant["scope_type"]) {
    setSelectedPermissions((current) => current.some((item) => item.key === key && item.scope_type === scope_type)
      ? current.filter((item) => item.key !== key || item.scope_type !== scope_type)
      : [...current, { key, scope_type }]);
  }
  function togglePermissionScopePanel(key: string) {
    setExpandedPermissionScopes((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError(null);
    try { await action(); await Promise.all([qc.invalidateQueries({ queryKey: ["rbac", "roles"] }), qc.invalidateQueries({ queryKey: ["rbac", "me"] }), qc.invalidateQueries({ queryKey: ["organizationMembers"] })]); }
    catch (err) { setError(err instanceof Error ? err.message : "Role operation failed"); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!roleDialogOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) closeRoleDialog(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [roleDialogOpen, busy]);
  const grouped = useMemo(() => {
    const unique = new Map<string, RbacPermission>();
    for (const permission of permissions) {
      const existing = unique.get(permission.key);
      unique.set(permission.key, existing ? {
        ...existing,
        grantable_scopes: [...new Set([...existing.grantable_scopes, ...permission.grantable_scopes])],
      } : permission);
    }
    return [...unique.values()].reduce<Record<string, RbacPermission[]>>((out, permission) => {
      (out[permission.resource] ??= []).push(permission);
      return out;
    }, {});
  }, [permissions]);
  const visibleRoles = roles.filter((role) => {
    const query = roleSearch.trim().toLowerCase();
    return role.key !== "super_admin" && (!query || `${role.name} ${role.key} ${role.description ?? ""}`.toLowerCase().includes(query));
  }).sort((a, b) => roleSort === "hierarchy"
    ? roleHierarchyRank(a) - roleHierarchyRank(b) || b.authority_level - a.authority_level || a.name.localeCompare(b.name)
    : roleSort === "name-desc"
    ? b.name.localeCompare(a.name)
    : roleSort === "permissions"
      ? b.permissions.length - a.permissions.length || a.name.localeCompare(b.name)
      : a.name.localeCompare(b.name));
  const visiblePermissionGroups = useMemo(() => Object.entries(grouped).map(([resource, resourcePermissions]) => {
    const matches = resourcePermissions.filter((permission) => {
      const selected = selectedPermissions.some((grant) => grant.key === permission.key);
      const query = permissionSearch.trim().toLowerCase();
      const matchesSearch = !query || `${permission.description} ${permission.key} ${permission.resource}`.toLowerCase().includes(query);
      const matchesFilter = permissionFilter === "all" || (permissionFilter === "selected" ? selected : !selected);
      return matchesSearch && matchesFilter;
    }).sort((a, b) => {
      const aName = a.description?.trim() || a.key;
      const bName = b.description?.trim() || b.key;
      return permissionSort === "name-desc" ? bName.localeCompare(aName) : aName.localeCompare(bName);
    });
    return [resource, matches] as const;
  }).filter(([, resourcePermissions]) => resourcePermissions.length > 0)
    .sort(([a], [b]) => a.localeCompare(b)), [grouped, permissionFilter, permissionSearch, permissionSort, selectedPermissions]);

  return <div className="space-y-5">{!roleDialogOpen && <ErrorBox message={error} />}
    <section className="rounded-2xl p-5 space-y-4" style={cardStyle}><div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Role catalogue</h2><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Each role has its own permissions. System roles are protected.</p></div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_190px]">
        <input aria-label="Search roles" value={roleSearch} onChange={(event) => setRoleSearch(event.target.value)} placeholder="Search roles by name or description" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} />
        <select aria-label="Sort roles" value={roleSort} onChange={(event) => setRoleSort(event.target.value as typeof roleSort)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="hierarchy">Permission hierarchy</option><option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option><option value="permissions">Most permissions</option></select>
      </div>
      <div className="space-y-2">{visibleRoles.map((role) => <div key={role.id} className="flex flex-wrap items-center gap-3 rounded-xl px-3 py-2" style={{ border: "1px solid var(--border)" }}><div className="min-w-0 flex-1"><p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{role.name}{role.is_system ? "" : " · Custom role"}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{role.description || `${role.permissions.length} permissions`}</p></div>{can("roles.update", "organization") && (!role.is_system || role.can_update) && <button onClick={() => startEdit(role)} className="rounded-lg px-2.5 py-1.5 text-xs" style={buttonStyle}>Edit permissions</button>}{!role.is_system && can("roles.delete", "organization") && <button disabled={busy} onClick={() => { if (window.confirm(`Deactivate ${role.name}? Colleagues assigned to this role will lose its permissions. Review their assignments in Members and move anyone who still needs access to another role first. Continue?`)) void run(() => deactivateRbacRole(role.id)); }} className="rounded-lg px-2.5 py-1.5 text-xs" style={{ ...buttonStyle, color: "var(--status-error-text)" }}>Deactivate</button>}</div>)}
        {visibleRoles.length === 0 && <p className="rounded-xl px-3 py-4 text-sm" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>No roles match this search.</p>}
      </div>
      {can("roles.create", "organization") && can("permissions.view", "organization") && <button type="button" onClick={startCreate} className="rounded-lg px-3 py-2 text-sm font-semibold text-white" style={{ background: "var(--accent)" }}>Create role</button>}
    </section>
    {roleDialogOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRoleDialog(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="role-dialog-title" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl shadow-2xl" style={cardStyle}>
        <header className="flex items-start justify-between gap-4 border-b px-5 py-4" style={{ borderColor: "var(--border)" }}>
          <div><h2 id="role-dialog-title" className="font-semibold" style={{ color: "var(--text-primary)" }}>{editing ? `Edit ${editing.name}` : "New role"}</h2><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Choose a name, then select the access this role should have.</p></div>
          <button type="button" aria-label="Close role editor" disabled={busy} onClick={closeRoleDialog} className="rounded-lg px-2.5 py-1.5 text-sm" style={buttonStyle}>×</button>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {error && <ErrorBox message={error} />}
          <label className="block text-sm font-medium" style={{ color: "var(--text-primary)" }}>Role name<input autoFocus aria-label="Role name" value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="For example, Sales" maxLength={120} disabled={Boolean(editing?.is_system)} className="mt-2 w-full rounded-lg px-3 py-2.5 text-sm disabled:opacity-70" style={inputStyle} />{editing?.is_system && <span className="mt-1 block text-xs font-normal" style={{ color: "var(--text-muted)" }}>System role names are protected. You can configure their permissions for this organisation.</span>}</label>
          <label className="block text-sm font-medium" style={{ color: "var(--text-primary)" }}>Description <span className="font-normal" style={{ color: "var(--text-muted)" }}>(optional)</span><input aria-label="Role description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What can people with this role do?" maxLength={500} className="mt-2 w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle} /></label>
          {roleName.trim() && !roleKey && <p role="status" className="text-xs" style={{ color: "var(--status-error-text)" }}>Enter a role name with letters or numbers.</p>}
          <div className="rounded-xl" style={{ border: "1px solid var(--border)" }}>
            <div className="flex items-center justify-between gap-3 border-b px-4 py-3" style={{ borderColor: "var(--border)" }}><div><h3 className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Access permissions</h3><p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>Choose where each permission applies.</p></div><span className="text-xs" style={{ color: "var(--text-muted)" }}>{selectedPermissions.length} selected</span></div>
            <div className="grid gap-2 border-b p-3 sm:grid-cols-[minmax(0,1fr)_145px_145px]" style={{ borderColor: "var(--border)" }}>
              <input aria-label="Search permissions" value={permissionSearch} onChange={(event) => setPermissionSearch(event.target.value)} placeholder="Search permissions" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} />
              <select aria-label="Filter permissions" value={permissionFilter} onChange={(event) => setPermissionFilter(event.target.value as typeof permissionFilter)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="all">All permissions</option><option value="selected">Selected</option><option value="available">Not selected</option></select>
              <select aria-label="Sort permissions" value={permissionSort} onChange={(event) => setPermissionSort(event.target.value as typeof permissionSort)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option></select>
            </div>
            <div className="max-h-[40vh] space-y-4 overflow-y-auto p-3 sm:p-4">
              {visiblePermissionGroups.map(([resource, resourcePermissions]) => <section key={resource} className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>{resource.replace(/[_-]+/g, " ")}</h4>
                <div className="space-y-1">{resourcePermissions.map((permission) => {
                  const selectedScopes = selectedPermissions.filter((item) => item.key === permission.key).map((item) => item.scope_type);
                  const visibleScopes = permissionScopes.filter((scope) => permission.grantable_scopes.includes(scope.key) || selectedScopes.includes(scope.key));
                  const selectedScopeLabels = permissionScopes.filter((scope) => selectedScopes.includes(scope.key)).map((scope) => scope.label);
                  const actionLabel = permission.description?.trim() || permission.key.split(".").slice(1).join(" ").replace(/[_-]+/g, " ");
                  const expanded = expandedPermissionScopes.has(permission.key);
                  return <div key={permission.key} className="rounded-lg px-3 py-2" style={{ background: "var(--surface-hover)" }}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 text-sm" style={{ color: "var(--text-primary)" }}>{actionLabel}</p>
                      <button type="button" disabled={busy || !visibleScopes.length} aria-expanded={expanded} aria-label={`${expanded ? "Hide" : "Choose"} access scopes for ${actionLabel}`} onClick={() => togglePermissionScopePanel(permission.key)} className="rounded-lg px-2.5 py-1.5 text-xs disabled:opacity-50" style={buttonStyle}>{selectedScopeLabels.length ? selectedScopeLabels.join(", ") : visibleScopes.length ? "Choose access" : "Unavailable"} {visibleScopes.length ? (expanded ? "−" : "+") : ""}</button>
                    </div>
                    {expanded && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 border-t pt-2" style={{ borderColor: "var(--border)" }}>{visibleScopes.map((scope) => {
                      const checked = selectedScopes.includes(scope.key);
                      const grantable = permission.grantable_scopes.includes(scope.key);
                      return <label key={scope.key} className="inline-flex items-center gap-1.5 text-xs" style={{ color: "var(--text-secondary)" }} title={!grantable && checked ? "You may remove this existing grant, but cannot add it" : undefined}><input type="checkbox" checked={checked} disabled={busy || (!grantable && !checked)} onChange={() => togglePermission(permission.key, scope.key)} />{scope.label}</label>;
                    })}</div>}
                  </div>;
                })}</div>
              </section>)}
              {visiblePermissionGroups.length === 0 && <p className="py-4 text-sm" style={{ color: "var(--text-muted)" }}>No permissions match these filters.</p>}
            </div>
          </div>
          {!editing?.is_system && <details open={showAdvanced} onToggle={(event) => setShowAdvanced(event.currentTarget.open)} className="rounded-xl px-4 py-3" style={{ border: "1px solid var(--border)" }}>
            <summary className="cursor-pointer text-sm font-medium" style={{ color: "var(--text-primary)" }}>Delegation settings</summary>
            <p className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>Sets who may assign this role. It must remain below your own access level to prevent privilege escalation.</p>
            <label className="mt-3 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>Delegation limit<input aria-label="Delegation limit" type="number" min={1} max={Math.max(1, actorAuthorityLevel - 1)} value={authority} onChange={(e) => setAuthority(e.target.value)} className="mt-1 w-full rounded-lg px-3 py-2 text-sm" style={inputStyle} />{!authorityIsValid && <span className="mt-1 block" style={{ color: "var(--status-error-text)" }}>Choose a whole number below your own access level.</span>}</label>
          </details>}
          {hasUndelegablePermissions && <p role="status" className="text-xs" style={{ color: "var(--status-error-text)" }}>Some selected access is outside your delegation authority. Remove those grants before saving.</p>}
        </div>
        <footer className="flex justify-end gap-2 border-t px-5 py-4" style={{ borderColor: "var(--border)" }}>
          <button type="button" disabled={busy} onClick={closeRoleDialog} className="rounded-lg px-3 py-2 text-sm" style={buttonStyle}>Cancel</button>
          <button type="button" disabled={busy || !roleName.trim() || !roleKey || !authorityIsValid || hasUndelegablePermissions} onClick={() => void run(async () => { const value = { name: roleName.trim(), description: description.trim() || undefined, authority_level: authorityValue, permissions: selectedPermissions.filter((item) => item.scope_type !== "platform") }; if (editing) await updateRbacRole(editing.id, value); else await createRbacRole({ key: roleKey, ...value }); setRoleDialogOpen(false); setEditing(null); })} className="rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "Saving…" : editing ? "Save changes" : "Create role"}</button>
        </footer>
      </section>
    </div>}
  </div>;
}

function MyAccessPanel() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { authorization } = useAuthorization();
  const [selectedRequest, setSelectedRequest] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: optionsResponse = [] } = useQuery<PermissionRequestOption[]>({
    queryKey: ["rbac", "permission-request-options", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: fetchPermissionRequestOptions,
    enabled: Boolean(authorization?.tenant_id && user?.user_id),
  });
  const { data: requestResponse = [] } = useQuery<PermissionAccessRequest[]>({
    queryKey: ["rbac", "my-permission-requests", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: fetchMyPermissionAccessRequests,
    enabled: Boolean(authorization?.tenant_id && user?.user_id),
  });
  const options = Array.isArray(optionsResponse) ? optionsResponse : [];
  const requests = Array.isArray(requestResponse) ? requestResponse : [];
  const selected = options.find((item) => `${item.scope_type}:${item.scope_id}:${item.permission_key}` === selectedRequest);
  const assignments = authorization?.assignments ?? [];
  const isOrganizationOwner = assignments.some((item) => item.assignment_scope_type === "organization" && item.role_key === "owner");
  const directGrants = authorization?.direct_grants ?? [];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true); setError(null);
    try {
      await createPermissionAccessRequest({
        permission_key: selected.permission_key, scope_type: selected.scope_type,
        scope_id: selected.scope_id, reason: reason.trim(),
      });
      setSelectedRequest(""); setReason("");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["rbac", "my-permission-requests"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "permission-request-options"] }),
      ]);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not request this permission."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-5">
    <section className="rounded-2xl p-5 space-y-3" style={cardStyle}>
      <div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Your current access</h2><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>See what each of your roles lets you do. Expand a role to view its permissions.</p></div>
      {assignments.map((assignment) => {
        const groups = groupPermissionGrants(assignment.permissions ?? []);
        const permissionCount = groups.reduce((count, [, grants]) => count + grants.length, 0);
        return <details key={assignment.assignment_id} className={ui.accessRole}>
          <summary className={ui.accessRoleSummary}>
            <span className="min-w-0"><span className="block text-sm font-semibold" style={{ color: "var(--text-primary)" }}>{assignment.role_name}</span><span className="mt-1 block text-xs" style={{ color: "var(--text-muted)" }}>{permissionScopeLabel(assignment.assignment_scope_type)} access</span></span>
            <span className="flex shrink-0 items-center gap-3"><span className={ui.permissionCount}>{permissionCount} permissions</span><ExpandChevron /></span>
          </summary>
          {groups.length ? <div className="mt-3 space-y-2">
            {groups.map(([category, grants]) => <details key={`${assignment.assignment_id}-${category}`} className={ui.permissionCategory}>
              <summary className={ui.permissionCategorySummary}><span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{category}</span><span className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>{grants.length} {grants.length === 1 ? "permission" : "permissions"}<ExpandChevron /></span></summary>
              <div className="mt-2 space-y-1.5">
                {grants.map((grant) => <div key={`${assignment.assignment_id}-${grant.key}`} className={ui.permissionRow}>
                  <span className="min-w-0 text-sm" style={{ color: "var(--text-primary)" }}>{grant.description || permissionName(grant.key)}</span>
                  <span className="flex flex-wrap gap-1.5">{[...grant.scopes].sort().map((scope) => <span key={scope} className={ui.scopeBadge}>{permissionScopeLabel(scope)}</span>)}</span>
                </div>)}
              </div>
            </details>)}
          </div> : <p className="mt-3 text-xs" style={{ color: "var(--text-muted)" }}>No permissions assigned.</p>}
        </details>;
      })}
      {directGrants.length ? <div className="space-y-2"><h3 className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>Additional approved permissions</h3>{directGrants.map((grant) => <div key={`${grant.key}:${grant.scope_type}:${grant.scope_id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2" style={{ background: "var(--surface-hover)" }}><span className="text-xs" style={{ color: "var(--text-primary)" }}>{grant.description || permissionName(grant.key)}</span><span className="text-xs" style={{ color: "var(--text-muted)" }}>{permissionScopeLabel(grant.scope_type)}</span></div>)}</div> : null}
      {!assignments.length && !directGrants.length && <p className="text-sm" style={{ color: "var(--text-muted)" }}>No access assignments are available.</p>}
    </section>

    {(isOrganizationOwner || options.length > 0) && <section className="rounded-2xl p-5 space-y-3" style={cardStyle}>
      <div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Request additional permission</h2><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Only permissions already held by a higher-authority approver are available to request.</p></div>
      {error && <ErrorBox message={error} />}
      {options.length ? <form className="space-y-3" onSubmit={submit}>
        <label className="block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>Permission and scope<select required value={selectedRequest} onChange={(event) => setSelectedRequest(event.target.value)} className="mt-1 w-full rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="">Choose a permission</option>{options.map((option) => <option key={`${option.scope_type}:${option.scope_id}:${option.permission_key}`} value={`${option.scope_type}:${option.scope_id}:${option.permission_key}`}>{option.description || option.permission_key} · {option.scope_name}</option>)}</select></label>
        <label className="block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>Why do you need it?<textarea required minLength={5} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} rows={3} placeholder="Describe the work this permission is needed for." className="mt-1 w-full resize-y rounded-lg px-3 py-2 text-sm" style={inputStyle} /></label>
        <button type="submit" disabled={busy || !selected} className="rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "Sending…" : "Send request"}</button>
      </form> : <p className="rounded-xl px-3 py-4 text-sm" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>No additional permissions are currently available within your parent roles’ delegated access.</p>}
    </section>}

    {!isOrganizationOwner && <section className="rounded-2xl p-5 space-y-3" style={cardStyle}>
      <div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Your permission requests</h2><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Requests are reviewed by an authorized organisation administrator.</p></div>
      {requests.length ? <div className="divide-y" style={{ borderColor: "var(--border)" }}>{requests.map((request) => <div key={request.request_id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="text-sm" style={{ color: "var(--text-primary)" }}>{request.description || permissionName(request.permission_key)}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{permissionScopeLabel(request.scope_type)} · {new Date(request.requested_at).toLocaleString()}</p></div><span className="rounded-full px-2.5 py-1 text-xs capitalize" style={{ background: "var(--surface-hover)", color: "var(--text-secondary)" }}>{request.status}</span></div>)}</div> : <p className="text-sm" style={{ color: "var(--text-muted)" }}>You have not made any permission requests.</p>}
    </section>}
  </div>;
}

function ActivityPanel() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { authorization, can } = useAuthorization();
  const [busyRequest, setBusyRequest] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actorSearch, setActorSearch] = useState("");
  const [activityRoleFilter, setActivityRoleFilter] = useState("all");
  const [activityTypeFilter, setActivityTypeFilter] = useState("all");
  const [activitySince, setActivitySince] = useState("");
  const canViewActivity = can("activity.view", "organization");
  const { data, isLoading, isError } = useQuery({
    queryKey: ["rbac", "organization-activity", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: fetchOrganizationActivity,
    enabled: Boolean(authorization?.tenant_id && user?.user_id && canViewActivity),
  });
  const { data: teamResponse = [], isLoading: teamsLoading, isError: teamsError } = useQuery<RbacTeam[]>({
    queryKey: ["rbac", "teams", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: fetchTeams,
    enabled: Boolean(authorization?.tenant_id && user?.user_id && (can("teams.view") || can("teams.manage_members"))),
  });
  const inboxTeams = Array.isArray(teamResponse) ? teamResponse.filter((team) => can("teams.manage_members", "team", team.team_id)) : [];
  const teamRequestQueries = useQueries({ queries: inboxTeams.map((team) => ({
    queryKey: ["rbac", "team-requests", authorization?.tenant_id ?? "", user?.user_id ?? "", team.team_id],
    queryFn: () => fetchTeamMembershipRequests(team.team_id),
    enabled: Boolean(authorization?.tenant_id && user?.user_id),
  })) });
  const teamRequests = teamRequestQueries.flatMap((query, index) => {
    const requests: TeamMembershipRequest[] = Array.isArray(query.data) ? query.data as TeamMembershipRequest[] : [];
    return requests.map((request) => ({ ...request, team_id: inboxTeams[index].team_id, team_name: inboxTeams[index].name }));
  });
  const teamInboxError = teamsError || teamRequestQueries.some((query) => query.isError);
  async function decide(requestId: number, decision: "approve" | "reject") {
    setBusyRequest(`permission:${requestId}`); setError(null);
    try {
      await resolvePermissionAccessRequest(requestId, decision);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["rbac", "organization-activity"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "my-permission-requests"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "permission-request-options"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "me"] }),
      ]);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update the request."); }
    finally { setBusyRequest(null); }
  }
  async function decideTeamRequest(teamId: string, requestId: number, decision: "approve" | "reject") {
    setBusyRequest(`team:${teamId}:${requestId}`); setError(null);
    try {
      await resolveTeamMembershipRequest(teamId, requestId, decision);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["rbac", "team-requests"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "team-members"] }),
        qc.invalidateQueries({ queryKey: ["rbac", "me"] }),
      ]);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update the department request."); }
    finally { setBusyRequest(null); }
  }
  const events = Array.isArray(data?.events) ? data.events : [];
  const pending = Array.isArray(data?.pending_requests) ? data.pending_requests : [];
  const activityRoleOptions = [...new Set(events.map(activityRoleName).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b));
  const filteredEvents = events.filter((event) => {
    const query = actorSearch.trim().toLowerCase();
    const matchesName = !query || event.actor_name.toLowerCase().includes(query) || (event.resource_name ?? "").toLowerCase().includes(query);
    const roleName = activityRoleName(event);
    const matchesRole = activityRoleFilter === "all" || roleName === activityRoleFilter;
    const matchesType = activityTypeFilter === "all" || activityCategory(event) === activityTypeFilter;
    const eventDate = event.created_at.slice(0, 10);
    const matchesDate = !activitySince || eventDate >= activitySince;
    return matchesName && matchesRole && matchesType && matchesDate;
  });
  return <div className="space-y-5">
    {error && <ErrorBox message={error} />}
    {isError && <ErrorBox message="Activity could not be loaded." />}
    {teamInboxError && <ErrorBox message="Some department membership requests could not be loaded." />}
    {isLoading || teamsLoading || teamRequestQueries.some((query) => query.isLoading) ? <section className="rounded-2xl p-5 text-sm" aria-live="polite" style={{ ...cardStyle, color: "var(--text-muted)" }}>Loading organisation requests and activity…</section> : <>
      <section className="rounded-2xl p-5 space-y-3" style={{ ...cardStyle, borderColor: pending.length + teamRequests.length ? "var(--accent)" : "var(--border)" }}>
        <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Request inbox</h2><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Department membership and permission requests that you can review.</p></div><span className={ui.permissionCount}>{pending.length + teamRequests.length} pending</span></div>
        {pending.length || teamRequests.length ? <div className="space-y-2">
          {pending.map((request: PendingPermissionAccessRequest) => <div key={`permission-${request.request_id}`} className="rounded-xl p-3" style={{ border: "1px solid var(--border)" }}><div className="flex flex-wrap items-start gap-3"><div className="min-w-0 flex-1"><span className={ui.badge}>Permission request</span><p className="mt-2 text-sm font-medium" style={{ color: "var(--text-primary)" }}>{request.requester_name} · {request.description || request.permission_key}</p><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{request.scope_type} · {new Date(request.requested_at).toLocaleString()}</p><p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>{request.reason}</p></div><div className="flex gap-2"><button disabled={busyRequest === `permission:${request.request_id}`} onClick={() => void decide(request.request_id, "approve")} className="rounded-lg px-2.5 py-1.5 text-xs" style={buttonStyle}>Approve</button><button disabled={busyRequest === `permission:${request.request_id}`} onClick={() => void decide(request.request_id, "reject")} className="rounded-lg px-2.5 py-1.5 text-xs" style={buttonStyle}>Reject</button></div></div></div>)}
          {teamRequests.map((request) => <div key={`team-${request.team_id}-${request.request_id}`} className="rounded-xl p-3" style={{ border: "1px solid var(--border)" }}><div className="flex flex-wrap items-start gap-3"><div className="min-w-0 flex-1"><span className={ui.badge}>Department membership</span><p className="mt-2 text-sm font-medium" style={{ color: "var(--text-primary)" }}>{request.display_name} · {request.team_name}</p><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Requested {new Date(request.requested_at).toLocaleString()}</p></div><div className="flex gap-2"><button disabled={busyRequest === `team:${request.team_id}:${request.request_id}`} onClick={() => void decideTeamRequest(request.team_id, request.request_id, "approve")} className="rounded-lg px-2.5 py-1.5 text-xs" style={buttonStyle}>Approve</button><button disabled={busyRequest === `team:${request.team_id}:${request.request_id}`} onClick={() => void decideTeamRequest(request.team_id, request.request_id, "reject")} className="rounded-lg px-2.5 py-1.5 text-xs" style={buttonStyle}>Reject</button></div></div></div>)}
        </div> : <p className="rounded-xl px-3 py-4 text-sm" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>There are no pending requests in the departments and permission scopes available to you.</p>}
      </section>
      {canViewActivity && <section className="rounded-2xl p-5 space-y-3" style={cardStyle}>
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Organisation activity</h2><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Recent role, membership, department and permission changes.</p></div><button type="button" disabled={!filteredEvents.length} onClick={() => downloadActivityCsv(filteredEvents)} className="rounded-lg px-3 py-2 text-xs font-medium disabled:opacity-50" style={buttonStyle}>Export filtered CSV</button></div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <input aria-label="Search activity by person or resource" value={actorSearch} onChange={(event) => setActorSearch(event.target.value)} placeholder="Search person or resource" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} />
          <select aria-label="Filter activity by role" value={activityRoleFilter} onChange={(event) => setActivityRoleFilter(event.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="all">All roles</option>{activityRoleOptions.map((roleName) => <option key={roleName} value={roleName}>{roleName}</option>)}</select>
          <select aria-label="Filter activity type" value={activityTypeFilter} onChange={(event) => setActivityTypeFilter(event.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="all">All activity</option><option value="role">Role changes</option><option value="membership">Membership</option><option value="department">Departments</option><option value="permission">Permissions</option><option value="organisation">Organisation settings</option></select>
          <label className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>Since<input aria-label="Activity since date" type="date" value={activitySince} onChange={(event) => setActivitySince(event.target.value)} className="min-w-0 flex-1 rounded-lg px-2 py-2 text-sm" style={inputStyle} /></label>
        </div>
        {filteredEvents.length ? <div className={ui.activityTimeline}>{filteredEvents.map((event: OrganizationActivityEvent) => <div key={event.event_id} className={ui.activityEvent}><div className="flex flex-wrap items-start gap-2"><div className="min-w-0 flex-1"><p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{activityActionLabel(event.action)}</p><p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>{event.actor_name} · {activityResourceLabel(event.resource_type)}{event.resource_name ? ` · ${event.resource_name}` : ""}</p></div><time className="text-xs" style={{ color: "var(--text-muted)" }}>{new Date(event.created_at).toLocaleString()}</time></div>{Object.keys(event.details).length > 0 && <p className="mt-1 break-words text-xs" style={{ color: "var(--text-muted)" }}>{Object.entries(event.details).map(([key, value]) => `${key}: ${String(value)}`).join(" · ")}</p>}</div>)}</div> : <p className="text-sm" style={{ color: "var(--text-muted)" }}>{events.length ? "No activity matches these filters." : "No organisation activity has been recorded yet."}</p>}
      </section>
      }
    </>}
  </div>;
}

function PlatformPanel() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { can, authorization } = useAuthorization();
  const [name, setName] = useState("");
  const [editName, setEditName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [roleUserId, setRoleUserId] = useState("");
  const [roleId, setRoleId] = useState("");
  const [platformAssignmentRoleId, setPlatformAssignmentRoleId] = useState("");
  const [platformTargetEmail, setPlatformTargetEmail] = useState("");
  const [platformRoleId, setPlatformRoleId] = useState("");
  const [platformPermissionGrants, setPlatformPermissionGrants] = useState<PermissionGrant[]>([]);
  const [ownerInvitationUrl, setOwnerInvitationUrl] = useState("");
  const [permissionResource, setPermissionResource] = useState("");
  const [permissionAction, setPermissionAction] = useState("");
  const [permissionDescription, setPermissionDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const canView = can("organizations.view", "platform");
  const canViewMembers = can("users.view", "platform");
  const { data: organizations = [] } = useQuery<PlatformOrganization[]>({ queryKey: ["rbac", "platform-organizations", authorization?.tenant_id ?? "", user?.user_id ?? ""], queryFn: fetchPlatformOrganizations, enabled: canView });
  const selectedId = organizations.some((item) => item.tenant_id === organizationId) ? organizationId : organizations[0]?.tenant_id ?? "";
  // eslint-disable-next-line react-hooks/set-state-in-effect -- keep the editable name aligned with the selected organization
  useEffect(() => { setEditName(organizations.find((item) => item.tenant_id === selectedId)?.name ?? ""); }, [organizations, selectedId]);
  const { data: members = [] } = useQuery<PlatformOrganizationMember[]>({ queryKey: ["rbac", "platform-members", authorization?.tenant_id ?? "", user?.user_id ?? "", selectedId], queryFn: () => fetchPlatformOrganizationMembers(selectedId), enabled: Boolean(selectedId) && canViewMembers });
  const { data: roles = [] } = useQuery<RbacRole[]>({ queryKey: ["rbac", "platform-roles", authorization?.tenant_id ?? "", user?.user_id ?? "", selectedId], queryFn: () => fetchPlatformOrganizationRoles(selectedId), enabled: Boolean(selectedId) && can("roles.view", "platform") });
  const { data: platformRoles = [] } = useQuery<RbacRole[]>({ queryKey: ["rbac", "platform-role-catalogue", authorization?.tenant_id ?? "", user?.user_id ?? ""], queryFn: fetchPlatformRoles, enabled: can("roles.view", "platform") });
  const { data: platformAssignments = [] } = useQuery({ queryKey: ["rbac", "platform-assignments", authorization?.tenant_id ?? "", user?.user_id ?? ""], queryFn: fetchPlatformAssignments, enabled: can("roles.view", "platform") });
  const { data: permissions = [] } = useQuery<RbacPermission[]>({ queryKey: ["rbac", "platform-permissions", authorization?.tenant_id ?? "", user?.user_id ?? ""], queryFn: fetchRbacPermissions, enabled: can("permissions.view", "platform") });
  const selectedPlatformRole = platformRoles.find((role) => String(role.id) === platformRoleId);
  async function run(action: () => Promise<unknown>, message?: string) {
    setBusy(true); setError(null); setNotice("");
    try { await action(); if (message) setNotice(message); await Promise.all([qc.invalidateQueries({ queryKey: ["rbac", "platform-organizations"] }), qc.invalidateQueries({ queryKey: ["rbac", "platform-members"] }), qc.invalidateQueries({ queryKey: ["rbac", "platform-assignments"] }), qc.invalidateQueries({ queryKey: ["rbac", "platform-role-catalogue"] }), qc.invalidateQueries({ queryKey: ["rbac", "platform-permissions"] }), qc.invalidateQueries({ queryKey: ["rbac", "me"] })]); }
    catch (err) { setError(err instanceof Error ? err.message : "Platform operation failed"); }
    finally { setBusy(false); }
  }
  return <div className="space-y-5"><ErrorBox message={error} />{notice && <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>{notice}</div>}
    {can("permissions.register", "platform") && <section className="rounded-2xl p-5 space-y-3" style={cardStyle}><div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Register permission</h2><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Add an action to the shared permission catalogue for future role configuration.</p></div><form className="grid gap-2 md:grid-cols-[1fr_1fr_1.5fr_auto]" onSubmit={(event) => { event.preventDefault(); void run(async () => { await registerRbacPermission({ resource: permissionResource.trim().toLowerCase(), action: permissionAction.trim().toLowerCase(), description: permissionDescription.trim() || undefined }); setPermissionResource(""); setPermissionAction(""); setPermissionDescription(""); }, "Permission registered."); }}><input required pattern="[a-z][a-z0-9_.-]{0,79}" maxLength={80} aria-label="Permission resource" value={permissionResource} onChange={(e) => setPermissionResource(e.target.value)} placeholder="Resource" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><input required pattern="[a-z][a-z0-9_.-]{0,79}" maxLength={80} aria-label="Permission action" value={permissionAction} onChange={(e) => setPermissionAction(e.target.value)} placeholder="Action" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><input maxLength={500} aria-label="Permission description" value={permissionDescription} onChange={(e) => setPermissionDescription(e.target.value)} placeholder="Description (optional)" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><button disabled={busy} className="rounded-lg px-3 py-2 text-sm text-white" style={{ background: "var(--accent)" }}>Register</button></form></section>}
    {can("roles.view", "platform") && <section className="rounded-2xl p-5 space-y-3" style={cardStyle}><div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Platform administrators</h2><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Platform roles are independent of organisation memberships. Bootstrap access is configured during the RBAC migration.</p></div>{can("roles.assign", "platform") && <form className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => { event.preventDefault(); void run(async () => { await assignPlatformSystemRole(platformTargetEmail.trim().toLowerCase(), Number(platformAssignmentRoleId)); setPlatformTargetEmail(""); setPlatformAssignmentRoleId(""); }, "Platform role assigned."); }}><input required type="email" aria-label="Target platform account email" value={platformTargetEmail} onChange={(e) => setPlatformTargetEmail(e.target.value)} placeholder="Account email" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><select required aria-label="Platform role to assign" value={platformAssignmentRoleId} onChange={(e) => setPlatformAssignmentRoleId(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="">Select role</option>{platformRoles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select><button disabled={busy || !platformTargetEmail || !platformAssignmentRoleId} className="rounded-lg px-3 py-2 text-sm" style={buttonStyle}>Assign</button></form>}<div className="divide-y" style={{ borderColor: "var(--border)" }}>{platformAssignments.map((assignment) => <div key={assignment.assignment_id} className="flex flex-wrap items-center gap-2 py-2"><div className="min-w-0 flex-1"><p className="text-sm" style={{ color: "var(--text-primary)" }}>{assignment.display_name}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{assignment.email} · {assignment.role_name}</p></div>{can("roles.revoke", "platform") && <button disabled={busy} onClick={() => { if (window.confirm(`Revoke ${assignment.role_name} from ${assignment.email}?`)) void run(() => revokePlatformSystemRole(assignment.email, assignment.role_id), "Platform role revoked."); }} className="rounded-lg px-2.5 py-1.5 text-xs" style={{ ...buttonStyle, color: "var(--status-error-text)" }}>Revoke</button>}</div>)}{platformAssignments.length === 0 && <p className="py-3 text-sm" style={{ color: "var(--text-muted)" }}>No active platform role assignments.</p>}</div></section>}
    {can("organizations.create", "platform") && <section className="rounded-2xl p-5 space-y-3" style={cardStyle}><div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Create organisation</h2><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>The owner receives a one-time invitation link. Share it with the exact email address entered.</p></div><form className="grid gap-2 md:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => { event.preventDefault(); void run(async () => { const result = await createPlatformOrganization(name.trim(), ownerEmail.trim().toLowerCase()); setNotice("Organisation created. Copy the one-time owner invitation link below."); setOwnerInvitationUrl(`${window.location.origin}/signup?invite_token=${encodeURIComponent(result.owner_invitation.invite_token)}`); setName(""); setOwnerEmail(""); }); }}><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Organisation name" aria-label="Organisation name" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><input required type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="Owner email" aria-label="Owner email" className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><button disabled={busy} className="rounded-lg px-3 py-2 text-sm text-white" style={{ background: "var(--accent)" }}>Create</button></form>{ownerInvitationUrl && <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="min-w-0 text-xs font-medium" style={{ color: "var(--text-secondary)" }}>One-time owner invitation link<input readOnly value={ownerInvitationUrl} className="mt-1 w-full rounded-lg px-3 py-2 text-xs" style={inputStyle} /></label><button type="button" onClick={() => { void navigator.clipboard.writeText(ownerInvitationUrl).then(() => setNotice("Owner invitation link copied."), () => setError("Clipboard access was blocked. Select and copy the invitation link manually.")); }} className="self-end rounded-lg px-3 py-2 text-xs" style={buttonStyle}>Copy link</button></div>}</section>}
    {canView && <section className="rounded-2xl p-5 space-y-4" style={cardStyle}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Platform organisations</h2><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Platform operations are checked independently from organisation membership.</p></div><select aria-label="Selected organisation" value={selectedId} onChange={(e) => setOrganizationId(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="">Choose organisation</option>{organizations.map((org) => <option key={org.tenant_id} value={org.tenant_id}>{org.name}{org.is_active ? "" : " · suspended"}</option>)}</select></div>
      {selectedId && <><div className="flex flex-wrap gap-2">{can("organizations.update", "platform") && <><form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (editName.trim()) void run(() => updatePlatformOrganization(selectedId, { name: editName.trim() }), "Organisation name updated."); }}><input aria-label="Update organisation name" required maxLength={120} value={editName} onChange={(e) => setEditName(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle} /><button disabled={busy || !editName.trim()} className="rounded-lg px-3 py-2 text-xs" style={buttonStyle}>Save name</button></form><button disabled={busy} onClick={() => { const org = organizations.find((item) => item.tenant_id === selectedId); if (org) void run(() => updatePlatformOrganization(selectedId, { is_active: !org.is_active }), org.is_active ? "Organisation suspended." : "Organisation activated."); }} className="rounded-lg px-3 py-2 text-xs" style={buttonStyle}>{organizations.find((item) => item.tenant_id === selectedId)?.is_active ? "Suspend organisation" : "Activate organisation"}</button></>}{can("organizations.manage_owners", "platform") && canViewMembers && <><select aria-label="New owner" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="">Select active owner</option>{members.filter((member) => member.is_active).map((member) => <option key={member.user_id} value={member.user_id}>{member.display_name} · {member.email}</option>)}</select><button disabled={busy || !ownerId} onClick={() => { if (window.confirm("Transfer organisation ownership to this member?")) void run(() => transferPlatformOrganizationOwner(selectedId, ownerId), "Organisation owner updated."); }} className="rounded-lg px-3 py-2 text-xs" style={buttonStyle}>Transfer owner</button></>}</div>
        {can("roles.assign", "platform") && can("roles.view", "platform") && canViewMembers && <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><select aria-label="Member for platform role assignment" value={roleUserId} onChange={(e) => setRoleUserId(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="">Select member</option>{members.filter((member) => member.is_active && !member.is_owner).map((member) => <option key={member.user_id} value={member.user_id}>{member.display_name}</option>)}</select><select aria-label="Platform assigned role" value={roleId} onChange={(e) => setRoleId(e.target.value)} className="rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="">Select role</option>{roles.filter((role) => role.is_active && role.key !== "owner" && role.key !== "super_admin").map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select><button disabled={busy || !roleUserId || !roleId} onClick={() => void run(() => platformAssignRole(selectedId, { target_user_id: roleUserId, role_id: Number(roleId), scope_type: "organization" }), "Organisation role assigned.")} className="rounded-lg px-3 py-2 text-xs" style={buttonStyle}>Assign role</button></div>}
        {(can("permissions.grant", "platform") || can("permissions.revoke", "platform")) && can("permissions.view", "platform") && <div className="space-y-3 rounded-xl p-3" style={{ border: "1px solid var(--border)" }}><div><h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Configure role permissions</h3><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Changes apply to the selected built-in role at its defined scope.</p></div><select aria-label="Role for permission configuration" value={platformRoleId} onChange={(e) => { const next = platformRoles.find((item) => String(item.id) === e.target.value); setPlatformRoleId(e.target.value); setPlatformPermissionGrants(next?.permissions ?? []); }} className="w-full rounded-lg px-3 py-2 text-sm" style={inputStyle}><option value="">Select role</option>{platformRoles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select>{selectedPlatformRole && <><div className="max-h-64 overflow-auto space-y-1">{permissions.map((permission) => { const scopes: Array<{ key: PermissionGrant["scope_type"]; label: string }> = selectedPlatformRole.scope_type === "platform" ? [{ key: "platform", label: "platform" }] : [{ key: "organization" as const, label: "organisation" }, { key: "team" as const, label: "department" }, { key: "resource" as const, label: "resource" }].filter((scope) => permission.grantable_scopes.includes(scope.key) || platformPermissionGrants.some((grant) => grant.key === permission.key && grant.scope_type === scope.key)); return <div key={permission.key} className="flex flex-wrap items-center gap-2 py-1 text-xs" style={{ color: "var(--text-primary)" }}><span className="min-w-36 flex-1" title={permission.description}>{permission.key}</span>{scopes.map((scope) => { const checked = platformPermissionGrants.some((grant) => grant.key === permission.key && grant.scope_type === scope.key); return <label key={scope.key} className="flex items-center gap-1"><input type="checkbox" disabled={busy || (!checked && !can("permissions.grant", "platform")) || (checked && (!can("permissions.revoke", "platform") || selectedPlatformRole.key === "super_admin"))} checked={checked} onChange={(e) => setPlatformPermissionGrants((current) => e.target.checked ? current.some((grant) => grant.key === permission.key && grant.scope_type === scope.key) ? current : [...current, { key: permission.key, scope_type: scope.key }] : current.filter((grant) => grant.key !== permission.key || grant.scope_type !== scope.key))} />{scope.label}</label>; })}</div>; })}</div><button disabled={busy} onClick={() => { const current = selectedPlatformRole.permissions; const grants = platformPermissionGrants.filter((item) => !current.some((old) => old.key === item.key && old.scope_type === item.scope_type)); const revokes = current.filter((item) => !platformPermissionGrants.some((next) => next.key === item.key && next.scope_type === item.scope_type)); void run(async () => { if (grants.length && can("permissions.grant", "platform")) await grantPlatformRolePermissions(selectedPlatformRole.id, grants); if (revokes.length && can("permissions.revoke", "platform")) await revokePlatformRolePermissions(selectedPlatformRole.id, revokes); await qc.invalidateQueries({ queryKey: ["rbac", "platform-role-catalogue"] }); }, "Role permissions updated."); }} className="rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>Save permissions</button></>}</div>}
        <div className="divide-y" style={{ borderColor: "var(--border)" }}>{members.map((member) => <div key={member.user_id} className="flex flex-wrap items-center gap-2 py-2"><div className="min-w-0 flex-1"><p className="text-sm" style={{ color: "var(--text-primary)" }}>{member.display_name}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{member.email} · {member.is_owner ? "Owner" : member.membership_role}</p></div>{member.is_owner && <span className="text-xs" style={{ color: "var(--accent)" }}>Owner</span>}{(member.rbac_roles ?? []).filter((role) => roles.some((item) => item.id === role.role_id) && role.key !== "owner" && role.key !== "super_admin").map((role) => <span key={role.role_id} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs" style={{ background: "var(--surface-hover)", color: "var(--text-secondary)" }}>{role.name}{can("roles.revoke", "platform") && <button aria-label={`Revoke ${role.name} from ${member.display_name}`} disabled={busy} onClick={() => void run(() => platformRevokeRole(selectedId, { target_user_id: member.user_id, role_id: role.role_id, scope_type: "organization" }), "Organisation role revoked.")}>×</button>}</span>)}</div>)}{members.length === 0 && <p className="py-3 text-sm" style={{ color: "var(--text-muted)" }}>No active members.</p>}</div>
      </>}
    </section>}
  </div>;
}

export default function AccessControlPanels({ panel }: Props) {
  const content = panel === "teams" ? <TeamPanel />
    : panel === "roles" ? <RolesPanel />
    : panel === "my_access" ? <MyAccessPanel />
    : panel === "activity" ? <ActivityPanel />
    : <PlatformPanel />;
  return <div className={ui.panels}>{content}</div>;
}

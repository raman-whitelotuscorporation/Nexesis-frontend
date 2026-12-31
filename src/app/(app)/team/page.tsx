"use client";

import { useCallback, useEffect, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useAuthorization } from "@/hooks/useAuthorization";
import AccessControlPanels from "@/components/AccessControlPanels";
import { MemberAvatar, OrganisationIcon } from "@/components/OrganisationUI";
import ui from "@/components/WorkspaceUI.module.css";
import {
  fetchOrganization,
  fetchOrganizationMembers,
  fetchOrganizationInvitations,
  fetchDocuments,
  fetchTeams,
  fetchTeamMembers,
  inviteOrganizationMember,
  reissueOrganizationInvitation,
  updateOrganizationMemberRole,
  fetchRbacRoles,
  removeOrganizationMember,
  type OrganizationSummary,
  type OrganizationMember,
  type OrganizationInvitation,
  type RbacRole,
  type RbacTeam,
  type TeamMember,
} from "@/lib/api";
import type { KBDocument } from "@/types/chat";

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function primaryMemberRole(member: OrganizationMember) {
  const roles = Array.isArray(member.rbac_roles) ? member.rbac_roles : [];
  return [...roles].sort((left, right) => right.authority_level - left.authority_level)[0]
    ?? roles.find((role) => role.key === member.role.toLowerCase());
}

function SetupStep({ title, description, done, actionLabel, onClick, href }: {
  title: string;
  description: string;
  done: boolean;
  actionLabel: string;
  onClick?: () => void;
  href?: string;
}) {
  const action = done
    ? <span className="shrink-0 text-xs font-medium" style={{ color: "var(--status-success-text)" }}>Completed</span>
    : href
      ? <a href={href} className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>{actionLabel}</a>
      : <button type="button" onClick={onClick} className="shrink-0 rounded-lg px-3 py-2 text-xs font-semibold" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>{actionLabel}</button>;
  return <div className={ui.setupStep}>
    <span className={done ? ui.setupCheckDone : ui.setupCheckPending} aria-label={done ? "Complete" : "Not complete"}>{done ? "✓" : ""}</span>
    <div className="min-w-0 flex-1"><h3 className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{title}</h3><p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>{description}</p></div>
    {action}
  </div>;
}

export default function TeamPage() {
  const { user, authState } = useAuth();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState("");
  const [inviteUrls, setInviteUrls] = useState<Array<{ email: string; url: string }>>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberRoleFilter, setMemberRoleFilter] = useState("all");
  const [selectedMember, setSelectedMember] = useState<OrganizationMember | null>(null);
  const [dismissedSetupTenant, setDismissedSetupTenant] = useState("");
  const [checkedSetupTenant, setCheckedSetupTenant] = useState("");
  const [section, setSection] = useState<"people" | "teams" | "roles" | "my_access" | "activity" | "platform">("people");
  const { can, isLoading: loadingAuthorization, authorization } = useAuthorization();

  const enabled = authState === "authenticated";

  const { data: organization, isLoading: loadingOrg } = useQuery<OrganizationSummary>({
    queryKey: ["organization", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: fetchOrganization,
    enabled,
  });

  const canInvite = can("users.invite", "organization");
  const canAssignRole = can("users.assign_role", "organization");
  const canRemoveMember = can("users.remove", "organization");
  const hasPlatformAccess = [
    "organizations.view", "organizations.create", "organizations.update", "organizations.manage_owners",
    "users.view", "users.assign_role", "roles.view", "roles.create", "roles.update", "roles.delete",
    "roles.assign", "roles.revoke", "permissions.view", "permissions.register", "permissions.grant", "permissions.revoke",
  ].some((permission) => can(permission, "platform"));
  const assignments = Array.isArray(authorization?.assignments) ? authorization.assignments : [];
  const hasTeamScopedAccess = assignments.some((assignment) =>
    assignment.assignment_scope_type === "team"
    && Array.isArray(assignment.permissions)
    && assignment.permissions.some((grant) => grant.key === "teams.view" || grant.key === "teams.manage_members")
  ) ?? false;
  const hasOrganizationManagerRole = assignments.some((assignment) =>
    assignment.assignment_scope_type === "organization"
    && assignment.role_key === "manager"
    && Array.isArray(assignment.permissions)
    && assignment.permissions.some((grant) => grant.scope_type === "team")
  ) ?? false;
  const currentOrganizationAssignment = assignments
    .filter((assignment) => assignment.assignment_scope_type === "organization")
    .sort((left, right) => right.authority_level - left.authority_level)[0];
  const currentOrganizationRole = (organization?.owner_user_id === user?.user_id || currentOrganizationAssignment?.role_key === "owner")
    ? "Owner"
    : currentOrganizationAssignment?.role_name ?? organization?.membership_role ?? "Member";
  const isOrganizationOwner = organization?.owner_user_id === user?.user_id || assignments.some((assignment) => assignment.role_key === "owner");
  const canViewMembers = can("users.view", "organization") || hasTeamScopedAccess || hasOrganizationManagerRole;

  const { data: memberResponse, isLoading: loadingMembers } = useQuery<OrganizationMember[]>({
    queryKey: ["organizationMembers", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: fetchOrganizationMembers,
    enabled: enabled && Boolean(organization) && canViewMembers,
  });
  const members = Array.isArray(memberResponse)
    ? memberResponse.filter((member): member is OrganizationMember => Boolean(
      member && typeof member.user_id === "string" && typeof member.email === "string",
    ))
    : [];

  const { data: invitations = [] } = useQuery<OrganizationInvitation[]>({
    queryKey: ["organizationInvitations", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: fetchOrganizationInvitations,
    enabled: enabled && Boolean(organization) && can("users.invite", "organization"),
  });

  const { data: roles = [], isLoading: loadingRoles } = useQuery<RbacRole[]>({
    queryKey: ["rbac", "roles", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: () => fetchRbacRoles(),
    enabled: enabled && Boolean(organization) && (canInvite || canAssignRole),
  });
  const { data: setupTeamsResponse = [] } = useQuery<RbacTeam[]>({
    queryKey: ["rbac", "teams", authorization?.tenant_id ?? "", user?.user_id ?? ""],
    queryFn: fetchTeams,
    enabled: enabled && Boolean(organization) && (isOrganizationOwner || Boolean(selectedMember)) && can("teams.view"),
  });
  const setupTeams = Array.isArray(setupTeamsResponse) ? setupTeamsResponse : [];
  const setupTeamMemberQueries = useQueries({ queries: setupTeams.map((team) => ({
    queryKey: ["rbac", "team-members", authorization?.tenant_id ?? "", user?.user_id ?? "", team.team_id],
    queryFn: () => fetchTeamMembers(team.team_id),
    enabled: Boolean(organization) && (isOrganizationOwner || Boolean(selectedMember)) && can("teams.view", "team", team.team_id),
  })) });
  const { data: setupDocumentsResponse = [] } = useQuery<KBDocument[]>({
    queryKey: ["documents", "owner-setup"],
    queryFn: () => fetchDocuments(200, 0),
    enabled: enabled && isOrganizationOwner && can("documents.view"),
  });
  const setupDocuments = Array.isArray(setupDocumentsResponse) ? setupDocumentsResponse : [];
  const setupSteps = [
    organization ? organization.member_count > 1 || invitations.length > 0 : false,
    setupTeams.length > 0,
    setupTeamMemberQueries.some((query) => ((query.data as TeamMember[] | undefined)?.length ?? 0) > 1),
    setupDocuments.some((document) => document.company_visible || (document.visibility && document.visibility !== "private")),
  ];
  const setupComplete = setupSteps.every(Boolean);
  useEffect(() => {
    const tenantId = organization?.tenant_id;
    if (!tenantId || !isOrganizationOwner) return;
    const storageKey = `nexesis:owner-setup-complete:${tenantId}`;
    const timeout = window.setTimeout(() => {
      try {
        if (localStorage.getItem(storageKey) === "complete") setDismissedSetupTenant(tenantId);
        else if (setupComplete) {
          localStorage.setItem(storageKey, "complete");
          setDismissedSetupTenant(tenantId);
        }
      } catch {
        if (setupComplete) setDismissedSetupTenant(tenantId);
      }
      setCheckedSetupTenant(tenantId);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [organization?.tenant_id, isOrganizationOwner, setupComplete]);
  const assignableOrganizationRoles = roles.filter((role) => role.can_assign_organization);
  const selectedInviteRoleId = assignableOrganizationRoles.some((role) => String(role.id) === inviteRoleId)
    ? inviteRoleId
    : String(assignableOrganizationRoles[0]?.id ?? "");

  const loading = loadingOrg || loadingMembers || loadingAuthorization || ((canInvite || canAssignRole) && loadingRoles);
  const sections = [
    { key: "people" as const, label: "People", description: "Members and invitations", visible: Boolean(organization) && canViewMembers },
    { key: "teams" as const, label: "Departments", description: "Teams and membership", visible: can("teams.view", "organization") || can("teams.manage_members", "organization") || can("teams.create", "organization") || hasTeamScopedAccess || hasOrganizationManagerRole },
    { key: "my_access" as const, label: "My access", description: "Your assigned permissions", visible: Boolean(organization) && assignments.length > 0 },
    { key: "roles" as const, label: "Roles", description: "Roles and responsibilities", visible: Boolean(organization) && (can("roles.view", "organization") || can("roles.create", "organization") || can("roles.assign", "organization") || can("users.assign_role", "organization")) },
    { key: "activity" as const, label: "Activity", description: "Recent workspace changes", visible: Boolean(organization) && (can("activity.view", "organization") || can("teams.manage_members")) },
    { key: "platform" as const, label: "Platform", description: "Platform administration", visible: hasPlatformAccess },
  ].filter((item) => item.visible);
  const activeSection = sections.some((item) => item.key === section) ? section : sections[0]?.key ?? "people";
  const memberRoleOptions = [...new Map(members.map((member) => {
    const legacyRole = typeof member.role === "string" ? member.role : "MEMBER";
    const role = primaryMemberRole(member);
    const key = role?.key ?? legacyRole.toLowerCase();
    return [key, { key, name: role?.name ?? legacyRole }] as const;
  })).values()].sort((a, b) => a.name.localeCompare(b.name));
  const filteredMembers = members.filter((member) => {
    const legacyRole = typeof member.role === "string" ? member.role : "MEMBER";
    const role = primaryMemberRole(member);
    const matchesRole = memberRoleFilter === "all" || (role?.key ?? legacyRole.toLowerCase()) === memberRoleFilter;
    const query = memberSearch.trim().toLowerCase();
    const matchesSearch = !query || (member.display_name ?? "").toLowerCase().includes(query) || member.email.toLowerCase().includes(query);
    return matchesRole && matchesSearch;
  });
  useEffect(() => {
    if (!selectedMember) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setSelectedMember(null); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedMember]);
  useEffect(() => {
    if (!inviteOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setInviteOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [inviteOpen]);

  const invalidate = useCallback(() => {
    qc.invalidateQueries({ queryKey: ["organization"] });
    qc.invalidateQueries({ queryKey: ["organizationMembers"] });
    qc.invalidateQueries({ queryKey: ["organizationInvitations"] });
  }, [qc]);

  async function submitInvite(event: React.FormEvent) {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();
    const inviteEmails = [...new Set(normalized.split(/[\s,;]+/).filter(Boolean))];
    const invalidEmails = inviteEmails.filter((address) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address));
    if (!inviteEmails.length || !selectedInviteRoleId) return;
    if (invalidEmails.length) { setError(`Check these email addresses: ${invalidEmails.join(", ")}`); return; }
    setBusy(true); setError(null); setNotice(""); setInviteUrls([]);
    try {
      const created: Array<{ email: string; url: string }> = [];
      const failed: string[] = [];
      for (const address of inviteEmails) {
        try {
          const invite = await inviteOrganizationMember(address, Number(selectedInviteRoleId));
          created.push({ email: invite.email, url: `${window.location.origin}/signup?invite_token=${encodeURIComponent(invite.invite_token)}` });
        } catch { failed.push(address); }
      }
      setInviteUrls(created);
      if (created.length) setEmail("");
      setNotice(created.length ? `${created.length} invitation${created.length === 1 ? "" : "s"} created. Share each one-time link with its matching email address.` : "");
      setError(failed.length ? `Could not create invitations for: ${failed.join(", ")}` : null);
      invalidate();
    } finally { setBusy(false); }
  }

  function openInviteDialog() {
    setSection("people");
    setError(null);
    setNotice("");
    setInviteUrls([]);
    setInviteOpen(true);
  }

  async function changeRole(member: OrganizationMember, roleId: number) {
    setBusy(true); setError(null); setNotice("");
    try {
      await updateOrganizationMemberRole(member.user_id, roleId);
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update member role");
    } finally { setBusy(false); }
  }

  async function removeMember(member: OrganizationMember) {
    const confirmed = window.confirm(`Remove ${member.display_name} (${member.email})? Their organisation access will be revoked and their account will be deactivated.`);
    if (!confirmed) return;
    setBusy(true); setError(null); setNotice("");
    try {
      await removeOrganizationMember(member.user_id);
      setNotice(`${member.display_name} has been deactivated and removed from the organisation.`);
      setSelectedMember((current) => current?.user_id === member.user_id ? null : current);
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove organisation member");
    } finally { setBusy(false); }
  }

  async function copyInvite(url: string) {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Invitation link copied.");
    } catch {
      setError("Clipboard access was blocked. Select and copy the invitation link manually.");
    }
  }

  async function reissueInvite(invitation: OrganizationInvitation) {
    setBusy(true); setError(null); setNotice(""); setInviteUrls([]);
    try {
      const updated = await reissueOrganizationInvitation(invitation.invitation_id);
      const url = `${window.location.origin}/signup?invite_token=${encodeURIComponent(updated.invite_token)}`;
      setInviteUrls([{ email: updated.email, url }]);
      setNotice(`A new invitation link was issued for ${updated.email}. The previous link is no longer valid.`);
      setInviteOpen(true);
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reissue invitation");
    } finally { setBusy(false); }
  }

  return (
    <>
      <div aria-hidden={inviteOpen || undefined} inert={inviteOpen} className={`flex-1 min-h-0 overflow-y-auto ${ui.page}`}>
        <div className={`${ui.content} space-y-5`}>
          <header className={ui.hero}>
            <div className={ui.identity}>
              <div className={ui.identityIcon}><OrganisationIcon name="building" className="h-6 w-6" /></div>
              <div className="min-w-0 space-y-1">
                <p className={ui.eyebrow}>Organisation workspace</p>
                <h1 className={ui.title}>{organization?.name ?? "Organisation"}</h1>
                <p className={ui.description}>Manage your colleagues, departments and workspace settings.</p>
                {organization && <details className="text-xs" style={{ color: "var(--text-secondary)" }}><summary className="cursor-pointer w-fit">Organisation details</summary><p className="mt-1 break-all">ID: {organization.tenant_id}</p></details>}
              </div>
            </div>
            {organization && <div className={ui.stats}>
              <div className={ui.stat}><p className={ui.statValue}>{organization.member_count}</p><p className={ui.statLabel}>Active members</p></div>
              <div className={ui.stat}><p className={ui.statValue}>{currentOrganizationRole}</p><p className={ui.statLabel}>Your role</p></div>
              {canInvite && <button type="button" onClick={openInviteDialog} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white" style={{ background: "var(--accent)" }}><OrganisationIcon name="plus" />Invite member</button>}
            </div>}
          </header>

          {!loading && sections.length > 1 && <nav aria-label="Organisation sections" className={ui.nav}>
            {sections.map((item) => <button
              key={item.key}
              type="button"
              aria-current={activeSection === item.key ? "page" : undefined}
              aria-label={`${item.label}: ${item.description}`}
              title={item.description}
              onClick={() => setSection(item.key)}
              className={ui.navButton}
            >
              <span className={ui.navIcon}><OrganisationIcon name={item.key} /></span>
              <span className={ui.navText}>
                <span className={ui.navLabel}>{item.label}</span>
                <span className={ui.navDescription}>{item.description}</span>
              </span>
            </button>)}
          </nav>}

          {isOrganizationOwner && organization && checkedSetupTenant === organization.tenant_id && dismissedSetupTenant !== organization.tenant_id && !setupComplete && <section className={ui.setupCard} aria-labelledby="owner-setup-title">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className={ui.eyebrow}>Workspace setup</p><h2 id="owner-setup-title" className="mt-1 text-base font-semibold" style={{ color: "var(--text-primary)" }}>Get your organisation ready</h2><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>A few steps to help your colleagues get started.</p></div><span className={ui.permissionCount}>{setupSteps.filter(Boolean).length} of 4 complete</span></div>
            <div className={ui.setupSteps}>
              <SetupStep title="Invite people" description="Bring your colleagues into this workspace." done={setupSteps[0]} actionLabel="Invite people" onClick={openInviteDialog} />
              <SetupStep title="Create a department" description="Organise members around the work they do." done={setupSteps[1]} actionLabel="Open departments" onClick={() => setSection("teams")} />
              <SetupStep title="Add members" description="Add colleagues to the departments they work in." done={setupSteps[2]} actionLabel="Manage members" onClick={() => setSection("teams")} />
              <SetupStep title="Share a first document" description="Add a document in Chat, then choose who can access it." done={setupSteps[3]} actionLabel="Open Chat" href="/app" />
            </div>
          </section>}

          {error && !inviteOpen && <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "var(--status-error-bg)", border: "1px solid var(--status-error-border)", color: "var(--status-error-text)" }}>{error}</div>}
          {notice && !inviteOpen && <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>{notice}</div>}

          {loading ? (
            <div className="rounded-2xl p-8 text-sm" style={{ background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>Loading organisation…</div>
          ) : organization ? (
            <>
              {activeSection === "people" && organization && canViewMembers && <>

              <section className="rounded-2xl overflow-hidden" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
                <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid var(--border)" }}>
                  <div><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Members</h2><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{can("users.view", "organization") ? "Active colleagues in this organisation" : "Members of departments you manage"}</p></div>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>{members.length} colleagues</span>
                </div>
                <div className="grid gap-2 border-b px-5 py-3 sm:grid-cols-[1fr_220px]" style={{ borderColor: "var(--border)" }}>
                  <input aria-label="Search members by name or email" value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Search name or email" className="rounded-lg px-3 py-2 text-sm" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }} />
                  <select aria-label="Filter members by role" value={memberRoleFilter} onChange={(event) => setMemberRoleFilter(event.target.value)} className="rounded-lg px-3 py-2 text-sm" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
                    <option value="all">All roles</option>
                    {memberRoleOptions.map((role) => <option key={role.key} value={role.key}>{role.name}</option>)}
                  </select>
                </div>
                <div role="table" aria-label="Organisation members" className="w-full">
                  <div role="row" className={`${ui.directoryRow} ${ui.directoryHead}`}>
                    {["Member", "Email", "Role", "Joined", "Actions"].map((label) => <span role="columnheader" key={label}>{label}</span>)}
                  </div>
                  {filteredMembers.map((member) => {
                    const currentRole = primaryMemberRole(member);
                    const memberRoleLabel = member.is_owner ? "Owner" : currentRole?.name ?? member.role;
                    const displayName = typeof member.display_name === "string" && member.display_name.trim() ? member.display_name : member.email;
                    return <div role="row" key={member.user_id} className={ui.directoryRow}>
                      <div role="cell" className="min-w-0"><button type="button" onClick={() => setSelectedMember(member)} className="flex min-w-0 items-center gap-3 rounded-lg text-left focus-visible:outline-2" style={{ outlineColor: "var(--accent)" }}><MemberAvatar name={displayName} /><span className="min-w-0"><span className="block truncate text-sm font-medium" style={{ color: "var(--text-primary)" }}>{displayName}{member.user_id === user?.user_id ? " (you)" : ""}</span>{member.is_owner && <span className={ui.badge}>Organisation owner</span>}</span></button></div>
                      <div role="cell" className="min-w-0"><span className={ui.mobileLabel}>Email </span><span className="break-all text-sm" style={{ color: "var(--text-secondary)" }}>{member.email}</span></div>
                      <div role="cell"><span className={ui.mobileLabel}>Role </span><span className={ui.badge}>{memberRoleLabel}</span></div>
                      <div role="cell" className="text-sm" style={{ color: "var(--text-secondary)" }}><span className={ui.mobileLabel}>Joined </span>{dateLabel(member.joined_at)}</div>
                      <div role="cell" className={ui.actions}><button type="button" onClick={() => setSelectedMember(member)} className="rounded-lg px-2.5 py-2 text-xs font-medium" style={{ border: "1px solid var(--border)", color: "var(--text-primary)" }}>View details</button></div>
                    </div>;
                  })}
                  {members.length === 0 && <p className="px-5 py-8 text-sm" style={{ color: "var(--text-muted)" }}>{can("users.view", "organization") ? "No active members found." : "No active members found in your departments."}</p>}
                  {members.length > 0 && filteredMembers.length === 0 && <p className="px-5 py-8 text-sm" style={{ color: "var(--text-muted)" }}>No members match these filters.</p>}
                </div>
              </section>

              {canInvite && (
                <section className="rounded-2xl overflow-hidden" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
                  <div className="px-5 py-4" style={{ borderBottom: "1px solid var(--border)" }}><h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Pending invitations</h2></div>
                  {invitations.length ? invitations.map((invite) => (
                    <div key={invite.invitation_id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2" style={{ borderBottom: "1px solid var(--border)" }}>
                      <div><p className="text-sm" style={{ color: "var(--text-primary)" }}>{invite.email}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{roles.find((role) => role.id === invite.role_id)?.name ?? invite.role} · Created {dateLabel(invite.created_at)} · Expires {dateLabel(invite.expires_at)}</p></div>
                      <button type="button" disabled={busy} onClick={() => reissueInvite(invite)} className="text-xs px-3 py-1.5 rounded-lg disabled:opacity-50" style={{ color: "var(--text-primary)", border: "1px solid var(--border)" }}>Reissue link</button>
                    </div>
                  )) : <p className="px-5 py-6 text-sm" style={{ color: "var(--text-muted)" }}>No pending invitations.</p>}
                </section>
              )}

              {!canInvite && !canAssignRole && !canRemoveMember && <p className="text-xs" style={{ color: "var(--text-muted)" }}>Your assigned permissions provide read-only access to organisation members.</p>}
              </>}
              {activeSection !== "people" && activeSection !== "platform" && <AccessControlPanels panel={activeSection} />}
              {activeSection === "platform" && <AccessControlPanels panel="platform" />}
              {!sections.length && <p className="rounded-2xl p-5 text-sm" style={{ background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>No administration permissions are assigned to this account.</p>}
            </>
          ) : (
            <section role="status" className="rounded-2xl p-5 text-sm" style={{ background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
              You do not have permission to view organisation administration.
            </section>
          )}
        </div>
      </div>
          {inviteOpen && canInvite && <div className={ui.inviteBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) setInviteOpen(false); }}>
            <section role="dialog" aria-modal="true" aria-labelledby="invite-dialog-title" className={ui.inviteDialog} onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const focusable = event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
              if (!focusable.length) return;
              const first = focusable[0];
              const last = focusable[focusable.length - 1];
              if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }}>
              <header className="flex items-start justify-between gap-4 border-b p-5" style={{ borderColor: "var(--border)" }}>
                <div><p className={ui.eyebrow}>Organisation members</p><h2 id="invite-dialog-title" className="mt-1 text-lg font-semibold" style={{ color: "var(--text-primary)" }}>Invite colleagues</h2><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Invitations expire after seven days. Reissuing an invitation invalidates its previous link.</p></div>
                <button type="button" aria-label="Close invitation form" onClick={() => setInviteOpen(false)} className="rounded-lg px-3 py-2 text-sm" style={{ border: "1px solid var(--border)", color: "var(--text-secondary)" }}>Close</button>
              </header>
              <div className="space-y-4 p-5">
                {error && <div role="alert" className="rounded-xl px-3 py-2.5 text-sm" style={{ background: "var(--status-error-bg)", border: "1px solid var(--status-error-border)", color: "var(--status-error-text)" }}>{error}</div>}
                {notice && <div role="status" className="rounded-xl px-3 py-2.5 text-sm" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>{notice}</div>}
                <form onSubmit={submitInvite} className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
                  <label htmlFor="invite-email" className="sr-only">One or more email addresses</label>
                  <input id="invite-email" autoFocus type="text" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@company.com, another@company.com" className="min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }} />
                  <label htmlFor="invite-role" className="sr-only">Role</label>
                  <select id="invite-role" required value={selectedInviteRoleId} onChange={(e) => setInviteRoleId(e.target.value)} disabled={busy || !assignableOrganizationRoles.length} className="min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none disabled:opacity-50" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
                    <option value="">Select an eligible role</option>
                    {assignableOrganizationRoles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                  </select>
                  <button type="submit" disabled={busy || !selectedInviteRoleId} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "Creating…" : "Create invite"}</button>
                </form>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>Separate email addresses with commas, semicolons or line breaks.</p>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{assignableOrganizationRoles.find((role) => String(role.id) === selectedInviteRoleId)?.description ?? "The selected role determines each colleague’s organisation access."}</p>
                {inviteUrls.length > 0 && <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border)" }}><h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>One-time invitation links</h3>{inviteUrls.map((invite, index) => <div key={`${invite.email}-${index}`} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label htmlFor={`invite-link-${index}`} className="min-w-0 text-xs" style={{ color: "var(--text-secondary)" }}>{invite.email}<input id={`invite-link-${index}`} readOnly value={invite.url} className="mt-1 w-full rounded-xl px-3 py-2 text-xs" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }} /></label><button type="button" onClick={() => void copyInvite(invite.url)} className="rounded-xl px-3 py-2 text-xs font-semibold" style={{ border: "1px solid var(--border)", color: "var(--text-primary)" }}>Copy link</button></div>)}</div>}
              </div>
            </section>
          </div>}
          {selectedMember && (() => {
        const member = members.find((item) => item.user_id === selectedMember.user_id) ?? selectedMember;
        const displayName = member.display_name?.trim() || member.email;
        const currentRole = primaryMemberRole(member);
        const currentRoleIsAssignable = currentRole && assignableOrganizationRoles.some((role) => role.id === currentRole.role_id);
        const memberDepartments = setupTeams.filter((team, index) => {
          const query = setupTeamMemberQueries[index];
          return Array.isArray(query?.data) && (query.data as TeamMember[]).some((item) => item.user_id === member.user_id);
        });
        const roleDetails = currentRole ? roles.find((role) => role.id === currentRole.role_id) : undefined;
        const canManageMember = !member.is_owner && member.user_id !== user?.user_id;
        return <div className={ui.memberBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedMember(null); }}>
          <aside role="dialog" aria-modal="true" aria-labelledby="member-details-title" className={ui.memberPanel}>
            <header className="flex items-start justify-between gap-4 border-b p-5" style={{ borderColor: "var(--border)" }}>
              <div className="flex min-w-0 items-center gap-3"><MemberAvatar name={displayName} /><div className="min-w-0"><p className={ui.eyebrow}>Member details</p><h2 id="member-details-title" className="mt-1 truncate text-lg font-semibold" style={{ color: "var(--text-primary)" }}>{displayName}{member.user_id === user?.user_id ? " (you)" : ""}</h2><p className="break-all text-sm" style={{ color: "var(--text-muted)" }}>{member.email}</p></div></div>
              <button type="button" aria-label="Close member details" onClick={() => setSelectedMember(null)} className="rounded-lg px-3 py-2 text-sm" style={{ border: "1px solid var(--border)", color: "var(--text-secondary)" }}>Close</button>
            </header>
            <div className="space-y-5 p-5">
              <section className="space-y-3"><div><h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Organisation role</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>The assigned role controls this member’s organisation permissions.</p></div>
                {canManageMember && canAssignRole ? <select aria-label={`Organization role for ${displayName}`} value={String(currentRole?.role_id ?? "")} disabled={busy || !assignableOrganizationRoles.length} onChange={(event) => { if (event.target.value) void changeRole(member, Number(event.target.value)); }} className="w-full rounded-lg px-3 py-2.5 text-sm disabled:opacity-50" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
                  {currentRole && !currentRoleIsAssignable && <option value={currentRole.role_id} disabled>{currentRole.name} · outside delegation authority</option>}
                  {assignableOrganizationRoles.map((role) => <option key={role.id} value={role.id}>{role.name}{role.description ? ` · ${role.description}` : ""}</option>)}
                </select> : <span className={ui.badge}>{member.is_owner ? "Owner" : currentRole?.name ?? member.role}</span>}
                {roleDetails?.permissions.length ? <details className={ui.memberAccessDetails}><summary>View role access ({roleDetails.permissions.length})</summary><ul className="mt-2 space-y-1.5">{roleDetails.permissions.map((grant) => <li key={`${grant.key}-${grant.scope_type}`} className="flex flex-wrap justify-between gap-2 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--surface-hover)", color: "var(--text-secondary)" }}><span>{grant.description || grant.key}</span><span>{grant.scope_type === "organization" ? "Organisation" : grant.scope_type === "team" ? "Department" : grant.scope_type}</span></li>)}</ul></details> : null}
              </section>
              <section className="space-y-2"><h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Department access</h3>{memberDepartments.length ? memberDepartments.map((team) => <div key={team.team_id} className="rounded-lg px-3 py-2 text-sm" style={{ background: "var(--surface-hover)", color: "var(--text-secondary)" }}>{team.name}</div>) : <p className="rounded-lg px-3 py-3 text-xs" style={{ background: "var(--surface-hover)", color: "var(--text-muted)" }}>{setupTeams.length ? "This member has no visible department assignments." : "Department membership details are not available for this account."}</p>}</section>
              <section className="rounded-xl p-4" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)" }}><h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>Membership</h3><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>Joined {dateLabel(member.joined_at)}{member.is_active ? " · Active" : " · Inactive"}</p>
                {canManageMember && canRemoveMember && <button type="button" disabled={busy} onClick={() => void removeMember(member)} className="mt-3 rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ color: "var(--status-error-text)", border: "1px solid var(--status-error-border)" }}>Remove member</button>}
                {member.is_owner && <p className="mt-3 text-xs" style={{ color: "var(--text-muted)" }}>The organisation owner is protected from removal and role changes.</p>}
                {member.user_id === user?.user_id && <p className="mt-3 text-xs" style={{ color: "var(--text-muted)" }}>You cannot change or remove your own organisation membership here.</p>}
              </section>
            </div>
          </aside>
        </div>;
      })()}
    </>
  );
}

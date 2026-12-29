"use client";

import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useAuthorization } from "@/hooks/useAuthorization";
import AccessControlPanels from "@/components/AccessControlPanels";
import { MemberAvatar, OrganisationIcon } from "@/components/OrganisationUI";
import ui from "@/components/WorkspaceUI.module.css";
import {
  fetchOrganization,
  fetchOrganizationMembers,
  fetchOrganizationInvitations,
  inviteOrganizationMember,
  reissueOrganizationInvitation,
  updateOrganizationMemberRole,
  fetchRbacRoles,
  removeOrganizationMember,
  type OrganizationSummary,
  type OrganizationMember,
  type OrganizationInvitation,
  type RbacRole,
} from "@/lib/api";

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export default function TeamPage() {
  const { user, authState } = useAuth();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [inviteRoleId, setInviteRoleId] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberRoleFilter, setMemberRoleFilter] = useState("all");
  const [section, setSection] = useState<"people" | "teams" | "roles" | "my_access" | "billing" | "activity" | "platform">("people");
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
  const assignableOrganizationRoles = roles.filter((role) => role.can_assign_organization);
  useEffect(() => {
    if (assignableOrganizationRoles.length && !assignableOrganizationRoles.some((role) => String(role.id) === inviteRoleId)) {
      setInviteRoleId(String(assignableOrganizationRoles[0].id));
    }
  }, [assignableOrganizationRoles, inviteRoleId]);

  const loading = loadingOrg || loadingMembers || loadingAuthorization || ((canInvite || canAssignRole) && loadingRoles);
  const sections = [
    { key: "people" as const, label: "Members", visible: Boolean(organization) && canViewMembers },
    { key: "teams" as const, label: "Departments", visible: can("teams.view", "organization") || can("teams.manage_members", "organization") || can("teams.create", "organization") || hasTeamScopedAccess || hasOrganizationManagerRole },
    { key: "roles" as const, label: "Roles", visible: Boolean(organization) && (can("roles.view", "organization") || can("roles.create", "organization") || can("roles.assign", "organization") || can("users.assign_role", "organization")) },
    { key: "my_access" as const, label: "My access", visible: Boolean(organization) && assignments.length > 0 },
    { key: "billing" as const, label: "Billing", visible: Boolean(organization) && can("billing.view", "organization") },
    { key: "activity" as const, label: "Activity", visible: Boolean(organization) && can("activity.view", "organization") },
    { key: "platform" as const, label: "Platform", visible: hasPlatformAccess },
  ].filter((item) => item.visible);
  const activeSection = sections.some((item) => item.key === section) ? section : sections[0]?.key ?? "people";
  const memberRoleOptions = [...new Map(members.map((member) => {
    const legacyRole = typeof member.role === "string" ? member.role : "MEMBER";
    const role = member.rbac_roles?.find((item) => item.key === legacyRole.toLowerCase()) ?? member.rbac_roles?.[0];
    const key = role?.key ?? legacyRole.toLowerCase();
    return [key, { key, name: role?.name ?? legacyRole }] as const;
  })).values()].sort((a, b) => a.name.localeCompare(b.name));
  const filteredMembers = members.filter((member) => {
    const legacyRole = typeof member.role === "string" ? member.role : "MEMBER";
    const role = member.rbac_roles?.find((item) => item.key === legacyRole.toLowerCase()) ?? member.rbac_roles?.[0];
    const matchesRole = memberRoleFilter === "all" || (role?.key ?? legacyRole.toLowerCase()) === memberRoleFilter;
    const query = memberSearch.trim().toLowerCase();
    const matchesSearch = !query || (member.display_name ?? "").toLowerCase().includes(query) || member.email.toLowerCase().includes(query);
    return matchesRole && matchesSearch;
  });

  const invalidate = useCallback(() => {
    qc.invalidateQueries({ queryKey: ["organization"] });
    qc.invalidateQueries({ queryKey: ["organizationMembers"] });
    qc.invalidateQueries({ queryKey: ["organizationInvitations"] });
  }, [qc]);

  async function submitInvite(event: React.FormEvent) {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!normalized || !inviteRoleId) return;
    setBusy(true); setError(null); setNotice(""); setInviteUrl("");
    try {
      const invite = await inviteOrganizationMember(normalized, Number(inviteRoleId));
      const url = `${window.location.origin}/signup?invite_token=${encodeURIComponent(invite.invite_token)}`;
      setInviteUrl(url); setEmail("");
      setNotice(`Invitation created for ${invite.email}. Share this one-time link with the invitee.`);
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create invitation");
    } finally { setBusy(false); }
  }

  async function changeRole(member: OrganizationMember, roleId: number) {
    setBusy(true); setError(null); setNotice("");
    try {
      const selectedRole = assignableOrganizationRoles.find((role) => role.id === roleId);
      await updateOrganizationMemberRole(member.user_id, roleId);
      setNotice(`Updated ${member.display_name}'s organization role to ${selectedRole?.name ?? "the selected role"}.`);
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update member role");
    } finally { setBusy(false); }
  }

  async function removeMember(member: OrganizationMember) {
    const confirmed = window.confirm(`Deactivate ${member.display_name} (${member.email}) and revoke their organisation access?`);
    if (!confirmed) return;
    setBusy(true); setError(null); setNotice("");
    try {
      await removeOrganizationMember(member.user_id);
      setNotice(`${member.display_name} has been deactivated and removed from the organisation.`);
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove organisation member");
    } finally { setBusy(false); }
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setNotice("Invitation link copied.");
    } catch {
      setError("Clipboard access was blocked. Select and copy the invitation link manually.");
    }
  }

  async function reissueInvite(invitation: OrganizationInvitation) {
    setBusy(true); setError(null); setNotice(""); setInviteUrl("");
    try {
      const updated = await reissueOrganizationInvitation(invitation.invitation_id);
      const url = `${window.location.origin}/signup?invite_token=${encodeURIComponent(updated.invite_token)}`;
      setInviteUrl(url);
      setNotice(`A new invitation link was issued for ${updated.email}. The previous link is no longer valid.`);
      invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reissue invitation");
    } finally { setBusy(false); }
  }

  return (
    <>
      <div className={`flex-1 min-h-0 overflow-y-auto ${ui.page}`}>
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
              <div className={ui.stat}><p className={ui.statValue}>{organization.membership_role}</p><p className={ui.statLabel}>Your role</p></div>
              {canInvite && <button type="button" onClick={() => { setSection("people"); window.setTimeout(() => document.getElementById("invite-email")?.focus(), 0); }} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white" style={{ background: "var(--accent)" }}><OrganisationIcon name="plus" />Invite member</button>}
            </div>}
          </header>

          {!loading && sections.length > 1 && <nav aria-label="Organisation sections" className={ui.nav}>
            {sections.map((item) => <button key={item.key} aria-current={activeSection === item.key ? "page" : undefined} onClick={() => setSection(item.key)} className={ui.navButton}><OrganisationIcon name={item.key} />{item.key === "people" ? "People" : item.label}</button>)}
          </nav>}

          {error && <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "var(--status-error-bg)", border: "1px solid var(--status-error-border)", color: "var(--status-error-text)" }}>{error}</div>}
          {notice && <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-secondary)" }}>{notice}</div>}

          {loading ? (
            <div className="rounded-2xl p-8 text-sm" style={{ background: "var(--surface-card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>Loading organisation…</div>
          ) : organization ? (
            <>
              {activeSection === "people" && organization && canViewMembers && <>

              {canInvite && (
                <section className="rounded-2xl p-5 space-y-4" style={{ background: "var(--surface-card)", border: "1px solid var(--border)" }}>
                  <div>
                    <h2 className="font-semibold" style={{ color: "var(--text-primary)" }}>Invite a colleague</h2>
                    <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Invitations expire after seven days. Copy and share the one-time link with the exact email address entered; reissuing invalidates the previous link.</p>
                  </div>
                  <form onSubmit={submitInvite} className="grid grid-cols-1 md:grid-cols-[1fr_220px_auto] gap-3">
                    <label htmlFor="invite-email" className="sr-only">Email address</label>
                    <input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@company.com" className="rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }} />
                    <label htmlFor="invite-role" className="sr-only">Role</label>
                    <select id="invite-role" required value={inviteRoleId} onChange={(e) => setInviteRoleId(e.target.value)} disabled={busy || !assignableOrganizationRoles.length} className="rounded-xl px-3 py-2.5 text-sm outline-none disabled:opacity-50" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
                      <option value="">Select an eligible role</option>
                      {assignableOrganizationRoles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                    </select>
                    <button type="submit" disabled={busy || !inviteRoleId} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--accent)" }}>{busy ? "Creating…" : "Create invite"}</button>
                  </form>
                  {inviteUrl && (
                    <div className="space-y-2">
                    <label htmlFor="invite-link" className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>One-time invitation link</label>
                      <div className="flex gap-2">
                        <input id="invite-link" readOnly value={inviteUrl} className="min-w-0 flex-1 rounded-xl px-3 py-2 text-xs" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }} />
                        <button type="button" onClick={copyInvite} className="rounded-xl px-3 py-2 text-xs font-semibold" style={{ border: "1px solid var(--border)", color: "var(--text-primary)" }}>Copy</button>
                      </div>
                    </div>
                  )}
                </section>
              )}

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
                <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                  {filteredMembers.map((member) => {
                    const legacyRole = typeof member.role === "string" ? member.role : "MEMBER";
                    const currentRole = member.rbac_roles?.find((role) => role.key === legacyRole.toLowerCase())
                      ?? member.rbac_roles?.[0];
                    const currentRoleIsAssignable = currentRole && assignableOrganizationRoles.some((role) => role.id === currentRole.role_id);
                    const displayName = typeof member.display_name === "string" && member.display_name.trim() ? member.display_name : member.email;
                    return <div key={member.user_id} className="px-5 py-3.5 flex flex-wrap items-center gap-3">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold shrink-0" style={{ background: "var(--accent-glow)", color: "var(--accent)" }}>{displayName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</div>
                      <div className="min-w-0 flex-1"><p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>{displayName}{member.user_id === user?.user_id ? " (you)" : ""}</p><p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{member.email} · Joined {dateLabel(member.joined_at)}</p>{currentRole && <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>Assigned: {currentRole.name}</p>}</div>
                      {!member.is_owner && member.user_id !== user?.user_id && (canAssignRole || canRemoveMember) ? (
                        <>
                          {canAssignRole && <select aria-label={`Organization role for ${member.display_name}`} value={String(currentRole?.role_id ?? "")} disabled={busy || !assignableOrganizationRoles.length} onChange={(e) => { if (e.target.value) void changeRole(member, Number(e.target.value)); }} className="rounded-lg px-2.5 py-2 text-xs disabled:opacity-50" style={{ background: "var(--surface-hover)", border: "1px solid var(--border)", color: "var(--text-primary)" }}>
                            {currentRole && !currentRoleIsAssignable && <option value={currentRole.role_id} disabled>{currentRole.name} · outside delegation authority</option>}
                            {assignableOrganizationRoles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                          </select>}
                          {canRemoveMember && <button type="button" disabled={busy} onClick={() => removeMember(member)} className="text-xs px-2.5 py-2 rounded-lg disabled:opacity-40" style={{ color: "var(--status-error-text)", border: "1px solid var(--border)" }}>Remove</button>}
                        </>
                      ) : (
                        <span className="text-xs px-2.5 py-1.5 rounded-lg" style={{ color: "var(--text-secondary)", background: "var(--surface-hover)" }}>{member.is_owner ? "Owner" : member.role}</span>
                      )}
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
                      <div><p className="text-sm" style={{ color: "var(--text-primary)" }}>{invite.email}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{roles.find((role) => role.id === invite.role_id)?.name ?? invite.role} · Expires {dateLabel(invite.expires_at)}</p></div>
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
    </>
  );
}

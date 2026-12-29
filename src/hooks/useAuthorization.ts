"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { fetchMyAuthorization, type AuthorizationSnapshot, type RbacScopeType } from "@/lib/api";

export function useAuthorization() {
  const { authState, user } = useAuth();
  const query = useQuery<AuthorizationSnapshot>({
    queryKey: ["rbac", "me", user?.user_id ?? ""],
    queryFn: fetchMyAuthorization,
    enabled: authState === "authenticated" && Boolean(user?.user_id),
    staleTime: 5_000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  function can(key: string, scopeType?: RbacScopeType, scopeId?: string): boolean {
    const snapshot = query.data;
    if (!snapshot) return false;
    // Treat authorization responses as untrusted runtime data. During role
    // changes a cached snapshot can briefly have an older or incomplete shape;
    // a missing permission list must deny access instead of breaking the page.
    const assignments = Array.isArray(snapshot.assignments) ? snapshot.assignments : [];
    const separator = key.lastIndexOf(".");
    const manageKey = separator > 0 ? `${key.slice(0, separator)}.manage` : "";
    const rolePermission = assignments.some((assignment) => {
      const permissions = Array.isArray(assignment?.permissions) ? assignment.permissions : [];
      return permissions.some((grant) => {
        if (grant.key !== key && (!manageKey || grant.key !== manageKey)) return false;
        if (!scopeType) return true;
        if (scopeType === "platform") {
          return assignment.assignment_scope_type === "platform" && grant.scope_type === "platform";
        }
        const resolvedId = scopeId ?? snapshot.tenant_id;
        if (assignment.assignment_scope_type === scopeType) {
          return assignment.assignment_scope_id === resolvedId && grant.scope_type === scopeType;
        }
        return scopeType === "team"
          && assignment.assignment_scope_type === "organization"
          && assignment.assignment_scope_id === snapshot.tenant_id
          && grant.scope_type === "organization";
      });
    });
    if (rolePermission) return true;
    return (snapshot.direct_grants ?? []).some((grant) => {
      if (grant.key !== key && (!manageKey || grant.key !== manageKey)) return false;
      if (!scopeType) return true;
      return grant.scope_type === scopeType
        && grant.scope_id === (scopeId ?? snapshot.tenant_id);
    });
  }

  return { ...query, can, authorization: query.data };
}

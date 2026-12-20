import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPermissionsForRole } from "@/lib/auth/rbac";
import type { RolePermissions, UserRole } from "@/types/crm";

export const ACTIVE_ORG_COOKIE = "smartcrm_org_id";

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  industry: string;
  is_demo: boolean;
}

export interface ActiveMembership {
  id: string;
  organization_id: string;
  user_id: string;
  role: UserRole;
  team_name: string | null;
  status: "invited" | "active" | "disabled";
  organization: OrganizationSummary;
}

export interface AuthContext {
  user: {
    id: string;
    email: string;
    fullName: string;
    avatarUrl: string | null;
  };
  membership: ActiveMembership;
  memberships: ActiveMembership[];
  organization: OrganizationSummary;
  permissions: RolePermissions;
  unreadNotifications: number;
}

/**
 * Resolves the active membership for an authenticated user without trusting client-supplied org IDs.
 * Only selects from verified active memberships returned by PostgreSQL.
 */
export function resolveActiveMembership(
  memberships: ActiveMembership[],
  preferredOrgId?: string | null
): ActiveMembership | null {
  const active = memberships.filter((m) => m.status === "active");
  if (active.length === 0) return null;
  if (preferredOrgId) {
    const matched = active.find((m) => m.organization_id === preferredOrgId);
    if (matched) return matched;
  }
  return active[0];
}

export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login?expired=1");
  }

  return user;
}

export async function getUserMemberships(
  userId: string
): Promise<ActiveMembership[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("memberships")
    .select(
      "id, organization_id, user_id, role, team_name, status, organizations(id, name, slug, industry, is_demo)"
    )
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  return data
    .map((row) => {
      const org = Array.isArray(row.organizations)
        ? row.organizations[0]
        : row.organizations;
      if (!org) return null;
      return {
        id: row.id as string,
        organization_id: row.organization_id as string,
        user_id: row.user_id as string,
        role: row.role as UserRole,
        team_name: (row.team_name as string | null) ?? null,
        status: row.status as "invited" | "active" | "disabled",
        organization: org as OrganizationSummary,
      };
    })
    .filter((item): item is ActiveMembership => item !== null);
}

/**
 * Requires both an authenticated user and an active organization membership.
 * Redirects to /onboarding if the user does not belong to any organization yet.
 */
export const requireOrgContext = cache(async (): Promise<AuthContext> => {
  const user = await requireUser();
  const supabase = await createClient();
  const [memberships, cookieStore, { data: userProfile }] = await Promise.all([
    getUserMemberships(user.id),
    cookies(),
    supabase
      .from("users")
      .select("full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
  ]);
  const preferredOrgId = cookieStore.get(ACTIVE_ORG_COOKIE)?.value ?? null;
  const active = resolveActiveMembership(memberships, preferredOrgId);

  if (!active) {
    redirect("/onboarding");
  }

  const { count: unreadNotifications } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", active.organization_id)
    .eq("user_id", user.id)
    .eq("is_read", false);

  const fullName =
    (userProfile?.full_name as string | undefined)?.trim() ||
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    user.email?.split("@")[0] ||
    "User";

  return {
    user: {
      id: user.id,
      email: user.email ?? "",
      fullName,
      avatarUrl: (userProfile?.avatar_url as string | null) ?? null,
    },
    membership: active,
    memberships,
    organization: active.organization,
    permissions: getPermissionsForRole(active.role),
    unreadNotifications: unreadNotifications ?? 0,
  };
});

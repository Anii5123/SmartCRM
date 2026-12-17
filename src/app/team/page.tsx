import { AppShell } from "@/components/layout/app-shell";
import {
  TeamManager,
  type PendingInviteRow,
  type TeamMemberRow,
} from "@/components/team/team-manager";
import { canManageTeam } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/crm";

export default async function TeamPage() {
  const auth = await requireOrgContext();
  const isOwner = canManageTeam(auth.membership.role);
  const supabase = await createClient();

  const { data: rawMembers } = await supabase
    .from("memberships")
    .select("id, user_id, role, team_name, status, users(full_name, email)")
    .eq("organization_id", auth.organization.id)
    .order("created_at", { ascending: true });

  const members: TeamMemberRow[] = (rawMembers ?? []).map((row) => {
    const userObj = Array.isArray(row.users) ? row.users[0] : row.users;
    const u = userObj as { full_name?: string; email?: string } | null;
    return {
      id: row.id as string,
      userId: row.user_id as string,
      fullName: u?.full_name ?? "Team Member",
      email: u?.email ?? "",
      role: row.role as UserRole,
      teamName: (row.team_name as string | null) ?? null,
      status: row.status as "active" | "disabled" | "invited",
    };
  });

  let invitations: PendingInviteRow[] = [];
  if (isOwner) {
    const { data: rawInvites } = await supabase
      .from("organization_invitations")
      .select("id, email, role, team_name, token, expires_at")
      .eq("organization_id", auth.organization.id)
      .is("accepted_at", null)
      .order("created_at", { ascending: false });

    invitations = (rawInvites ?? []).map((inv) => ({
      id: inv.id as string,
      email: inv.email as string,
      role: inv.role as UserRole,
      teamName: (inv.team_name as string | null) ?? null,
      token: inv.token as string,
      expiresAt: inv.expires_at as string,
    }));
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  return (
    <AppShell auth={auth}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Team &amp; Permissions
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Manage members, roles, and invitations for{" "}
          <strong>{auth.organization.name}</strong>.
        </p>
      </div>

      <TeamManager
        members={members}
        invitations={invitations}
        isOwner={isOwner}
        currentMembershipId={auth.membership.id}
        appUrl={appUrl}
      />
    </AppShell>
  );
}

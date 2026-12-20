import { AppShell } from "@/components/layout/app-shell";
import { ProfileForm } from "@/components/profile/profile-form";
import { requireOrgContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function ProfilePage() {
  const auth = await requireOrgContext();
  const supabase = await createClient();

  const { data: userRow } = await supabase
    .from("users")
    .select("full_name, phone, avatar_url")
    .eq("id", auth.user.id)
    .maybeSingle();

  return (
    <AppShell auth={auth}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Profile Settings
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Manage your personal details, password, and active session for{" "}
          <strong>{auth.organization.name}</strong>.
        </p>
      </div>

      <ProfileForm
        email={auth.user.email}
        initialFullName={userRow?.full_name || auth.user.fullName}
        initialPhone={userRow?.phone ?? ""}
        initialAvatarUrl={userRow?.avatar_url ?? ""}
        role={auth.membership.role}
        teamName={auth.membership.team_name}
        organizationName={auth.organization.name}
      />
    </AppShell>
  );
}

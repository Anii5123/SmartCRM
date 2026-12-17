import Link from "next/link";
import { AcceptInviteCard } from "@/components/team/accept-invite-card";
import { formatRoleLabel } from "@/lib/auth/rbac";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/crm";

export default async function InviteTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminClient();

  const { data: invite } = await admin
    .from("organization_invitations")
    .select("id, email, role, expires_at, accepted_at, organizations(name)")
    .eq("token", token)
    .single();

  if (
    !invite ||
    invite.accepted_at ||
    new Date(invite.expires_at as string) < new Date()
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-card border border-border bg-card p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-foreground">
            Invitation Invalid or Expired
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">
            Please ask your organization Owner to send you a fresh invitation.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-block rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  const orgObj = Array.isArray(invite.organizations)
    ? invite.organizations[0]
    : invite.organizations;
  const organizationName =
    (orgObj as { name?: string } | null)?.name ?? "SmartCRM Organization";
  const roleLabel = formatRoleLabel(invite.role as UserRole);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const nextUrl = encodeURIComponent(`/invite/${token}`);
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-card border border-border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="text-lg font-bold text-foreground">
            You&apos;re invited to {organizationName}
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">
            Role: <strong>{roleLabel}</strong> · Email:{" "}
            <strong>{invite.email as string}</strong>
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Sign in or create an account using{" "}
            <strong>{invite.email as string}</strong> to accept this invitation.
          </p>
          <div className="mt-5 flex gap-3">
            <Link
              href={`/login?next=${nextUrl}`}
              className="flex-1 rounded-lg bg-primary px-4 py-2 text-center text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Sign In
            </Link>
            <Link
              href={`/signup?next=${nextUrl}`}
              className="flex-1 rounded-lg border border-border bg-card px-4 py-2 text-center text-xs font-semibold text-foreground hover:bg-secondary"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <AcceptInviteCard
        token={token}
        organizationName={organizationName}
        roleLabel={roleLabel}
        email={invite.email as string}
      />
    </div>
  );
}

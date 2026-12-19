import { AppShell } from "@/components/layout/app-shell";
import { DpdpAndDemoPanel } from "@/components/settings/dpdp-and-demo-panel";
import { OrgSettingsForm } from "@/components/settings/org-settings-form";
import { canManageTeam } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { formatIST } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const auth = await requireOrgContext();
  const isOwner = canManageTeam(auth.membership.role);
  const supabase = await createClient();

  let auditLogs: {
    id: string;
    action: string;
    entity_type: string;
    created_at: string;
  }[] = [];

  if (isOwner) {
    const { data } = await supabase
      .from("audit_logs")
      .select("id, action, entity_type, created_at")
      .eq("organization_id", auth.organization.id)
      .order("created_at", { ascending: false })
      .limit(20);
    auditLogs = (data ?? []) as typeof auditLogs;
  }

  return (
    <AppShell auth={auth}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Organization Settings
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Workspace configuration and security audit trail for{" "}
          <strong>{auth.organization.name}</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-foreground">
            Workspace Profile
          </h2>
          <OrgSettingsForm
            initialName={auth.organization.name}
            initialIndustry={auth.organization.industry}
            isOwner={isOwner}
          />
          <div className="mt-4 rounded-lg bg-secondary p-3 text-xs text-muted-foreground">
            Organization Slug: <code>{auth.organization.slug}</code>
          </div>
        </section>

        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-foreground">
            Recent Security Audit Logs
          </h2>
          {!isOwner ? (
            <p className="text-xs text-muted-foreground">
              Audit logs are visible only to Organization Owners.
            </p>
          ) : auditLogs.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No audit events recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-border text-xs">
              {auditLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <span className="font-semibold text-foreground">
                      {log.action}
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      ({log.entity_type})
                    </span>
                  </div>
                  <span className="text-muted-foreground">
                    {formatIST(log.created_at, { includeTime: true })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <DpdpAndDemoPanel isOwner={isOwner} />
      </div>
    </AppShell>
  );
}

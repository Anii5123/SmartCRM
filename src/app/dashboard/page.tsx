import Link from "next/link";
import {
  Building2,
  CheckCircle2,
  IndianRupee,
  Lock,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { formatRoleLabel } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { formatINR, formatIST } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const auth = await requireOrgContext();
  const supabase = await createClient();

  const [{ count: memberCount }, { count: leadCount }, { count: contactCount }] =
    await Promise.all([
      supabase
        .from("memberships")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", auth.organization.id)
        .eq("status", "active"),
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", auth.organization.id),
      supabase
        .from("contacts")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", auth.organization.id),
    ]);

  return (
    <AppShell auth={auth}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-card border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
              Phase 2 · Leads &amp; 360° Customers Active
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
              Role: {formatRoleLabel(auth.membership.role)}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            Welcome, {auth.user.fullName}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Workspace: <strong>{auth.organization.name}</strong> ·{" "}
            {formatIST(new Date(), { includeTime: true })} IST
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-xs font-semibold text-success">
          <ShieldCheck className="h-4 w-4" />
          RLS Tenant Isolation Active
        </div>
      </div>

      {/* KPI Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Leads"
          value={String(leadCount ?? 0)}
          subtitle="Captured enquiries in this workspace"
          icon={<Users className="h-4 w-4 text-primary" />}
        />
        <KpiCard
          title="360° Customers"
          value={String(contactCount ?? 0)}
          subtitle="Converted customer profiles"
          icon={<Building2 className="h-4 w-4 text-primary" />}
        />
        <KpiCard
          title="Active Team Members"
          value={String(memberCount ?? 1)}
          subtitle="Verified members in organization"
          icon={<TrendingUp className="h-4 w-4 text-warning" />}
        />
        <KpiCard
          title="Realized Revenue"
          value={formatINR(0)}
          subtitle="Kanban Deals launch in Phase 3"
          icon={<IndianRupee className="h-4 w-4 text-success" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* RBAC Scope Summary */}
        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">
              Your Active Role Permissions
            </h2>
            <Lock className="h-4 w-4 text-muted-foreground" />
          </div>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <PermissionItem label="View Leads" value={auth.permissions.viewLeads} />
            <PermissionItem
              label="Assign Leads"
              value={auth.permissions.assignLeads}
            />
            <PermissionItem label="Edit Deals" value={auth.permissions.editDeals} />
            <PermissionItem
              label="Revenue Reports"
              value={auth.permissions.revenueReports}
            />
            <PermissionItem
              label="Customer History"
              value={auth.permissions.customerHistory}
            />
            <PermissionItem
              label="Users & Settings"
              value={auth.permissions.usersAndSettings ? "Allowed" : "Restricted"}
            />
          </dl>
        </section>

        {/* Quick Workspace Actions */}
        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold text-foreground">
            Quick Workspace Actions
          </h2>
          <div className="space-y-2.5 text-xs">
            <Link
              href="/leads"
              className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary-soft/40"
            >
              <span>Lead Pipeline, CSV Import &amp; Assignment</span>
              <span className="text-primary">Open Leads →</span>
            </Link>
            <Link
              href="/contacts"
              className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary-soft/40"
            >
              <span>360° Customer Profiles &amp; Documents</span>
              <span className="text-primary">Open Contacts →</span>
            </Link>
            <Link
              href={`/enquiry/${auth.organization.slug}`}
              target="_blank"
              className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary-soft/40"
            >
              <span>Public Website Enquiry Form (DPDP Consent)</span>
              <span className="text-primary">Open Form ↗</span>
            </Link>
            <Link
              href="/team"
              className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary-soft/40"
            >
              <span>Manage Team Members &amp; Invitations</span>
              <span className="text-primary">Open Team →</span>
            </Link>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-success" />
            <span>
              Next up: <strong>Phase 3</strong> (Sales Pipeline Kanban, Deals
              &amp; Real Estate Catalog).
            </span>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-card border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </span>
        <div className="rounded-lg bg-secondary p-2">{icon}</div>
      </div>
      <div className="mt-3 text-2xl font-bold text-foreground">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{subtitle}</div>
    </div>
  );
}

function PermissionItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-semibold capitalize text-foreground">
        {value.replace(/_/g, " ")}
      </dd>
    </div>
  );
}

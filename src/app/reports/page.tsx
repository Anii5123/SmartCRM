import { AppShell } from "@/components/layout/app-shell";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import { ReportsClient } from "@/components/reports/reports-client";
import { canViewRevenueReports } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import type { StageInfo } from "@/lib/deals/metrics";
import type {
  AnalyticsDealInput,
  AnalyticsLeadInput,
  AnalyticsTaskInput,
  AnalyticsUserMap,
} from "@/lib/reports/analytics";
import { createClient } from "@/lib/supabase/server";

export default async function ReportsPage() {
  const auth = await requireOrgContext();

  if (!canViewRevenueReports(auth.membership.role)) {
    return (
      <AppShell auth={auth}>
        <div className="rounded-card border border-border bg-card p-8 text-center shadow-sm">
          <h1 className="text-lg font-bold text-foreground">
            Revenue Reports Restricted
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">
            Your current role does not include access to business revenue
            analytics.
          </p>
        </div>
      </AppShell>
    );
  }

  const supabase = await createClient();

  const [
    { data: rawLeads },
    { data: rawDeals },
    { data: rawTasks },
    { data: rawStages },
    { data: rawMembers },
  ] = await Promise.all([
    supabase
      .from("leads")
      .select(
        "id, source, stage, assigned_to, created_at, converted_contact_id"
      )
      .eq("organization_id", auth.organization.id),
    supabase
      .from("deals")
      .select(
        "id, stage_id, expected_value_inr, realized_value_inr, probability, assigned_to, loss_reason, expected_close_date, closed_at, created_at"
      )
      .eq("organization_id", auth.organization.id),
    supabase
      .from("tasks")
      .select("id, status")
      .eq("organization_id", auth.organization.id),
    supabase
      .from("pipeline_stages")
      .select(
        "id, name, slug, sort_order, default_probability, is_won, is_lost"
      )
      .eq("organization_id", auth.organization.id),
    supabase
      .from("memberships")
      .select("user_id, role, users(full_name)")
      .eq("organization_id", auth.organization.id)
      .eq("status", "active"),
  ]);

  const userNames: AnalyticsUserMap = {};
  const assignees: AssigneeOption[] = [];
  for (const m of rawMembers ?? []) {
    const u = Array.isArray(m.users) ? m.users[0] : m.users;
    const fullName =
      (u as { full_name?: string } | null)?.full_name ?? "Team Member";
    userNames[m.user_id as string] = fullName;
    if (m.role !== "support") {
      assignees.push({
        userId: m.user_id as string,
        fullName,
        role: m.role as string,
      });
    }
  }

  const leads: AnalyticsLeadInput[] = (rawLeads ?? []).map((l) => ({
    id: l.id as string,
    source: l.source as string,
    stage: l.stage as string,
    assignedTo: (l.assigned_to as string | null) ?? null,
    createdAt: l.created_at as string,
    convertedContactId: (l.converted_contact_id as string | null) ?? null,
  }));

  const deals: AnalyticsDealInput[] = (rawDeals ?? []).map((d) => ({
    id: d.id as string,
    stageId: d.stage_id as string,
    expectedValueInr: Number(d.expected_value_inr ?? 0),
    realizedValueInr: Number(d.realized_value_inr ?? 0),
    probability: Number(d.probability ?? 0),
    assignedTo: (d.assigned_to as string | null) ?? null,
    lossReason: (d.loss_reason as string | null) ?? null,
    expectedCloseDate: (d.expected_close_date as string | null) ?? null,
    closedAt: (d.closed_at as string | null) ?? null,
    createdAt: d.created_at as string,
  }));

  const tasks: AnalyticsTaskInput[] = (rawTasks ?? []).map((t) => ({
    id: t.id as string,
    status: t.status as string,
  }));

  const stages: StageInfo[] = (rawStages ?? []).map((s) => ({
    id: s.id as string,
    name: s.name as string,
    slug: s.slug as string,
    sortOrder: Number(s.sort_order),
    defaultProbability: Number(s.default_probability),
    isWon: Boolean(s.is_won),
    isLost: Boolean(s.is_lost),
  }));

  return (
    <AppShell auth={auth}>
      <ReportsClient
        leads={leads}
        deals={deals}
        tasks={tasks}
        stages={stages}
        userNames={userNames}
        assignees={assignees}
      />
    </AppShell>
  );
}

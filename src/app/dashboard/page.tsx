import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Flame,
  IndianRupee,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { EmptyDashboardDemoBanner } from "@/components/dashboard/empty-demo-banner";
import { AppShell } from "@/components/layout/app-shell";
import { canManageTeam, formatRoleLabel } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { computePipelineSummary, type StageInfo } from "@/lib/deals/metrics";
import { formatINR, formatIST } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { classifyTaskBucket, TASK_TYPE_LABELS } from "@/lib/tasks/schedule";
import type { TaskStatus, TaskType } from "@/types/crm";

export default async function DashboardPage() {
  const auth = await requireOrgContext();
  const supabase = await createClient();

  const [
    { count: memberCount },
    { count: leadCount },
    { count: contactCount },
    { data: rawDeals },
    { data: rawStages },
    { data: rawTasks },
    { data: rawHotLeads },
  ] = await Promise.all([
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
    supabase
      .from("deals")
      .select("stage_id, expected_value_inr, realized_value_inr, probability")
      .eq("organization_id", auth.organization.id),
    supabase
      .from("pipeline_stages")
      .select(
        "id, name, slug, sort_order, default_probability, is_won, is_lost"
      )
      .eq("organization_id", auth.organization.id),
    supabase
      .from("tasks")
      .select("id, title, task_type, due_at, status")
      .eq("organization_id", auth.organization.id)
      .eq("status", "pending")
      .order("due_at", { ascending: true })
      .limit(25),
    supabase
      .from("leads")
      .select("id, name, requirement, budget_inr, score, ai_explanation")
      .eq("organization_id", auth.organization.id)
      .not("stage", "in", '("won","lost")')
      .order("score", { ascending: false })
      .limit(4),
  ]);

  const stages: StageInfo[] = (rawStages ?? []).map((s) => ({
    id: s.id as string,
    name: s.name as string,
    slug: s.slug as string,
    sortOrder: Number(s.sort_order),
    defaultProbability: Number(s.default_probability),
    isWon: Boolean(s.is_won),
    isLost: Boolean(s.is_lost),
  }));

  const pipelineSummary = computePipelineSummary(
    (rawDeals ?? []).map((d) => ({
      stageId: d.stage_id as string,
      expectedValueInr: Number(d.expected_value_inr ?? 0),
      realizedValueInr: Number(d.realized_value_inr ?? 0),
      probability: Number(d.probability ?? 0),
    })),
    stages
  );

  const now = new Date();
  const pendingTasks = (rawTasks ?? []).map((t) => ({
    id: t.id as string,
    title: t.title as string,
    taskType: t.task_type as TaskType,
    dueAt: t.due_at as string,
    bucket: classifyTaskBucket(
      { dueAt: t.due_at as string, status: t.status as TaskStatus },
      now
    ),
  }));
  const overdueTasks = pendingTasks.filter((t) => t.bucket === "overdue");
  const todayTasks = pendingTasks.filter((t) => t.bucket === "today");

  return (
    <AppShell auth={auth}>
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-card border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
              V1 Production Ready · Analytics &amp; DPDP Active
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
              Role: {formatRoleLabel(auth.membership.role)}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            Good morning, {auth.user.fullName}. {todayTasks.length} follow-up
            {todayTasks.length === 1 ? "" : "s"} due today,{" "}
            <span className={overdueTasks.length > 0 ? "text-danger" : ""}>
              {overdueTasks.length} overdue
            </span>
            .
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Workspace: <strong>{auth.organization.name}</strong> ·{" "}
            {formatIST(now, { includeTime: true })} IST · {memberCount ?? 1}{" "}
            active team member(s)
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-xs font-semibold text-success">
          <ShieldCheck className="h-4 w-4" />
          RLS Tenant Isolation Active
        </div>
      </div>

      {(leadCount ?? 0) === 0 && (
        <EmptyDashboardDemoBanner
          isOwner={canManageTeam(auth.membership.role)}
        />
      )}

      {/* KPI Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Leads"
          value={String(leadCount ?? 0)}
          subtitle="Captured enquiries in workspace"
          icon={<Users className="h-4 w-4 text-primary" />}
        />
        <KpiCard
          title="360° Customers"
          value={String(contactCount ?? 0)}
          subtitle="Converted customer profiles"
          icon={<Building2 className="h-4 w-4 text-primary" />}
        />
        <KpiCard
          title="Expected Pipeline"
          value={formatINR(pipelineSummary.expectedPipelineInr)}
          subtitle={`${pipelineSummary.openDealsCount} open deal(s)`}
          icon={<TrendingUp className="h-4 w-4 text-warning" />}
        />
        <KpiCard
          title="Realized Revenue"
          value={formatINR(pipelineSummary.realizedRevenueInr)}
          subtitle={`${pipelineSummary.wonDealsCount} closed Won deal(s)`}
          icon={<IndianRupee className="h-4 w-4 text-success" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Today's & Overdue Tasks */}
        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">
              Today&apos;s &amp; Overdue Follow-Ups
            </h2>
            <Link
              href="/tasks"
              className="text-xs font-semibold text-primary hover:underline"
            >
              View All Tasks →
            </Link>
          </div>

          {overdueTasks.length === 0 && todayTasks.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
              You&apos;re caught up for today!{" "}
              <Link
                href="/tasks?new=1"
                className="font-semibold text-primary hover:underline"
              >
                Schedule a follow-up
              </Link>
            </div>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {[...overdueTasks, ...todayTasks].slice(0, 5).map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-background px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {t.bucket === "overdue" ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-danger" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-primary" />
                      )}
                      <span className="truncate font-semibold text-foreground">
                        {t.title}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {TASK_TYPE_LABELS[t.taskType]} ·{" "}
                      {formatIST(t.dueAt, { includeTime: true })} IST
                    </div>
                  </div>
                  <Link
                    href="/tasks"
                    className="ml-3 shrink-0 rounded bg-primary-soft px-2 py-1 text-[11px] font-semibold text-primary"
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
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
              href="/deals"
              className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary-soft/40"
            >
              <span>Sales Pipeline Kanban &amp; Property Catalog</span>
              <span className="text-primary">Open Deals →</span>
            </Link>
            <Link
              href="/tasks"
              className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary-soft/40"
            >
              <span>Follow-Ups, Calendar &amp; Escalation Alerts</span>
              <span className="text-primary">Open Tasks →</span>
            </Link>
            <Link
              href="/reports"
              className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary-soft/40"
            >
              <span>Executive Reports, Charts &amp; CSV Export</span>
              <span className="text-primary">Open Reports →</span>
            </Link>
            <Link
              href={`/enquiry/${auth.organization.slug}`}
              target="_blank"
              className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary-soft/40"
            >
              <span>Public Website Enquiry Form (DPDP Consent)</span>
              <span className="text-primary">Open Form ↗</span>
            </Link>
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-success" />
            <span>
              V1 MVP Complete! Seed sample data in{" "}
              <Link href="/settings" className="font-semibold text-primary hover:underline">
                Settings
              </Link>{" "}
              or view{" "}
              <Link href="/showcase" className="font-semibold text-primary hover:underline">
                Showcase
              </Link>
              .
            </span>
          </div>
        </section>
      </div>

      {/* Hot Leads (Score + Reason) */}
      <section className="mt-6 rounded-card border border-border bg-card p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-danger" />
            <h2 className="text-base font-bold text-foreground">
              Hot Leads (Score + Reason)
            </h2>
          </div>
          <Link
            href="/leads"
            className="text-xs font-semibold text-primary hover:underline"
          >
            All Leads →
          </Link>
        </div>

        {(rawHotLeads ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No active leads scored yet. Add a lead to see score insights.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(rawHotLeads ?? []).map((hl) => (
              <Link
                key={hl.id as string}
                href={`/leads/${hl.id as string}`}
                className="rounded-lg border border-border bg-background p-3.5 transition hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-foreground">
                    {hl.name as string}
                  </span>
                  <span className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-bold text-danger">
                    {Number(hl.score ?? 0)}/100
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(hl.requirement as string) || "Enquiry"} ·{" "}
                  {hl.budget_inr ? formatINR(Number(hl.budget_inr)) : "Budget N/A"}
                </p>
                {hl.ai_explanation && (
                  <p className="mt-1.5 text-[11px] text-foreground">
                    {hl.ai_explanation as string}
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>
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

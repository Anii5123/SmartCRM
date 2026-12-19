import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import {
  LeadDetailClient,
  type LeadDetailData,
  type TimelineItem,
} from "@/components/leads/lead-detail-client";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import { canAssignLeads, canManageTeam } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { LeadPriority, LeadSideOutcome, LeadStage } from "@/types/crm";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireOrgContext();
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .eq("organization_id", auth.organization.id)
    .single();

  if (!row) {
    notFound();
  }

  const [{ data: rawActivities }, { data: rawMembers }] = await Promise.all([
    supabase
      .from("activities")
      .select("id, activity_type, summary, created_at, users(full_name)")
      .eq("lead_id", id)
      .eq("organization_id", auth.organization.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("memberships")
      .select("user_id, role, users(full_name)")
      .eq("organization_id", auth.organization.id)
      .eq("status", "active"),
  ]);

  const assignees: AssigneeOption[] = (rawMembers ?? [])
    .filter((m) => m.role !== "support")
    .map((m) => {
      const u = Array.isArray(m.users) ? m.users[0] : m.users;
      return {
        userId: m.user_id as string,
        fullName:
          (u as { full_name?: string } | null)?.full_name ?? "Team Member",
        role: m.role as string,
      };
    });

  const activities: TimelineItem[] = (rawActivities ?? []).map((a) => {
    const u = Array.isArray(a.users) ? a.users[0] : a.users;
    return {
      id: a.id as string,
      activityType: a.activity_type as string,
      summary: a.summary as string,
      authorName: (u as { full_name?: string } | null)?.full_name ?? "System",
      createdAt: a.created_at as string,
    };
  });

  const lead: LeadDetailData = {
    id: row.id as string,
    name: row.name as string,
    phone: (row.phone as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    source: row.source as string,
    stage: row.stage as LeadStage,
    sideOutcome: (row.side_outcome as LeadSideOutcome | null) ?? null,
    priority: row.priority as LeadPriority,
    assignedTo: (row.assigned_to as string | null) ?? null,
    budgetInr: row.budget_inr ? Number(row.budget_inr) : null,
    preferredLocation: (row.preferred_location as string | null) ?? null,
    requirement: (row.requirement as string | null) ?? null,
    score: Number(row.score ?? 0),
    scoreBreakdown: (row.score_breakdown as Record<string, number>) ?? {},
    aiExplanation: (row.ai_explanation as string | null) ?? null,
    consentGiven: Boolean(row.consent_given),
    consentTimestamp: (row.consent_timestamp as string | null) ?? null,
    convertedContactId: (row.converted_contact_id as string | null) ?? null,
    createdAt: row.created_at as string,
  };

  return (
    <AppShell auth={auth}>
      <LeadDetailClient
        lead={lead}
        activities={activities}
        assignees={assignees}
        canAssign={canAssignLeads(auth.membership.role)}
        isOwner={canManageTeam(auth.membership.role)}
      />
    </AppShell>
  );
}

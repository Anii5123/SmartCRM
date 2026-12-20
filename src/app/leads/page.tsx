import { AppShell } from "@/components/layout/app-shell";
import {
  LeadsWorkspace,
  type LeadRow,
} from "@/components/leads/leads-workspace";
import { getOrgMemberDirectory } from "@/lib/auth/members";
import { canAssignLeads } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { LeadPriority, LeadSideOutcome, LeadStage } from "@/types/crm";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const auth = await requireOrgContext();
  const canAssign = canAssignLeads(auth.membership.role);
  const supabase = await createClient();

  const [{ data: rawLeads }, { userNameMap, salesAssignees }] =
    await Promise.all([
      supabase
        .from("leads")
        .select(
          "id, name, phone, email, source, stage, side_outcome, priority, assigned_to, budget_inr, preferred_location, requirement, score, converted_contact_id, created_at"
        )
        .eq("organization_id", auth.organization.id)
        .order("created_at", { ascending: false })
        .limit(1000),
      getOrgMemberDirectory(auth.organization.id),
    ]);

  const leads: LeadRow[] = (rawLeads ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    phone: (row.phone as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    source: row.source as string,
    stage: row.stage as LeadStage,
    sideOutcome: (row.side_outcome as LeadSideOutcome | null) ?? null,
    priority: row.priority as LeadPriority,
    assignedTo: (row.assigned_to as string | null) ?? null,
    assigneeName: row.assigned_to
      ? userNameMap.get(row.assigned_to as string) ?? "Assigned"
      : null,
    budgetInr: row.budget_inr ? Number(row.budget_inr) : null,
    preferredLocation: (row.preferred_location as string | null) ?? null,
    requirement: (row.requirement as string | null) ?? null,
    score: Number(row.score ?? 0),
    convertedContactId: (row.converted_contact_id as string | null) ?? null,
    createdAt: row.created_at as string,
  }));

  return (
    <AppShell auth={auth}>
      <LeadsWorkspace
        leads={leads}
        assignees={salesAssignees}
        canAssign={canAssign}
        openNewModalInitially={sp.new === "1"}
        initialSearch={sp.q ?? ""}
        enquiryFormPath={`/enquiry/${auth.organization.slug}`}
      />
    </AppShell>
  );
}

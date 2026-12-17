import { AppShell } from "@/components/layout/app-shell";
import {
  LeadsWorkspace,
  type AssigneeOption,
  type LeadRow,
} from "@/components/leads/leads-workspace";
import { canAssignLeads } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { LeadPriority, LeadSideOutcome, LeadStage } from "@/types/crm";

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const auth = await requireOrgContext();
  const canAssign = canAssignLeads(auth.membership.role);
  const supabase = await createClient();

  const [{ data: rawLeads }, { data: rawMembers }] = await Promise.all([
    supabase
      .from("leads")
      .select(
        "id, name, phone, email, source, stage, side_outcome, priority, assigned_to, budget_inr, preferred_location, requirement, score, converted_contact_id, created_at"
      )
      .eq("organization_id", auth.organization.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("memberships")
      .select("user_id, role, users(full_name)")
      .eq("organization_id", auth.organization.id)
      .eq("status", "active"),
  ]);

  const userNameMap = new Map<string, string>();
  const assignees: AssigneeOption[] = [];

  for (const m of rawMembers ?? []) {
    const userObj = Array.isArray(m.users) ? m.users[0] : m.users;
    const fullName =
      (userObj as { full_name?: string } | null)?.full_name ?? "Team Member";
    userNameMap.set(m.user_id as string, fullName);
    if (m.role !== "support") {
      assignees.push({
        userId: m.user_id as string,
        fullName,
        role: m.role as string,
      });
    }
  }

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
        assignees={assignees}
        canAssign={canAssign}
        openNewModalInitially={sp.new === "1"}
        enquiryFormPath={`/enquiry/${auth.organization.slug}`}
      />
    </AppShell>
  );
}

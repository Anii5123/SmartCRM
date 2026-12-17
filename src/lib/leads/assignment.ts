import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Picks the next active salesperson in round-robin order for an organization
 * based on fewest assigned open leads (with tie-break on member creation order).
 */
export async function pickNextAssignee(
  organizationId: string
): Promise<string | null> {
  const admin = createAdminClient();

  const { data: members } = await admin
    .from("memberships")
    .select("user_id, role, created_at")
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .in("role", ["sales_executive", "sales_manager", "owner"])
    .order("created_at", { ascending: true });

  if (!members || members.length === 0) {
    return null;
  }

  const executives = members.filter((m) => m.role === "sales_executive");
  const pool = executives.length > 0 ? executives : members;

  const { data: openLeads } = await admin
    .from("leads")
    .select("assigned_to")
    .eq("organization_id", organizationId)
    .not("stage", "in", '("won","lost")');

  const counts = new Map<string, number>();
  for (const m of pool) {
    counts.set(m.user_id as string, 0);
  }

  for (const lead of openLeads ?? []) {
    const uid = lead.assigned_to as string | null;
    if (uid && counts.has(uid)) {
      counts.set(uid, (counts.get(uid) ?? 0) + 1);
    }
  }

  let selectedUserId = pool[0].user_id as string;
  let minCount = Infinity;
  for (const m of pool) {
    const uid = m.user_id as string;
    const count = counts.get(uid) ?? 0;
    if (count < minCount) {
      minCount = count;
      selectedUserId = uid;
    }
  }

  return selectedUserId;
}

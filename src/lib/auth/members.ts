import { cache } from "react";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import { createClient } from "@/lib/supabase/server";

export interface OrgMemberDirectory {
  userNameMap: Map<string, string>;
  userNamesRecord: Record<string, string>;
  salesAssignees: AssigneeOption[];
  allAssignees: AssigneeOption[];
}

/**
 * Deduplicated per-request lookup for active organization members,
 * display names, and assignable sales reps.
 */
export const getOrgMemberDirectory = cache(
  async (organizationId: string): Promise<OrgMemberDirectory> => {
    const supabase = await createClient();
    const { data: rawMembers } = await supabase
      .from("memberships")
      .select("user_id, role, users(full_name)")
      .eq("organization_id", organizationId)
      .eq("status", "active");

    const userNameMap = new Map<string, string>();
    const userNamesRecord: Record<string, string> = {};
    const salesAssignees: AssigneeOption[] = [];
    const allAssignees: AssigneeOption[] = [];

    for (const m of rawMembers ?? []) {
      const userObj = Array.isArray(m.users) ? m.users[0] : m.users;
      const fullName =
        (userObj as { full_name?: string } | null)?.full_name ?? "Team Member";
      const userId = m.user_id as string;
      const role = m.role as string;
      const option: AssigneeOption = { userId, fullName, role };

      userNameMap.set(userId, fullName);
      userNamesRecord[userId] = fullName;
      allAssignees.push(option);
      if (role !== "support") {
        salesAssignees.push(option);
      }
    }

    return {
      userNameMap,
      userNamesRecord,
      salesAssignees,
      allAssignees,
    };
  }
);

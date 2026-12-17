import { describe, expect, it } from "vitest";
import {
  canAssignLeads,
  canManageTeam,
  canViewRevenueReports,
  formatRoleLabel,
  isValidRole,
} from "@/lib/auth/rbac";
import {
  resolveActiveMembership,
  type ActiveMembership,
} from "@/lib/auth/session";

function makeMembership(
  orgId: string,
  role: ActiveMembership["role"],
  status: ActiveMembership["status"] = "active"
): ActiveMembership {
  return {
    id: `mem-${orgId}`,
    organization_id: orgId,
    user_id: "user-1",
    role,
    team_name: null,
    status,
    organization: {
      id: orgId,
      name: `Org ${orgId}`,
      slug: `org-${orgId}`,
      industry: "real_estate",
      is_demo: false,
    },
  };
}

describe("Phase 1 RBAC & Tenant Session Resolution", () => {
  it("never trusts a spoofed preferred organization ID", () => {
    const memberships = [makeMembership("org-a", "owner")];
    const resolved = resolveActiveMembership(memberships, "org-attacker-b");
    expect(resolved?.organization_id).toBe("org-a");
  });

  it("ignores disabled memberships when resolving active workspace", () => {
    const memberships = [
      makeMembership("org-a", "owner", "disabled"),
      makeMembership("org-b", "sales_executive", "active"),
    ];
    const resolved = resolveActiveMembership(memberships, "org-a");
    expect(resolved?.organization_id).toBe("org-b");
  });

  it("enforces role permissions accurately", () => {
    expect(canManageTeam("owner")).toBe(true);
    expect(canManageTeam("sales_manager")).toBe(false);
    expect(canManageTeam("sales_executive")).toBe(false);
    expect(canManageTeam("support")).toBe(false);

    expect(canAssignLeads("owner")).toBe(true);
    expect(canAssignLeads("sales_manager")).toBe(true);
    expect(canAssignLeads("sales_executive")).toBe(false);

    expect(canViewRevenueReports("support")).toBe(false);
    expect(canViewRevenueReports("sales_executive")).toBe(true);
  });

  it("validates and formats role labels", () => {
    expect(isValidRole("owner")).toBe(true);
    expect(isValidRole("super_hacker")).toBe(false);
    expect(formatRoleLabel("sales_manager")).toBe("Sales Manager");
  });
});

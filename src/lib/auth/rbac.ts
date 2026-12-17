import { ROLE_PERMISSION_MATRIX, type RolePermissions, type UserRole } from "@/types/crm";

const ROLE_LABELS: Record<UserRole, string> = {
  owner: "Owner / Admin",
  sales_manager: "Sales Manager",
  sales_executive: "Sales Executive",
  support: "Support",
};

export function formatRoleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? role;
}

export function getPermissionsForRole(role: UserRole): RolePermissions {
  return ROLE_PERMISSION_MATRIX[role];
}

export function canManageTeam(role: UserRole): boolean {
  return ROLE_PERMISSION_MATRIX[role].usersAndSettings;
}

export function canAssignLeads(role: UserRole): boolean {
  return ROLE_PERMISSION_MATRIX[role].assignLeads !== "none";
}

export function canViewRevenueReports(role: UserRole): boolean {
  return ROLE_PERMISSION_MATRIX[role].revenueReports !== "none";
}

export function isValidRole(value: string): value is UserRole {
  return (
    value === "owner" ||
    value === "sales_manager" ||
    value === "sales_executive" ||
    value === "support"
  );
}

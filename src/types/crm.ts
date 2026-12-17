export type UserRole = "owner" | "sales_manager" | "sales_executive" | "support";

export type LeadStage =
  | "new"
  | "contacted"
  | "qualified"
  | "proposal_negotiation"
  | "won"
  | "lost";

export type LeadSideOutcome =
  | "not_interested"
  | "unreachable"
  | "nurture_later";

export type LeadPriority = "high" | "medium" | "low";

export type TaskType =
  | "call_customer"
  | "send_quotation"
  | "schedule_meeting"
  | "site_visit"
  | "product_demo"
  | "send_email"
  | "follow_up"
  | "contract_signing";

export type TaskStatus = "pending" | "completed" | "cancelled";

export type ActivityType =
  | "call"
  | "whatsapp"
  | "email"
  | "meeting"
  | "note"
  | "system";

export interface RolePermissions {
  viewLeads: "all" | "team" | "own" | "linked_to_tickets";
  assignLeads: "all" | "team" | "none";
  editDeals: "all" | "team" | "own" | "none";
  revenueReports: "all" | "team" | "own_targets" | "none";
  customerHistory: "all" | "team" | "own" | "all_without_revenue";
  supportTickets: "all" | "view" | "view_own" | "manage";
  usersAndSettings: boolean;
}

export const ROLE_PERMISSION_MATRIX: Record<UserRole, RolePermissions> = {
  owner: {
    viewLeads: "all",
    assignLeads: "all",
    editDeals: "all",
    revenueReports: "all",
    customerHistory: "all",
    supportTickets: "all",
    usersAndSettings: true,
  },
  sales_manager: {
    viewLeads: "team",
    assignLeads: "team",
    editDeals: "team",
    revenueReports: "team",
    customerHistory: "team",
    supportTickets: "view",
    usersAndSettings: false,
  },
  sales_executive: {
    viewLeads: "own",
    assignLeads: "none",
    editDeals: "own",
    revenueReports: "own_targets",
    customerHistory: "own",
    supportTickets: "view_own",
    usersAndSettings: false,
  },
  support: {
    viewLeads: "linked_to_tickets",
    assignLeads: "none",
    editDeals: "none",
    revenueReports: "none",
    customerHistory: "all_without_revenue",
    supportTickets: "manage",
    usersAndSettings: false,
  },
};

export interface LeadScoreBreakdown {
  budgetMatch: number; // max 25
  purchaseInterest: number; // max 25
  callResponse: number; // max 20
  shortTimeline: number; // max 20
  relevantLocation: number; // max 10
}

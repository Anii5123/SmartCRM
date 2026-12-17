import { normalizeIndianPhone } from "@/lib/format";
import { calculateLeadScore } from "@/lib/scoring";
import type { LeadPriority, LeadSideOutcome, LeadStage } from "@/types/crm";

export const LEAD_STAGE_LABELS: Record<LeadStage, string> = {
  new: "New Lead",
  contacted: "Contacted",
  qualified: "Qualified",
  proposal_negotiation: "Proposal / Negotiation",
  won: "Won",
  lost: "Lost",
};

export const LEAD_SIDE_OUTCOME_LABELS: Record<LeadSideOutcome, string> = {
  not_interested: "Not Interested",
  unreachable: "Unreachable",
  nurture_later: "Nurture Later",
};

export const LEAD_PRIORITY_STYLES: Record<
  LeadPriority,
  { label: string; className: string }
> = {
  high: { label: "High", className: "bg-danger-soft text-danger" },
  medium: { label: "Medium", className: "bg-warning-soft text-warning" },
  low: { label: "Low", className: "bg-secondary text-muted-foreground" },
};

export const LEAD_SOURCES = [
  { value: "manual", label: "Manual Entry" },
  { value: "website", label: "Website Enquiry" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "facebook", label: "Facebook" },
  { value: "referral", label: "Referral" },
  { value: "csv_import", label: "CSV Import" },
] as const;

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_ATTACHMENT_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export function validateAttachmentFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  if (!file.name || file.size <= 0) {
    return { valid: false, error: "File is empty." };
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return { valid: false, error: "File exceeds the 10 MB maximum limit." };
  }
  if (!ALLOWED_ATTACHMENT_MIMES.has(file.type)) {
    return {
      valid: false,
      error: `Unsupported file type (${file.type || "unknown"}). Allowed: PDF, images, Office docs, CSV, TXT.`,
    };
  }
  return { valid: true };
}

export function buildWhatsAppUrl(phone: string | null | undefined): string | null {
  const normalized = normalizeIndianPhone(phone);
  if (normalized.length < 10) return null;
  const withCountry = normalized.length === 10 ? `91${normalized}` : normalized;
  return `https://wa.me/${withCountry}`;
}

export function deriveInitialLeadScore(input: {
  budgetInr?: number | null;
  priority: LeadPriority;
  preferredLocation?: string | null;
  responded?: boolean;
}) {
  return calculateLeadScore({
    budgetMatch: input.budgetInr && input.budgetInr >= 2_500_000 ? 25 : input.budgetInr ? 15 : 0,
    purchaseInterest:
      input.priority === "high" ? 25 : input.priority === "medium" ? 15 : 5,
    callResponse: input.responded ? 20 : 0,
    shortTimeline: input.priority === "high" ? 20 : 10,
    relevantLocation: input.preferredLocation ? 10 : 0,
  });
}

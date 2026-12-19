import { z } from "zod";
import { formatINR } from "@/lib/format";
import type { LeadScoreBreakdown } from "@/types/crm";

export const scoreExplanationSchema = z.object({
  explanation: z.string().min(10).max(400),
  nextStep: z.string().min(5).max(240),
});

export const followUpDraftSchema = z.object({
  subject: z.string().min(3).max(160),
  message: z.string().min(10).max(1200),
});

export const conversationSummarySchema = z.object({
  budget: z.string().max(120).nullable(),
  preferredLocation: z.string().max(120).nullable(),
  requirement: z.string().max(180).nullable(),
  mainConcern: z.string().max(240).nullable(),
  nextFollowUp: z.string().max(120).nullable(),
});

export type ScoreExplanationOutput = z.infer<typeof scoreExplanationSchema>;
export type FollowUpDraftOutput = z.infer<typeof followUpDraftSchema>;
export type ConversationSummaryOutput = z.infer<typeof conversationSummarySchema>;

/**
 * Strips email addresses and phone numbers before sending any text to external LLM providers.
 */
export function redactPii(text: string): string {
  return text
    .replace(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
      "[REDACTED_EMAIL]"
    )
    .replace(
      /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,6}/g,
      (match) => {
        const digits = match.replace(/\D/g, "");
        return digits.length >= 8 ? "[REDACTED_PHONE]" : match;
      }
    );
}

export interface SanitizedLeadAiContext {
  firstName: string;
  stage: string;
  priority: string;
  budgetDisplay: string;
  preferredLocation: string;
  requirement: string;
  score: number;
  tier: string;
  breakdown: Partial<LeadScoreBreakdown>;
  recentNotes: string[];
}

/**
 * Builds minimal, PII-free lead context (explicitly omits phone, normalized_phone, and email).
 */
export function sanitizeLeadContextForAi(input: {
  name: string;
  stage: string;
  priority: string;
  budgetInr?: number | null;
  preferredLocation?: string | null;
  requirement?: string | null;
  score: number;
  tier: string;
  breakdown?: Partial<LeadScoreBreakdown>;
  recentSummaries?: string[];
}): SanitizedLeadAiContext {
  const firstName = input.name.trim().split(/\s+/)[0] || "Customer";
  return {
    firstName,
    stage: input.stage,
    priority: input.priority,
    budgetDisplay: input.budgetInr ? formatINR(input.budgetInr) : "Unspecified",
    preferredLocation: input.preferredLocation
      ? redactPii(input.preferredLocation)
      : "Unspecified",
    requirement: input.requirement
      ? redactPii(input.requirement)
      : "Property enquiry",
    score: input.score,
    tier: input.tier,
    breakdown: input.breakdown ?? {},
    recentNotes: (input.recentSummaries ?? [])
      .slice(0, 5)
      .map((s) => redactPii(s)),
  };
}

/**
 * Parses and Zod-validates JSON returned by an LLM (handles markdown code fences).
 */
export function parseAiJson<T>(
  rawText: string,
  schema: z.ZodType<T>
): { ok: true; data: T } | { ok: false; error: string } {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed: unknown = JSON.parse(cleaned);
    const result = schema.safeParse(parsed);
    if (!result.success) {
      return {
        ok: false,
        error: result.error.issues[0]?.message ?? "Schema mismatch",
      };
    }
    return { ok: true, data: result.data };
  } catch {
    return { ok: false, error: "Malformed JSON from AI provider" };
  }
}

export function buildFallbackScoreExplanation(
  ctx: SanitizedLeadAiContext
): ScoreExplanationOutput {
  const factors: string[] = [];
  if ((ctx.breakdown.budgetMatch ?? 0) >= 20)
    factors.push(`budget (${ctx.budgetDisplay}) fits available inventory`);
  if ((ctx.breakdown.purchaseInterest ?? 0) >= 20)
    factors.push("strong purchase intent");
  if ((ctx.breakdown.callResponse ?? 0) >= 15)
    factors.push("responsive to calls");
  if ((ctx.breakdown.shortTimeline ?? 0) >= 15)
    factors.push("short purchase timeline");
  if ((ctx.breakdown.relevantLocation ?? 0) >= 8)
    factors.push(`preferred location (${ctx.preferredLocation}) matches`);

  const summary =
    factors.length > 0
      ? `Scored ${ctx.score}/100 (${ctx.tier}) because ${factors.join(", ")}.`
      : `Scored ${ctx.score}/100 (${ctx.tier}) based on current enquiry details (${ctx.requirement}).`;

  const nextStep =
    ctx.score >= 70
      ? `Contact ${ctx.firstName} today and propose a site visit or property shortlist.`
      : ctx.score >= 40
        ? `Call ${ctx.firstName} to confirm budget (${ctx.budgetDisplay}) and timeline.`
        : `Send a brief WhatsApp/email check-in to qualify requirements and timeline.`;

  return { explanation: summary, nextStep };
}

export function buildFallbackFollowUpDraft(input: {
  ctx: SanitizedLeadAiContext;
  purpose: string;
  tone: string;
}): FollowUpDraftOutput {
  const { ctx, purpose, tone } = input;
  const greeting =
    tone === "friendly"
      ? `Hi ${ctx.firstName}, hope you're having a great day!`
      : `Hello ${ctx.firstName},`;

  let body = "";
  let subject = "";

  if (purpose === "site_visit") {
    subject = `Site visit availability for ${ctx.requirement}`;
    body = `${greeting} We would be glad to arrange a guided site visit for ${ctx.requirement} in ${ctx.preferredLocation} within your ${ctx.budgetDisplay} budget. Would tomorrow or this weekend work for you?`;
  } else if (purpose === "proposal") {
    subject = `Shortlisted options & pricing for ${ctx.requirement}`;
    body = `${greeting} Following our discussion, we have shortlisted matching ${ctx.requirement} options around ${ctx.budgetDisplay} in ${ctx.preferredLocation}. Let me know a good time to walk through the pricing and floor plans.`;
  } else if (purpose === "follow_up") {
    subject = `Quick follow-up on your ${ctx.requirement} enquiry`;
    body = `${greeting} Checking in regarding your interest in ${ctx.requirement} (${ctx.preferredLocation}, ${ctx.budgetDisplay}). Happy to answer any questions or share updated availability.`;
  } else {
    subject = `Regarding your ${ctx.requirement} enquiry`;
    body = `${greeting} Thank you for reaching out about ${ctx.requirement} in ${ctx.preferredLocation}. Based on your ${ctx.budgetDisplay} budget, we have strong matches available. Would you be free for a quick 5-minute call?`;
  }

  return { subject, message: body };
}

export function buildFallbackConversationSummary(
  rawNotes: string
): ConversationSummaryOutput {
  const safe = redactPii(rawNotes);
  const budgetMatch = safe.match(
    /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?\s*(?:lakh|lakhs|l|crore|crores|cr))/i
  );
  const bhkMatch = safe.match(/(\d+\s*bhk|villa|plot|penthouse|commercial)/i);
  const followUpMatch = safe.match(
    /(?:follow[- ]?up|call|visit|meet)\s*(?:on|by|next)?\s*(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|\d{1,2}\s+[a-z]{3,9})/i
  );
  const concernMatch = safe.match(
    /(?:concern|issue|worry|asked about|worried about|needs?)\s*[:\-]?\s*([^.\n]{4,90})/i
  );

  return {
    budget: budgetMatch ? budgetMatch[1].trim() : null,
    preferredLocation: null,
    requirement: bhkMatch ? bhkMatch[1].trim() : null,
    mainConcern: concernMatch ? concernMatch[1].trim() : null,
    nextFollowUp: followUpMatch ? followUpMatch[1].trim() : null,
  };
}

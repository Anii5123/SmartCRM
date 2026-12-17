import type { LeadScoreBreakdown } from "@/types/crm";

export type LeadTemperature = "Hot" | "Warm" | "Cold";

const WEIGHT_LIMITS: Record<keyof LeadScoreBreakdown, number> = {
  budgetMatch: 25,
  purchaseInterest: 25,
  callResponse: 20,
  shortTimeline: 20,
  relevantLocation: 10,
};

/**
 * Deterministic lead scoring calculation (0-100).
 * Keeps financial/scoring rules auditable and independent of AI availability.
 */
export function calculateLeadScore(input: Partial<LeadScoreBreakdown>): {
  score: number;
  tier: LeadTemperature;
  breakdown: LeadScoreBreakdown;
} {
  const clamp = (val: number | undefined, max: number) =>
    Math.max(0, Math.min(max, Math.round(val ?? 0)));

  const breakdown: LeadScoreBreakdown = {
    budgetMatch: clamp(input.budgetMatch, WEIGHT_LIMITS.budgetMatch),
    purchaseInterest: clamp(
      input.purchaseInterest,
      WEIGHT_LIMITS.purchaseInterest
    ),
    callResponse: clamp(input.callResponse, WEIGHT_LIMITS.callResponse),
    shortTimeline: clamp(input.shortTimeline, WEIGHT_LIMITS.shortTimeline),
    relevantLocation: clamp(
      input.relevantLocation,
      WEIGHT_LIMITS.relevantLocation
    ),
  };

  const score =
    breakdown.budgetMatch +
    breakdown.purchaseInterest +
    breakdown.callResponse +
    breakdown.shortTimeline +
    breakdown.relevantLocation;

  const tier: LeadTemperature =
    score >= 70 ? "Hot" : score >= 40 ? "Warm" : "Cold";

  return { score, tier, breakdown };
}

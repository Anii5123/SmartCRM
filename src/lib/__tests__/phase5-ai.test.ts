import { describe, expect, it } from "vitest";
import {
  buildFallbackConversationSummary,
  buildFallbackFollowUpDraft,
  buildFallbackScoreExplanation,
  parseAiJson,
  redactPii,
  sanitizeLeadContextForAi,
  scoreExplanationSchema,
} from "@/lib/ai/guardrails";

describe("Phase 5 AI Guardrails, PII Redaction & Fallbacks", () => {
  it("strips emails and phone numbers before sending text to LLMs", () => {
    const raw =
      "Call Rahul at +91 98765-43210 or 09123456789, email rahul.sharma@gmail.com about 2 BHK.";
    const redacted = redactPii(raw);
    expect(redacted).not.toContain("98765");
    expect(redacted).not.toContain("9123456789");
    expect(redacted).not.toContain("rahul.sharma@gmail.com");
    expect(redacted).toContain("[REDACTED_PHONE]");
    expect(redacted).toContain("[REDACTED_EMAIL]");
    expect(redacted).toContain("2 BHK");
  });

  it("constructs sanitized lead context without phone or email keys", () => {
    const ctx = sanitizeLeadContextForAi({
      name: "Rahul Sharma",
      stage: "qualified",
      priority: "high",
      budgetInr: 6_000_000,
      preferredLocation: "Pune",
      requirement: "2 BHK Apartment",
      score: 85,
      tier: "Hot",
      recentSummaries: ["Called 9876543210, sent brochure to rahul@test.com"],
    });

    const serialized = JSON.stringify(ctx);
    expect(ctx.firstName).toBe("Rahul");
    expect(serialized).not.toContain("9876543210");
    expect(serialized).not.toContain("rahul@test.com");
  });

  it("parses valid fenced JSON and rejects malformed AI payloads", () => {
    const good = parseAiJson(
      '```json\n{"explanation":"Budget matches 2 BHK range.","nextStep":"Call today"}\n```',
      scoreExplanationSchema
    );
    expect(good.ok).toBe(true);

    const bad = parseAiJson("not valid json", scoreExplanationSchema);
    expect(bad.ok).toBe(false);

    const incomplete = parseAiJson('{"explanation":"short"}', scoreExplanationSchema);
    expect(incomplete.ok).toBe(false);
  });

  it("provides deterministic fallbacks when AI is unavailable", () => {
    const ctx = sanitizeLeadContextForAi({
      name: "Rahul Sharma",
      stage: "new",
      priority: "high",
      budgetInr: 6_000_000,
      preferredLocation: "Pune",
      requirement: "2 BHK Apartment",
      score: 85,
      tier: "Hot",
      breakdown: {
        budgetMatch: 25,
        purchaseInterest: 25,
        callResponse: 20,
        shortTimeline: 15,
        relevantLocation: 0,
      },
    });

    const scoreOut = buildFallbackScoreExplanation(ctx);
    expect(scoreOut.explanation).toContain("85/100");
    expect(scoreOut.nextStep).toContain("Rahul");

    const draft = buildFallbackFollowUpDraft({
      ctx,
      purpose: "site_visit",
      tone: "professional",
    });
    expect(draft.subject).toContain("2 BHK");
    expect(draft.message).toContain("Rahul");

    const summary = buildFallbackConversationSummary(
      "Wants 2 BHK in Pune around 60L. Worried about covered parking. Follow-up on Friday."
    );
    expect(summary.budget).toContain("60L");
    expect(summary.requirement).toContain("2 BHK");
    expect(summary.nextFollowUp).toBe("Friday");
  });
});

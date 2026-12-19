"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  generateFollowUpDraft,
  generateScoreExplanation,
  summarizeConversationNotes,
} from "@/lib/ai/gemini";
import {
  sanitizeLeadContextForAi,
  type ConversationSummaryOutput,
  type FollowUpDraftOutput,
} from "@/lib/ai/guardrails";
import { requireOrgContext } from "@/lib/auth/session";
import { calculateLeadScore } from "@/lib/scoring";
import { createClient } from "@/lib/supabase/server";
import type { LeadScoreBreakdown } from "@/types/crm";

export async function explainLeadScoreAction(input: {
  leadId: string;
  breakdown?: Partial<LeadScoreBreakdown>;
}): Promise<{
  error?: string;
  score?: number;
  tier?: string;
  breakdown?: LeadScoreBreakdown;
  explanation?: string;
  nextStep?: string;
  source?: "gemini" | "fallback";
}> {
  const ctx = await requireOrgContext();
  const supabase = await createClient();

  const { data: lead, error } = await supabase
    .from("leads")
    .select(
      "id, name, stage, priority, budget_inr, preferred_location, requirement, score, score_breakdown"
    )
    .eq("id", input.leadId)
    .eq("organization_id", ctx.organization.id)
    .single();

  if (error || !lead) {
    return { error: "Lead not found." };
  }

  const rawBreakdown =
    input.breakdown ??
    ((lead.score_breakdown as Partial<LeadScoreBreakdown> | null) ?? {});
  const computed = calculateLeadScore(rawBreakdown);

  const { data: recentActs } = await supabase
    .from("activities")
    .select("summary")
    .eq("lead_id", lead.id)
    .eq("organization_id", ctx.organization.id)
    .order("created_at", { ascending: false })
    .limit(5);

  const sanitized = sanitizeLeadContextForAi({
    name: lead.name as string,
    stage: lead.stage as string,
    priority: lead.priority as string,
    budgetInr: lead.budget_inr ? Number(lead.budget_inr) : null,
    preferredLocation: (lead.preferred_location as string | null) ?? null,
    requirement: (lead.requirement as string | null) ?? null,
    score: computed.score,
    tier: computed.tier,
    breakdown: computed.breakdown,
    recentSummaries: (recentActs ?? []).map((a) => a.summary as string),
  });

  const aiOut = await generateScoreExplanation(sanitized);
  const fullExplanation = `${aiOut.result.explanation} Next: ${aiOut.result.nextStep}`;

  await supabase
    .from("leads")
    .update({
      score: computed.score,
      score_breakdown: computed.breakdown,
      ai_explanation: fullExplanation,
    })
    .eq("id", lead.id)
    .eq("organization_id", ctx.organization.id);

  revalidatePath(`/leads/${lead.id}`);
  revalidatePath("/leads");
  revalidatePath("/dashboard");

  return {
    score: computed.score,
    tier: computed.tier,
    breakdown: computed.breakdown,
    explanation: aiOut.result.explanation,
    nextStep: aiOut.result.nextStep,
    source: aiOut.source,
  };
}

const draftInputSchema = z.object({
  leadId: z.string().uuid(),
  purpose: z.enum(["intro", "site_visit", "follow_up", "proposal"]),
  tone: z.enum(["professional", "friendly", "direct"]),
  customContext: z.string().max(400).optional(),
});

export async function generateFollowUpDraftAction(input: {
  leadId: string;
  purpose: "intro" | "site_visit" | "follow_up" | "proposal";
  tone: "professional" | "friendly" | "direct";
  customContext?: string;
}): Promise<{
  error?: string;
  draft?: FollowUpDraftOutput;
  source?: "gemini" | "fallback";
}> {
  const ctx = await requireOrgContext();
  const parsed = draftInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Invalid draft request." };
  }

  const supabase = await createClient();
  const { data: lead, error } = await supabase
    .from("leads")
    .select(
      "id, name, stage, priority, budget_inr, preferred_location, requirement, score, score_breakdown"
    )
    .eq("id", parsed.data.leadId)
    .eq("organization_id", ctx.organization.id)
    .single();

  if (error || !lead) {
    return { error: "Lead not found." };
  }

  const score = Number(lead.score ?? 0);
  const tier = score >= 70 ? "Hot" : score >= 40 ? "Warm" : "Cold";
  const sanitized = sanitizeLeadContextForAi({
    name: lead.name as string,
    stage: lead.stage as string,
    priority: lead.priority as string,
    budgetInr: lead.budget_inr ? Number(lead.budget_inr) : null,
    preferredLocation: (lead.preferred_location as string | null) ?? null,
    requirement: (lead.requirement as string | null) ?? null,
    score,
    tier,
    breakdown:
      (lead.score_breakdown as Partial<LeadScoreBreakdown> | null) ?? {},
  });

  const out = await generateFollowUpDraft({
    ctx: sanitized,
    purpose: parsed.data.purpose,
    tone: parsed.data.tone,
    customContext: parsed.data.customContext,
  });

  return { draft: out.result, source: out.source };
}

export async function summarizeConversationAction(input: {
  leadId: string;
  rawNotes: string;
}): Promise<{
  error?: string;
  summary?: ConversationSummaryOutput;
  source?: "gemini" | "fallback";
}> {
  const ctx = await requireOrgContext();
  if (input.rawNotes.trim().length < 10) {
    return { error: "Enter at least 10 characters of call/meeting notes." };
  }

  const supabase = await createClient();
  const { data: lead } = await supabase
    .from("leads")
    .select("id")
    .eq("id", input.leadId)
    .eq("organization_id", ctx.organization.id)
    .single();

  if (!lead) {
    return { error: "Lead not found." };
  }

  const out = await summarizeConversationNotes(input.rawNotes);
  return { summary: out.result, source: out.source };
}

export async function confirmConversationSummaryAction(input: {
  leadId: string;
  summary: ConversationSummaryOutput;
}): Promise<{ error?: string; success?: string }> {
  const ctx = await requireOrgContext();
  const supabase = await createClient();

  const lines = [
    input.summary.budget ? `Budget: ${input.summary.budget}` : null,
    input.summary.preferredLocation
      ? `Preferred Location: ${input.summary.preferredLocation}`
      : null,
    input.summary.requirement
      ? `Requirement: ${input.summary.requirement}`
      : null,
    input.summary.mainConcern
      ? `Main Concern: ${input.summary.mainConcern}`
      : null,
    input.summary.nextFollowUp
      ? `Next Follow-up: ${input.summary.nextFollowUp}`
      : null,
  ].filter(Boolean);

  if (lines.length === 0) {
    return { error: "At least one summarized field must be filled before saving." };
  }

  const formattedNote = `Call Summary (Confirmed):\n• ${lines.join("\n• ")}`;

  const { error: noteErr } = await supabase.from("notes").insert({
    organization_id: ctx.organization.id,
    lead_id: input.leadId,
    author_id: ctx.user.id,
    content: formattedNote,
  });
  if (noteErr) return { error: noteErr.message };

  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    lead_id: input.leadId,
    user_id: ctx.user.id,
    activity_type: "call",
    direction: "outbound",
    summary: formattedNote,
  });

  const leadPatch: Record<string, unknown> = {
    last_contacted_at: new Date().toISOString(),
  };
  if (input.summary.preferredLocation) {
    leadPatch.preferred_location = input.summary.preferredLocation;
  }
  if (input.summary.requirement) {
    leadPatch.requirement = input.summary.requirement;
  }

  await supabase
    .from("leads")
    .update(leadPatch)
    .eq("id", input.leadId)
    .eq("organization_id", ctx.organization.id);

  revalidatePath(`/leads/${input.leadId}`);
  return { success: "Confirmed summary saved to timeline and lead profile." };
}

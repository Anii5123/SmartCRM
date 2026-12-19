import { GoogleGenAI } from "@google/genai";
import {
  buildFallbackConversationSummary,
  buildFallbackFollowUpDraft,
  buildFallbackScoreExplanation,
  conversationSummarySchema,
  followUpDraftSchema,
  parseAiJson,
  redactPii,
  scoreExplanationSchema,
  type ConversationSummaryOutput,
  type FollowUpDraftOutput,
  type SanitizedLeadAiContext,
  type ScoreExplanationOutput,
} from "@/lib/ai/guardrails";

async function callGeminiJson(prompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-flash-latest";

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.3,
      },
    });
    return response.text ?? null;
  } catch {
    return null;
  }
}

export async function generateScoreExplanation(
  ctx: SanitizedLeadAiContext
): Promise<{ result: ScoreExplanationOutput; source: "gemini" | "fallback" }> {
  const prompt = [
    "You are an assistant inside a Real Estate CRM.",
    "Given this anonymized lead profile and deterministic score breakdown, explain why the score is what it is and suggest ONE concrete next action.",
    "Return ONLY valid JSON: {\"explanation\": string, \"nextStep\": string}.",
    "Do NOT invent facts or mention any phone/email.",
    JSON.stringify(ctx),
  ].join("\n");

  const raw = await callGeminiJson(prompt);
  if (raw) {
    const parsed = parseAiJson(raw, scoreExplanationSchema);
    if (parsed.ok) {
      return { result: parsed.data, source: "gemini" };
    }
  }

  return { result: buildFallbackScoreExplanation(ctx), source: "fallback" };
}

export async function generateFollowUpDraft(input: {
  ctx: SanitizedLeadAiContext;
  purpose: string;
  tone: string;
  customContext?: string;
}): Promise<{ result: FollowUpDraftOutput; source: "gemini" | "fallback" }> {
  const safeCustom = input.customContext
    ? redactPii(input.customContext)
    : undefined;

  const prompt = [
    "You are a helpful Real Estate sales assistant.",
    `Draft a concise, polite ${input.tone} follow-up message for purpose "${input.purpose}".`,
    "Return ONLY valid JSON: {\"subject\": string, \"message\": string}.",
    "Use Indian Rupee Lakh/Crore conventions if referencing budget. Do not include placeholder phone numbers.",
    JSON.stringify({ lead: input.ctx, customContext: safeCustom }),
  ].join("\n");

  const raw = await callGeminiJson(prompt);
  if (raw) {
    const parsed = parseAiJson(raw, followUpDraftSchema);
    if (parsed.ok) {
      return { result: parsed.data, source: "gemini" };
    }
  }

  return {
    result: buildFallbackFollowUpDraft({
      ctx: input.ctx,
      purpose: input.purpose,
      tone: input.tone,
    }),
    source: "fallback",
  };
}

export async function summarizeConversationNotes(
  rawNotes: string
): Promise<{ result: ConversationSummaryOutput; source: "gemini" | "fallback" }> {
  const safeNotes = redactPii(rawNotes);
  const prompt = [
    "Extract structured Real Estate CRM fields from these anonymized call/meeting notes.",
    "Return ONLY valid JSON with nullable string keys: {\"budget\": string|null, \"preferredLocation\": string|null, \"requirement\": string|null, \"mainConcern\": string|null, \"nextFollowUp\": string|null}.",
    "Only extract facts explicitly stated in the notes.",
    `Notes:\n${safeNotes}`,
  ].join("\n");

  const raw = await callGeminiJson(prompt);
  if (raw) {
    const parsed = parseAiJson(raw, conversationSummarySchema);
    if (parsed.ok) {
      return { result: parsed.data, source: "gemini" };
    }
  }

  return {
    result: buildFallbackConversationSummary(safeNotes),
    source: "fallback",
  };
}

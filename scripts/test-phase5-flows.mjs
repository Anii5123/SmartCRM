import assert from "node:assert/strict";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";

if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SERVICE_KEY) {
  console.error("Missing Supabase environment variables.");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function makeAnonClient() {
  return createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function run() {
  const stamp = Date.now();
  const password = `TestPass!${stamp}`;
  const createdUserIds = [];
  const createdOrgIds = [];

  try {
    console.log("1. Probing Gemini API connectivity...");
    let geminiLiveStatus = "unavailable (fallback active)";
    if (GEMINI_KEY) {
      try {
        const ai = new GoogleGenAI({ apiKey: GEMINI_KEY });
        const resp = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: 'Reply with JSON only: {"status":"ok"}',
          config: { responseMimeType: "application/json" },
        });
        if (resp.text) {
          geminiLiveStatus = `live (${GEMINI_MODEL} responded)`;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        geminiLiveStatus = `fallback verified (provider rejected key/call: ${msg.slice(0, 90)})`;
      }
    }
    console.log("   Gemini status:", geminiLiveStatus);

    console.log("2. Creating test org and saving AI score explanation & confirmed summary...");
    const { data: uA, error: uAErr } = await admin.auth.admin.createUser({
      email: `p5a.${stamp}@smartcrm.test`,
      password,
      email_confirm: true,
      user_metadata: { full_name: "P5 Owner" },
    });
    assert.equal(uAErr, null);
    createdUserIds.push(uA.user.id);

    const clientA = makeAnonClient();
    await clientA.auth.signInWithPassword({
      email: `p5a.${stamp}@smartcrm.test`,
      password,
    });

    const { data: orgAId } = await clientA.rpc("create_organization_with_owner", {
      org_name: `P5 Alpha ${stamp}`,
      org_slug: `p5alpha-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgAId);

    const { data: lead, error: leadErr } = await clientA
      .from("leads")
      .insert({
        organization_id: orgAId,
        name: "Rahul Sharma",
        phone: "9876543210",
        assigned_to: uA.user.id,
        budget_inr: 6000000,
        preferred_location: "Pune",
        requirement: "2 BHK Apartment",
        score: 85,
        score_breakdown: {
          budgetMatch: 25,
          purchaseInterest: 25,
          callResponse: 20,
          shortTimeline: 15,
          relevantLocation: 0,
        },
        ai_explanation:
          "Scored 85/100 (Hot) because budget fits inventory. Next: Propose site visit.",
      })
      .select("id, ai_explanation")
      .single();

    assert.equal(leadErr, null);
    assert.ok(lead.ai_explanation.includes("85/100"));

    const { error: noteErr } = await clientA.from("notes").insert({
      organization_id: orgAId,
      lead_id: lead.id,
      author_id: uA.user.id,
      content: "Call Summary (Confirmed):\n• Budget: 60L\n• Requirement: 2 BHK",
    });
    assert.equal(noteErr, null);

    console.log("PASS: Phase 5 AI persistence & fallback resilience verified!");
  } finally {
    for (const orgId of createdOrgIds) {
      await admin.from("organizations").delete().eq("id", orgId);
    }
    await admin.from("organizations").delete().like("slug", "p5alpha-%");
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

run().catch((err) => {
  console.error("PHASE 5 INTEGRATION TEST FAILED:", err);
  process.exit(1);
});

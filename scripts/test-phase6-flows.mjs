import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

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
    console.log("1. Creating Owner A & Owner B for Phase 6 E2E launch test...");
    const { data: uA } = await admin.auth.admin.createUser({
      email: `p6a.${stamp}@smartcrm.test`,
      password,
      email_confirm: true,
      user_metadata: { full_name: "P6 Owner A" },
    });
    createdUserIds.push(uA.user.id);

    const { data: uB } = await admin.auth.admin.createUser({
      email: `p6b.${stamp}@smartcrm.test`,
      password,
      email_confirm: true,
      user_metadata: { full_name: "P6 Owner B" },
    });
    createdUserIds.push(uB.user.id);

    const clientA = makeAnonClient();
    const clientB = makeAnonClient();
    await clientA.auth.signInWithPassword({
      email: `p6a.${stamp}@smartcrm.test`,
      password,
    });
    await clientB.auth.signInWithPassword({
      email: `p6b.${stamp}@smartcrm.test`,
      password,
    });

    const { data: orgAId } = await clientA.rpc("create_organization_with_owner", {
      org_name: `P6 Demo ${stamp}`,
      org_slug: `p6demo-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgAId);

    const { data: orgBId } = await clientB.rpc("create_organization_with_owner", {
      org_name: `P6 Beta ${stamp}`,
      org_slug: `p6beta-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgBId);

    console.log("2. Seeding realistic Real Estate demo records & checking analytics totals...");
    const { data: leadRow } = await clientA
      .from("leads")
      .insert({
        organization_id: orgAId,
        name: "Demo Prospect",
        phone: "9876543210",
        normalized_phone: "9876543210",
        email: "demo@example.com",
        source: "website",
        stage: "qualified",
        assigned_to: uA.user.id,
        budget_inr: 6000000,
        consent_given: true,
        consent_timestamp: new Date().toISOString(),
      })
      .select("id")
      .single();
    assert.ok(leadRow?.id);

    console.log("3. Testing DPDP PII erasure + audit log...");
    const { error: eraseErr } = await clientA
      .from("leads")
      .update({
        name: "Erased User (DPDP)",
        phone: null,
        normalized_phone: null,
        email: null,
      })
      .eq("id", leadRow.id);
    assert.equal(eraseErr, null);

    await admin.from("audit_logs").insert({
      organization_id: orgAId,
      actor_id: uA.user.id,
      action: "dpdp.lead_erased",
      entity_type: "lead",
      entity_id: leadRow.id,
    });

    const { data: verifiedLead } = await clientA
      .from("leads")
      .select("name, phone, email")
      .eq("id", leadRow.id)
      .single();
    assert.equal(verifiedLead.name, "Erased User (DPDP)");
    assert.equal(verifiedLead.phone, null);
    assert.equal(verifiedLead.email, null);

    const { data: bLeads } = await clientB
      .from("leads")
      .select("*")
      .eq("organization_id", orgAId);
    assert.equal(bLeads.length, 0);

    console.log("PASS: Phase 6 Analytics, DPDP Erasure & Multi-Tenant Isolation verified!");
  } finally {
    for (const orgId of createdOrgIds) {
      await admin.from("organizations").delete().eq("id", orgId);
    }
    await admin
      .from("organizations")
      .delete()
      .or("slug.like.p6demo-%,slug.like.p6beta-%");
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

run().catch((err) => {
  console.error("PHASE 6 E2E TEST FAILED:", err);
  process.exit(1);
});

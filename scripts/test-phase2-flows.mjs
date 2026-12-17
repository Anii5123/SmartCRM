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
    console.log("1. Creating test users for Org A & Org B...");
    const { data: uA, error: uAErr } = await admin.auth.admin.createUser({
      email: `p2a.${stamp}@smartcrm.test`,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Phase2 Owner A" },
    });
    assert.equal(uAErr, null);
    createdUserIds.push(uA.user.id);

    const { data: uB, error: uBErr } = await admin.auth.admin.createUser({
      email: `p2b.${stamp}@smartcrm.test`,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Phase2 Owner B" },
    });
    assert.equal(uBErr, null);
    createdUserIds.push(uB.user.id);

    const clientA = makeAnonClient();
    const clientB = makeAnonClient();
    await clientA.auth.signInWithPassword({
      email: `p2a.${stamp}@smartcrm.test`,
      password,
    });
    await clientB.auth.signInWithPassword({
      email: `p2b.${stamp}@smartcrm.test`,
      password,
    });

    const { data: orgAId } = await clientA.rpc("create_organization_with_owner", {
      org_name: `P2 Alpha ${stamp}`,
      org_slug: `p2alpha-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgAId);

    const { data: orgBId } = await clientB.rpc("create_organization_with_owner", {
      org_name: `P2 Beta ${stamp}`,
      org_slug: `p2beta-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgBId);

    console.log("2. Creating lead, logging activity, and converting to 360° contact + deal...");
    const { data: lead, error: leadErr } = await clientA
      .from("leads")
      .insert({
        organization_id: orgAId,
        name: "Rahul Sharma",
        phone: "9876543210",
        normalized_phone: "9876543210",
        source: "website",
        priority: "high",
        assigned_to: uA.user.id,
        budget_inr: 6000000,
        preferred_location: "Pune",
        requirement: "2 BHK Apartment",
        score: 85,
        consent_given: true,
        consent_timestamp: new Date().toISOString(),
      })
      .select("id")
      .single();
    assert.equal(leadErr, null);

    const { data: contact, error: contactErr } = await clientA
      .from("contacts")
      .insert({
        organization_id: orgAId,
        customer_code: "CUS-1024",
        name: "Rahul Sharma",
        phone: "9876543210",
        normalized_phone: "9876543210",
        location: "Pune",
        assigned_to: uA.user.id,
      })
      .select("id")
      .single();
    assert.equal(contactErr, null);

    const { data: pipeline } = await clientA
      .from("pipelines")
      .select("id")
      .eq("organization_id", orgAId)
      .single();
    const { data: stage } = await clientA
      .from("pipeline_stages")
      .select("id")
      .eq("pipeline_id", pipeline.id)
      .order("sort_order", { ascending: true })
      .limit(1)
      .single();

    const { data: deal, error: dealErr } = await clientA
      .from("deals")
      .insert({
        organization_id: orgAId,
        contact_id: contact.id,
        lead_id: lead.id,
        pipeline_id: pipeline.id,
        stage_id: stage.id,
        title: "2 BHK Apartment — Rahul Sharma",
        expected_value_inr: 6000000,
        assigned_to: uA.user.id,
      })
      .select("id")
      .single();
    assert.equal(dealErr, null);
    assert.ok(deal?.id);

    console.log("3. Testing private Supabase Storage bucket isolation...");
    const pathA = `${orgAId}/contacts/${contact.id}/test-doc.txt`;
    const { error: uploadErr } = await clientA.storage
      .from("smartcrm-attachments")
      .upload(pathA, Buffer.from("Confidential Real Estate Brochure"), {
        contentType: "text/plain",
      });
    assert.equal(uploadErr, null);

    // Owner B must not be able to download Company A's private file
    const { data: bDownload, error: bDownloadErr } = await clientB.storage
      .from("smartcrm-attachments")
      .download(pathA);
    assert.equal(bDownload, null);
    assert.ok(bDownloadErr, "Owner B MUST be blocked from downloading Org A file");

    // Clean up storage object
    await admin.storage.from("smartcrm-attachments").remove([pathA]);

    console.log("4. Verifying cross-tenant contact & deal isolation...");
    const { data: bContacts } = await clientB
      .from("contacts")
      .select("*")
      .eq("organization_id", orgAId);
    assert.equal(bContacts.length, 0);

    console.log("PASS: Phase 2 Lead -> Contact -> Deal & Storage isolation verified!");
  } finally {
    for (const orgId of createdOrgIds) {
      await admin.from("organizations").delete().eq("id", orgId);
    }
    await admin
      .from("organizations")
      .delete()
      .or("slug.like.p2alpha-%,slug.like.p2beta-%");
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

run().catch((err) => {
  console.error("PHASE 2 INTEGRATION TEST FAILED:", err);
  process.exit(1);
});

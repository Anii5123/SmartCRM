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
    console.log("1. Creating Owner A, Support A, and Owner B...");
    const specs = [
      { key: "ownerA", email: `p3oa.${stamp}@smartcrm.test`, name: "P3 Owner A" },
      { key: "supportA", email: `p3sa.${stamp}@smartcrm.test`, name: "P3 Support A" },
      { key: "ownerB", email: `p3ob.${stamp}@smartcrm.test`, name: "P3 Owner B" },
    ];
    const users = {};
    for (const s of specs) {
      const { data, error } = await admin.auth.admin.createUser({
        email: s.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: s.name },
      });
      assert.equal(error, null);
      users[s.key] = { ...data.user, email: s.email };
      createdUserIds.push(data.user.id);
    }

    const clientA = makeAnonClient();
    const clientSupportA = makeAnonClient();
    const clientB = makeAnonClient();
    await clientA.auth.signInWithPassword({ email: users.ownerA.email, password });
    await clientSupportA.auth.signInWithPassword({
      email: users.supportA.email,
      password,
    });
    await clientB.auth.signInWithPassword({ email: users.ownerB.email, password });

    const { data: orgAId } = await clientA.rpc("create_organization_with_owner", {
      org_name: `P3 Alpha ${stamp}`,
      org_slug: `p3alpha-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgAId);

    const { data: orgBId } = await clientB.rpc("create_organization_with_owner", {
      org_name: `P3 Beta ${stamp}`,
      org_slug: `p3beta-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgBId);

    await admin.from("memberships").insert({
      organization_id: orgAId,
      user_id: users.supportA.id,
      role: "support",
      status: "active",
    });

    console.log("2. Creating Real Estate product & multiple deals for one customer...");
    const { data: prod, error: prodErr } = await clientA
      .from("products")
      .insert({
        organization_id: orgAId,
        project_name: "Skyline Residency",
        unit_type: "2 BHK Apartment",
        location: "Baner, Pune",
        price_inr: 6000000,
      })
      .select("id")
      .single();
    assert.equal(prodErr, null);

    const { data: contact, error: contactErr } = await clientA
      .from("contacts")
      .insert({
        organization_id: orgAId,
        customer_code: "CUS-3001",
        name: "Ananya Joshi",
        phone: "9811112222",
        assigned_to: users.ownerA.id,
      })
      .select("id")
      .single();
    assert.equal(contactErr, null);

    const { data: stages } = await clientA
      .from("pipeline_stages")
      .select("id, slug, is_won, is_lost")
      .eq("organization_id", orgAId)
      .order("sort_order", { ascending: true });
    assert.ok(stages && stages.length >= 6);

    const qualStage = stages[0];
    const wonStage = stages.find((s) => s.is_won);
    const lostStage = stages.find((s) => s.is_lost);

    const { data: deal1 } = await clientA
      .from("deals")
      .insert({
        organization_id: orgAId,
        contact_id: contact.id,
        product_id: prod.id,
        pipeline_id: (
          await clientA
            .from("pipelines")
            .select("id")
            .eq("organization_id", orgAId)
            .single()
        ).data.id,
        stage_id: qualStage.id,
        title: "Skyline Unit A",
        expected_value_inr: 6000000,
        assigned_to: users.ownerA.id,
      })
      .select("id")
      .single();

    const { data: deal2 } = await clientA
      .from("deals")
      .insert({
        organization_id: orgAId,
        contact_id: contact.id,
        pipeline_id: (
          await clientA
            .from("pipelines")
            .select("id")
            .eq("organization_id", orgAId)
            .single()
        ).data.id,
        stage_id: qualStage.id,
        title: "Skyline Unit B",
        expected_value_inr: 4500000,
        assigned_to: users.ownerA.id,
      })
      .select("id")
      .single();

    console.log("3. Closing Deal 1 as Won and Deal 2 as Lost with reason...");
    const { error: winErr } = await clientA
      .from("deals")
      .update({
        stage_id: wonStage.id,
        probability: 100,
        realized_value_inr: 6000000,
        closed_at: new Date().toISOString(),
      })
      .eq("id", deal1.id);
    assert.equal(winErr, null);

    const { error: loseErr } = await clientA
      .from("deals")
      .update({
        stage_id: lostStage.id,
        probability: 0,
        loss_reason: "Budget mismatch",
        closed_at: new Date().toISOString(),
      })
      .eq("id", deal2.id);
    assert.equal(loseErr, null);

    console.log("4. Verifying Support & Cross-Tenant RLS restrictions on deals...");
    const { data: supportDeals } = await clientSupportA
      .from("deals")
      .select("*")
      .eq("organization_id", orgAId);
    assert.equal(
      supportDeals.length,
      0,
      "Support role MUST NOT read revenue deals"
    );

    const { data: bDeals } = await clientB
      .from("deals")
      .select("*")
      .eq("organization_id", orgAId);
    assert.equal(bDeals.length, 0, "Owner B MUST NOT read Org A deals");

    console.log("PASS: Phase 3 Pipeline, Multiple Deals, Won/Lost & RBAC/RLS verified!");
  } finally {
    for (const orgId of createdOrgIds) {
      await admin.from("organizations").delete().eq("id", orgId);
    }
    await admin
      .from("organizations")
      .delete()
      .or("slug.like.p3alpha-%,slug.like.p3beta-%");
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

run().catch((err) => {
  console.error("PHASE 3 INTEGRATION TEST FAILED:", err);
  process.exit(1);
});

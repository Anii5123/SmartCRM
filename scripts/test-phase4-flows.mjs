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
    console.log("1. Creating Owner A, Exec A, and Owner B...");
    const specs = [
      { key: "ownerA", email: `p4oa.${stamp}@smartcrm.test`, name: "P4 Owner A" },
      { key: "execA", email: `p4ea.${stamp}@smartcrm.test`, name: "P4 Exec A" },
      { key: "ownerB", email: `p4ob.${stamp}@smartcrm.test`, name: "P4 Owner B" },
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
    const clientB = makeAnonClient();
    await clientA.auth.signInWithPassword({ email: users.ownerA.email, password });
    await clientB.auth.signInWithPassword({ email: users.ownerB.email, password });

    const { data: orgAId } = await clientA.rpc("create_organization_with_owner", {
      org_name: `P4 Alpha ${stamp}`,
      org_slug: `p4alpha-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgAId);

    const { data: orgBId } = await clientB.rpc("create_organization_with_owner", {
      org_name: `P4 Beta ${stamp}`,
      org_slug: `p4beta-${stamp}`,
      org_industry: "real_estate",
    });
    createdOrgIds.push(orgBId);

    await admin.from("memberships").insert({
      organization_id: orgAId,
      user_id: users.execA.id,
      role: "sales_executive",
      status: "active",
    });

    console.log("2. Creating 50h uncontacted lead & due task in Org A...");
    const past50h = new Date(Date.now() - 50 * 3600 * 1000).toISOString();
    const { data: staleLead, error: leadErr } = await admin
      .from("leads")
      .insert({
        organization_id: orgAId,
        name: "Stale Lead 50h",
        phone: "9822223333",
        assigned_to: users.execA.id,
        created_at: past50h,
      })
      .select("id")
      .single();
    assert.equal(leadErr, null);

    const past1h = new Date(Date.now() - 3600 * 1000).toISOString();
    const { data: task, error: taskErr } = await clientA
      .from("tasks")
      .insert({
        organization_id: orgAId,
        lead_id: staleLead.id,
        assignee_id: users.execA.id,
        created_by: users.ownerA.id,
        task_type: "site_visit",
        title: "Site Visit - Skyline",
        due_at: past1h,
        status: "pending",
      })
      .select("id")
      .single();
    assert.equal(taskErr, null);

    console.log("3. Verifying idempotent atomic claims (run 1 claims, run 2 skips)...");
    const nowIso = new Date().toISOString();
    const { data: claim24First } = await admin
      .from("leads")
      .update({ escalated_24h_at: nowIso })
      .eq("id", staleLead.id)
      .is("escalated_24h_at", null)
      .select("id");
    assert.equal(claim24First.length, 1);

    const { data: claim24Second } = await admin
      .from("leads")
      .update({ escalated_24h_at: nowIso })
      .eq("id", staleLead.id)
      .is("escalated_24h_at", null)
      .select("id");
    assert.equal(claim24Second.length, 0, "24h claim MUST be idempotent");

    const { data: claim48First } = await admin
      .from("leads")
      .update({ escalated_48h_at: nowIso })
      .eq("id", staleLead.id)
      .is("escalated_48h_at", null)
      .select("id");
    assert.equal(claim48First.length, 1);

    const { data: claim48Second } = await admin
      .from("leads")
      .update({ escalated_48h_at: nowIso })
      .eq("id", staleLead.id)
      .is("escalated_48h_at", null)
      .select("id");
    assert.equal(claim48Second.length, 0, "48h claim MUST be idempotent");

    const { data: claimTaskFirst } = await admin
      .from("tasks")
      .update({ reminded_at: nowIso })
      .eq("id", task.id)
      .is("reminded_at", null)
      .select("id");
    assert.equal(claimTaskFirst.length, 1);

    const { data: claimTaskSecond } = await admin
      .from("tasks")
      .update({ reminded_at: nowIso })
      .eq("id", task.id)
      .is("reminded_at", null)
      .select("id");
    assert.equal(claimTaskSecond.length, 0, "Task reminder MUST be idempotent");

    console.log("4. Verifying task completion & cross-tenant RLS isolation...");
    const { error: completeErr } = await clientA
      .from("tasks")
      .update({ status: "completed", completed_at: nowIso })
      .eq("id", task.id);
    assert.equal(completeErr, null);

    const { data: bTasks } = await clientB
      .from("tasks")
      .select("*")
      .eq("organization_id", orgAId);
    assert.equal(bTasks.length, 0, "Owner B MUST NOT read Org A tasks");

    console.log("PASS: Phase 4 Tasks, Idempotent Claims & Cross-Tenant RLS verified!");
  } finally {
    for (const orgId of createdOrgIds) {
      await admin.from("organizations").delete().eq("id", orgId);
    }
    await admin
      .from("organizations")
      .delete()
      .or("slug.like.p4alpha-%,slug.like.p4beta-%");
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

run().catch((err) => {
  console.error("PHASE 4 INTEGRATION TEST FAILED:", err);
  process.exit(1);
});

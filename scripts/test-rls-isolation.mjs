import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SERVICE_KEY) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL, PUBLISHABLE_KEY, or SUPABASE_SERVICE_ROLE_KEY."
  );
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
    console.log("1. Creating test users (Owner A, Exec A, Owner B)...");
    const usersSpec = [
      { key: "ownerA", email: `ownera.${stamp}@smartcrm.test`, name: "Owner A" },
      { key: "execA", email: `execa.${stamp}@smartcrm.test`, name: "Exec A" },
      { key: "ownerB", email: `ownerb.${stamp}@smartcrm.test`, name: "Owner B" },
    ];
    const users = {};

    for (const u of usersSpec) {
      const { data, error } = await admin.auth.admin.createUser({
        email: u.email,
        password,
        email_confirm: true,
        user_metadata: { full_name: u.name },
      });
      if (error || !data.user) {
        throw new Error(`Failed creating ${u.key}: ${error?.message}`);
      }
      users[u.key] = { ...data.user, email: u.email };
      createdUserIds.push(data.user.id);
    }

    console.log("2. Signing in as Owner A & Owner B and creating two isolated orgs...");
    const clientA = makeAnonClient();
    const clientExecA = makeAnonClient();
    const clientB = makeAnonClient();

    assert.equal(
      (await clientA.auth.signInWithPassword({ email: users.ownerA.email, password })).error,
      null
    );
    assert.equal(
      (await clientExecA.auth.signInWithPassword({ email: users.execA.email, password })).error,
      null
    );
    assert.equal(
      (await clientB.auth.signInWithPassword({ email: users.ownerB.email, password })).error,
      null
    );

    const { data: orgAId, error: orgAErr } = await clientA.rpc(
      "create_organization_with_owner",
      {
        org_name: `Alpha Realty ${stamp}`,
        org_slug: `alpha-${stamp}`,
        org_industry: "real_estate",
      }
    );
    if (orgAErr || !orgAId) {
      throw new Error(`create_organization_with_owner failed for Org A: ${orgAErr?.message}`);
    }
    createdOrgIds.push(orgAId);

    const { data: orgBId, error: orgBErr } = await clientB.rpc(
      "create_organization_with_owner",
      {
        org_name: `Beta Realty ${stamp}`,
        org_slug: `beta-${stamp}`,
        org_industry: "real_estate",
      }
    );
    if (orgBErr || !orgBId) {
      throw new Error(`create_organization_with_owner failed for Org B: ${orgBErr?.message}`);
    }
    createdOrgIds.push(orgBId);

    // Add Exec A as sales_executive in Org A
    const { error: memErr } = await admin.from("memberships").insert({
      organization_id: orgAId,
      user_id: users.execA.id,
      role: "sales_executive",
      status: "active",
    });
    assert.equal(memErr, null);

    console.log("3. Seeding Company A & Company B leads...");
    const { data: leadA, error: leadAErr } = await clientA
      .from("leads")
      .insert({
        organization_id: orgAId,
        name: "Alpha Lead",
        phone: "9800000001",
        assigned_to: users.ownerA.id,
      })
      .select("id")
      .single();
    assert.equal(leadAErr, null);
    assert.ok(leadA?.id);

    const { data: leadB, error: leadBErr } = await clientB
      .from("leads")
      .insert({
        organization_id: orgBId,
        name: "Beta Secret Lead",
        phone: "9800000002",
        assigned_to: users.ownerB.id,
      })
      .select("id")
      .single();
    assert.equal(leadBErr, null);
    assert.ok(leadB?.id);

    console.log("4. Verifying cross-company read & write isolation...");
    const { data: aReadsB, error: aReadsBErr } = await clientA
      .from("leads")
      .select("*")
      .eq("organization_id", orgBId);
    assert.equal(aReadsBErr, null);
    assert.equal(aReadsB.length, 0, "Owner A MUST NOT read Company B leads");

    const { data: bReadsA, error: bReadsAErr } = await clientB
      .from("leads")
      .select("*")
      .eq("organization_id", orgAId);
    assert.equal(bReadsAErr, null);
    assert.equal(bReadsA.length, 0, "Owner B MUST NOT read Company A leads");

    // Cross-tenant insert must fail RLS
    const { error: crossInsertErr } = await clientA.from("leads").insert({
      organization_id: orgBId,
      name: "Spoofed Cross-Tenant Lead",
    });
    assert.ok(crossInsertErr, "Owner A MUST BE BLOCKED from inserting into Company B");

    // Sales Executive A must not read Owner A's lead assigned to Owner A
    const { data: execReadsOwnerLead } = await clientExecA
      .from("leads")
      .select("*")
      .eq("id", leadA.id);
    assert.equal(
      execReadsOwnerLead.length,
      0,
      "Sales Executive A MUST NOT read another user's lead"
    );

    // Sales Executive A must not read audit_logs (Owner only)
    const { data: execAudit } = await clientExecA
      .from("audit_logs")
      .select("*")
      .eq("organization_id", orgAId);
    assert.equal(execAudit.length, 0, "Sales Executive MUST NOT read audit_logs");

    console.log("PASS: Two test organizations are completely isolated under PostgreSQL RLS!");
  } finally {
    console.log("5. Cleaning up test organizations and users...");
    for (const orgId of createdOrgIds) {
      const { error: delOrgErr } = await admin
        .from("organizations")
        .delete()
        .eq("id", orgId);
      if (delOrgErr) {
        console.warn(`Cleanup org ${orgId} warning:`, delOrgErr.message);
      }
    }
    // Clean any leftover test orgs from interrupted runs
    await admin
      .from("organizations")
      .delete()
      .or("slug.like.alpha-%,slug.like.beta-%");
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  }
}

run().catch((err) => {
  console.error("RLS ISOLATION TEST FAILED:", err);
  process.exit(1);
});

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Populates 100% fictional Pune Real Estate sample data for live product demos.
 * Never mixes real client information into demo workspaces.
 */
export async function seedDemoWorkspace(
  supabase: SupabaseClient,
  organizationId: string,
  ownerUserId: string
): Promise<{ seeded: boolean; message: string }> {
  const { count: existingLeads } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);

  if ((existingLeads ?? 0) > 0) {
    return {
      seeded: false,
      message: "Workspace already has leads. Demo seed runs only on empty workspaces.",
    };
  }

  // Mark organization as demo-capable sample workspace
  await supabase
    .from("organizations")
    .update({ is_demo: true })
    .eq("id", organizationId);

  // 1. Seed Real Estate Inventory
  const { data: products } = await supabase
    .from("products")
    .insert([
      {
        organization_id: organizationId,
        project_name: "Skyline Residency",
        unit_type: "2 BHK Apartment",
        location: "Baner, Pune",
        price_inr: 6_000_000,
        status: "available",
      },
      {
        organization_id: organizationId,
        project_name: "Emerald Greens",
        unit_type: "3 BHK Luxury Flat",
        location: "Kharadi, Pune",
        price_inr: 9_500_000,
        status: "available",
      },
      {
        organization_id: organizationId,
        project_name: "Horizon Villas",
        unit_type: "4 BHK Villa",
        location: "Hinjewadi, Pune",
        price_inr: 16_500_000,
        status: "available",
      },
    ])
    .select("id");

  const prod1 = products?.[0]?.id ?? null;
  const prod2 = products?.[1]?.id ?? null;

  // 2. Seed Contacts (Converted Customers)
  const { data: contacts } = await supabase
    .from("contacts")
    .insert([
      {
        organization_id: organizationId,
        customer_code: "CUS-1024",
        name: "Rahul Sharma (Sample)",
        phone: "9876500001",
        normalized_phone: "9876500001",
        email: "rahul.sample@example.com",
        location: "Baner, Pune",
        assigned_to: ownerUserId,
        total_purchases_inr: 6_000_000,
      },
      {
        organization_id: organizationId,
        customer_code: "CUS-1025",
        name: "Priya Kulkarni (Sample)",
        phone: "9876500002",
        normalized_phone: "9876500002",
        email: "priya.sample@example.com",
        location: "Kharadi, Pune",
        assigned_to: ownerUserId,
        total_purchases_inr: 0,
      },
    ])
    .select("id");

  const contact1 = contacts?.[0]?.id ?? null;
  const contact2 = contacts?.[1]?.id ?? null;

  // 3. Seed Sample Leads across stages
  const { data: leads } = await supabase
    .from("leads")
    .insert([
      {
        organization_id: organizationId,
        name: "Rahul Sharma (Sample)",
        phone: "9876500001",
        normalized_phone: "9876500001",
        email: "rahul.sample@example.com",
        source: "website",
        stage: "won",
        priority: "high",
        assigned_to: ownerUserId,
        budget_inr: 6_000_000,
        preferred_location: "Baner, Pune",
        requirement: "2 BHK Apartment",
        score: 95,
        ai_explanation:
          "Scored 95/100 (Hot): Budget matches Skyline Residency and immediate purchase timeline.",
        converted_contact_id: contact1,
        consent_given: true,
        consent_timestamp: new Date().toISOString(),
        last_contacted_at: new Date().toISOString(),
      },
      {
        organization_id: organizationId,
        name: "Priya Kulkarni (Sample)",
        phone: "9876500002",
        normalized_phone: "9876500002",
        email: "priya.sample@example.com",
        source: "whatsapp",
        stage: "qualified",
        priority: "high",
        assigned_to: ownerUserId,
        budget_inr: 9_500_000,
        preferred_location: "Kharadi, Pune",
        requirement: "3 BHK Luxury Flat",
        score: 85,
        ai_explanation:
          "Scored 85/100 (Hot): Strong purchase interest and matching Kharadi inventory.",
        converted_contact_id: contact2,
        last_contacted_at: new Date().toISOString(),
      },
      {
        organization_id: organizationId,
        name: "Vikram Patil (Sample)",
        phone: "9876500003",
        normalized_phone: "9876500003",
        source: "facebook",
        stage: "contacted",
        priority: "medium",
        assigned_to: ownerUserId,
        budget_inr: 6_500_000,
        preferred_location: "Baner, Pune",
        requirement: "2 BHK Apartment",
        score: 65,
        ai_explanation:
          "Scored 65/100 (Warm): Budget matches; confirm weekend site visit.",
        last_contacted_at: new Date().toISOString(),
      },
      {
        organization_id: organizationId,
        name: "Sneha Deshmukh (Sample)",
        phone: "9876500004",
        normalized_phone: "9876500004",
        source: "referral",
        stage: "new",
        priority: "high",
        assigned_to: ownerUserId,
        budget_inr: 15_000_000,
        preferred_location: "Hinjewadi, Pune",
        requirement: "4 BHK Villa",
        score: 80,
        ai_explanation:
          "Scored 80/100 (Hot): High-budget referral enquiry awaiting first call.",
      },
      {
        organization_id: organizationId,
        name: "Arjun Nair (Sample)",
        phone: "9876500005",
        normalized_phone: "9876500005",
        source: "csv_import",
        stage: "lost",
        side_outcome: "not_interested",
        priority: "low",
        assigned_to: ownerUserId,
        budget_inr: 3_500_000,
        preferred_location: "Wakad, Pune",
        requirement: "1 BHK Flat",
        score: 30,
      },
    ])
    .select("id");

  const lead3 = leads?.[2]?.id ?? null;
  const lead4 = leads?.[3]?.id ?? null;

  // 4. Seed Deals across Pipeline Stages
  const { data: pipeline } = await supabase
    .from("pipelines")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("is_default", true)
    .limit(1)
    .maybeSingle();

  if (pipeline && contact1 && contact2) {
    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, slug, default_probability")
      .eq("pipeline_id", pipeline.id);

    const bySlug = new Map(
      (stages ?? []).map((s) => [s.slug as string, s])
    );

    const wonStage = bySlug.get("won");
    const proposalStage = bySlug.get("proposal");
    const siteVisitStage = bySlug.get("site_visit");
    const lostStage = bySlug.get("lost");

    const dealInserts = [];
    if (wonStage) {
      dealInserts.push({
        organization_id: organizationId,
        contact_id: contact1,
        product_id: prod1,
        pipeline_id: pipeline.id,
        stage_id: wonStage.id,
        title: "Skyline Residency #402 (Sample)",
        expected_value_inr: 6_000_000,
        realized_value_inr: 6_000_000,
        probability: 100,
        assigned_to: ownerUserId,
        closed_at: new Date().toISOString(),
      });
    }
    if (proposalStage) {
      dealInserts.push({
        organization_id: organizationId,
        contact_id: contact2,
        product_id: prod2,
        pipeline_id: pipeline.id,
        stage_id: proposalStage.id,
        title: "Emerald Greens 3 BHK (Sample)",
        expected_value_inr: 9_500_000,
        realized_value_inr: 0,
        probability: proposalStage.default_probability,
        assigned_to: ownerUserId,
      });
    }
    if (siteVisitStage) {
      dealInserts.push({
        organization_id: organizationId,
        contact_id: contact1,
        product_id: prod2,
        pipeline_id: pipeline.id,
        stage_id: siteVisitStage.id,
        title: "Investment Unit — Emerald (Sample)",
        expected_value_inr: 8_000_000,
        realized_value_inr: 0,
        probability: siteVisitStage.default_probability,
        assigned_to: ownerUserId,
      });
    }
    if (lostStage) {
      dealInserts.push({
        organization_id: organizationId,
        contact_id: contact2,
        pipeline_id: pipeline.id,
        stage_id: lostStage.id,
        title: "Baner Commercial Unit (Sample)",
        expected_value_inr: 4_500_000,
        realized_value_inr: 0,
        probability: 0,
        loss_reason: "Budget mismatch",
        assigned_to: ownerUserId,
        closed_at: new Date().toISOString(),
      });
    }

    if (dealInserts.length > 0) {
      await supabase.from("deals").insert(dealInserts);
    }
  }

  // 5. Seed Sample Tasks (Today & Overdue)
  const inTwoHours = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
  const twoHoursAgo = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  await supabase.from("tasks").insert([
    {
      organization_id: organizationId,
      lead_id: lead4,
      assignee_id: ownerUserId,
      created_by: ownerUserId,
      task_type: "call_customer",
      title: "Call Sneha Deshmukh about Horizon Villas (Sample)",
      due_at: twoHoursAgo,
      status: "pending",
    },
    {
      organization_id: organizationId,
      lead_id: lead3,
      assignee_id: ownerUserId,
      created_by: ownerUserId,
      task_type: "site_visit",
      title: "Confirm Skyline Residency site visit (Sample)",
      due_at: inTwoHours,
      status: "pending",
    },
  ]);

  return {
    seeded: true,
    message:
      "Loaded realistic Pune Real Estate sample data (3 properties, 5 leads, 2 customers, 4 deals, 2 tasks).",
  };
}

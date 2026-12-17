"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { canManageTeam } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import {
  validateStageTransition,
  type StageInfo,
} from "@/lib/deals/metrics";
import { createClient } from "@/lib/supabase/server";

export interface DealActionState {
  error?: string;
  success?: string;
}

const createDealSchema = z.object({
  title: z.string().trim().min(2, "Deal title is required.").max(180),
  contactId: z.string().uuid("Select a customer contact."),
  productId: z.string().uuid().optional().or(z.literal("")),
  stageId: z.string().uuid("Select a pipeline stage."),
  expectedValueInr: z.coerce.number().nonnegative(),
  expectedCloseDate: z.string().optional().or(z.literal("")),
  assignedTo: z.string().uuid().optional().or(z.literal("")),
});

const createProductSchema = z.object({
  projectName: z.string().trim().min(2, "Project name is required.").max(150),
  unitType: z.string().trim().min(1, "Unit type is required.").max(80),
  location: z.string().trim().max(150).optional(),
  priceInr: z.coerce.number().positive("Price must be greater than 0."),
});

async function recalculateContactPurchases(
  organizationId: string,
  contactId: string
) {
  const supabase = await createClient();
  const { data: wonStages } = await supabase
    .from("pipeline_stages")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("is_won", true);

  const wonStageIds = (wonStages ?? []).map((s) => s.id as string);
  if (wonStageIds.length === 0) return;

  const { data: wonDeals } = await supabase
    .from("deals")
    .select("realized_value_inr, expected_value_inr")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .in("stage_id", wonStageIds);

  const total = (wonDeals ?? []).reduce((sum, d) => {
    const val = Number(d.realized_value_inr || d.expected_value_inr || 0);
    return sum + val;
  }, 0);

  await supabase
    .from("contacts")
    .update({ total_purchases_inr: total })
    .eq("id", contactId)
    .eq("organization_id", organizationId);
}

export async function createDealAction(
  _prev: DealActionState,
  formData: FormData
): Promise<DealActionState> {
  const ctx = await requireOrgContext();
  if (ctx.membership.role === "support") {
    return { error: "Support users do not have access to Deals." };
  }

  const parsed = createDealSchema.safeParse({
    title: formData.get("title"),
    contactId: formData.get("contactId"),
    productId: formData.get("productId")?.toString() || "",
    stageId: formData.get("stageId"),
    expectedValueInr: formData.get("expectedValueInr") || 0,
    expectedCloseDate: formData.get("expectedCloseDate")?.toString() || "",
    assignedTo: formData.get("assignedTo")?.toString() || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid deal data." };
  }

  const supabase = await createClient();
  const { data: stage } = await supabase
    .from("pipeline_stages")
    .select("id, pipeline_id, default_probability, is_won, is_lost")
    .eq("id", parsed.data.stageId)
    .eq("organization_id", ctx.organization.id)
    .single();

  if (!stage) {
    return { error: "Invalid pipeline stage." };
  }

  const isWon = Boolean(stage.is_won);
  const { data: created, error } = await supabase
    .from("deals")
    .insert({
      organization_id: ctx.organization.id,
      contact_id: parsed.data.contactId,
      product_id: parsed.data.productId || null,
      pipeline_id: stage.pipeline_id,
      stage_id: stage.id,
      title: parsed.data.title,
      expected_value_inr: parsed.data.expectedValueInr,
      realized_value_inr: isWon ? parsed.data.expectedValueInr : 0,
      probability: stage.default_probability,
      assigned_to: parsed.data.assignedTo || ctx.user.id,
      expected_close_date: parsed.data.expectedCloseDate || null,
      closed_at: isWon ? new Date().toISOString() : null,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { error: error?.message ?? "Could not create deal." };
  }

  if (isWon) {
    await recalculateContactPurchases(
      ctx.organization.id,
      parsed.data.contactId
    );
  }

  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    contact_id: parsed.data.contactId,
    deal_id: created.id,
    user_id: ctx.user.id,
    activity_type: "system",
    summary: `Deal created: ${parsed.data.title}`,
  });

  revalidatePath("/deals");
  revalidatePath("/dashboard");
  revalidatePath(`/contacts/${parsed.data.contactId}`);
  return { success: `Deal "${parsed.data.title}" created.` };
}

export async function moveDealStageAction(input: {
  dealId: string;
  targetStageId: string;
  lossReason?: string | null;
  realizedValueInr?: number | null;
}): Promise<DealActionState> {
  const ctx = await requireOrgContext();
  if (ctx.membership.role === "support") {
    return { error: "Support users cannot modify deals." };
  }

  const supabase = await createClient();

  const [{ data: deal }, { data: stageRow }] = await Promise.all([
    supabase
      .from("deals")
      .select("id, title, contact_id, stage_id, expected_value_inr")
      .eq("id", input.dealId)
      .eq("organization_id", ctx.organization.id)
      .single(),
    supabase
      .from("pipeline_stages")
      .select("id, name, slug, sort_order, default_probability, is_won, is_lost")
      .eq("id", input.targetStageId)
      .eq("organization_id", ctx.organization.id)
      .single(),
  ]);

  if (!deal || !stageRow) {
    return { error: "Deal or target stage not found." };
  }

  const targetStage: StageInfo = {
    id: stageRow.id as string,
    name: stageRow.name as string,
    slug: stageRow.slug as string,
    sortOrder: Number(stageRow.sort_order),
    defaultProbability: Number(stageRow.default_probability),
    isWon: Boolean(stageRow.is_won),
    isLost: Boolean(stageRow.is_lost),
  };

  const validation = validateStageTransition({
    targetStage,
    expectedValueInr: Number(deal.expected_value_inr ?? 0),
    lossReason: input.lossReason,
    realizedValueInr: input.realizedValueInr,
  });

  if (!validation.valid || !validation.patch) {
    return { error: validation.error ?? "Invalid stage transition." };
  }

  const { error } = await supabase
    .from("deals")
    .update(validation.patch)
    .eq("id", deal.id)
    .eq("organization_id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  await recalculateContactPurchases(
    ctx.organization.id,
    deal.contact_id as string
  );

  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    contact_id: deal.contact_id,
    deal_id: deal.id,
    user_id: ctx.user.id,
    activity_type: "system",
    summary: targetStage.isLost
      ? `Deal moved to ${targetStage.name} (Reason: ${validation.patch.loss_reason})`
      : `Deal moved to ${targetStage.name}`,
  });

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "deal.stage_changed",
    entityType: "deal",
    entityId: deal.id as string,
    oldData: { stage_id: deal.stage_id },
    newData: {
      stage_id: targetStage.id,
      stage_name: targetStage.name,
      loss_reason: validation.patch.loss_reason,
    },
  });

  revalidatePath("/deals");
  revalidatePath("/dashboard");
  revalidatePath(`/contacts/${deal.contact_id}`);
  return { success: `Moved "${deal.title}" to ${targetStage.name}.` };
}

export async function deleteDealAction(dealId: string): Promise<DealActionState> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can delete deals." };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("deals")
    .select("contact_id")
    .eq("id", dealId)
    .eq("organization_id", ctx.organization.id)
    .single();

  const { error } = await supabase
    .from("deals")
    .delete()
    .eq("id", dealId)
    .eq("organization_id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  if (existing?.contact_id) {
    await recalculateContactPurchases(
      ctx.organization.id,
      existing.contact_id as string
    );
  }

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "deal.deleted",
    entityType: "deal",
    entityId: dealId,
  });

  revalidatePath("/deals");
  revalidatePath("/dashboard");
  return { success: "Deal deleted." };
}

export async function createProductAction(
  _prev: DealActionState,
  formData: FormData
): Promise<DealActionState> {
  const ctx = await requireOrgContext();
  if (
    ctx.membership.role !== "owner" &&
    ctx.membership.role !== "sales_manager"
  ) {
    return {
      error: "Only Owners and Sales Managers can add property inventory.",
    };
  }

  const parsed = createProductSchema.safeParse({
    projectName: formData.get("projectName"),
    unitType: formData.get("unitType"),
    location: formData.get("location")?.toString() || undefined,
    priceInr: formData.get("priceInr"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid property data." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("products").insert({
    organization_id: ctx.organization.id,
    project_name: parsed.data.projectName,
    unit_type: parsed.data.unitType,
    location: parsed.data.location || null,
    price_inr: parsed.data.priceInr,
    status: "available",
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/deals");
  return { success: `Added ${parsed.data.projectName} (${parsed.data.unitType}).` };
}

export async function updateProductStatusAction(
  productId: string,
  status: "available" | "reserved" | "sold" | "archived"
): Promise<DealActionState> {
  const ctx = await requireOrgContext();
  if (
    ctx.membership.role !== "owner" &&
    ctx.membership.role !== "sales_manager"
  ) {
    return { error: "Only Owners and Sales Managers can update inventory." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ status })
    .eq("id", productId)
    .eq("organization_id", ctx.organization.id);

  if (error) return { error: error.message };

  revalidatePath("/deals");
  return { success: `Property status updated to ${status}.` };
}

export async function seedSampleProductsAction(): Promise<DealActionState> {
  const ctx = await requireOrgContext();
  if (
    ctx.membership.role !== "owner" &&
    ctx.membership.role !== "sales_manager"
  ) {
    return { error: "Only Owners and Sales Managers can seed sample units." };
  }

  const supabase = await createClient();
  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ctx.organization.id);

  if ((count ?? 0) > 0) {
    return { error: "Property catalog already has entries." };
  }

  const { error } = await supabase.from("products").insert([
    {
      organization_id: ctx.organization.id,
      project_name: "Skyline Residency",
      unit_type: "2 BHK Apartment",
      location: "Baner, Pune",
      price_inr: 6_000_000,
      status: "available",
    },
    {
      organization_id: ctx.organization.id,
      project_name: "Emerald Greens",
      unit_type: "3 BHK Luxury Flat",
      location: "Kharadi, Pune",
      price_inr: 9_500_000,
      status: "available",
    },
    {
      organization_id: ctx.organization.id,
      project_name: "Horizon Villas",
      unit_type: "4 BHK Villa",
      location: "Hinjewadi, Pune",
      price_inr: 16_500_000,
      status: "available",
    },
  ]);

  if (error) return { error: error.message };

  revalidatePath("/deals");
  return { success: "Seeded 3 sample Real Estate units." };
}

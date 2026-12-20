"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { canAssignLeads, canManageTeam } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { normalizeIndianPhone } from "@/lib/format";
import { pickNextAssignee } from "@/lib/leads/assignment";
import { deriveInitialLeadScore } from "@/lib/leads/constants";
import {
  parseAndValidateLeadCsv,
  type BadLeadRow,
} from "@/lib/leads/csv";
import { createClient } from "@/lib/supabase/server";
import type { LeadPriority, LeadSideOutcome, LeadStage } from "@/types/crm";

export interface LeadActionState {
  error?: string;
  success?: string;
  duplicateLeadId?: string;
}

export interface CsvImportState {
  error?: string;
  summary?: {
    importedCount: number;
    duplicateCount: number;
    badCount: number;
    badRows: BadLeadRow[];
  };
}

const createLeadSchema = z.object({
  name: z.string().trim().min(2, "Lead name is required.").max(150),
  phone: z.string().trim().max(20).optional(),
  email: z.string().trim().email("Invalid email.").optional().or(z.literal("")),
  source: z.string().trim().min(1).max(50).default("manual"),
  priority: z.enum(["high", "medium", "low"]).default("medium"),
  budgetInr: z.coerce.number().nonnegative().optional().or(z.literal("")),
  preferredLocation: z.string().trim().max(150).optional(),
  requirement: z.string().trim().max(255).optional(),
  assignedTo: z.string().uuid().optional().or(z.literal("")),
});

export async function createLeadAction(
  _prev: LeadActionState,
  formData: FormData
): Promise<LeadActionState> {
  const ctx = await requireOrgContext();
  if (ctx.membership.role === "support") {
    return { error: "Support users cannot create sales leads." };
  }

  const parsed = createLeadSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone")?.toString(),
    email: formData.get("email")?.toString(),
    source: formData.get("source")?.toString() || "manual",
    priority: formData.get("priority")?.toString() || "medium",
    budgetInr: formData.get("budgetInr")?.toString() || undefined,
    preferredLocation: formData.get("preferredLocation")?.toString(),
    requirement: formData.get("requirement")?.toString(),
    assignedTo: formData.get("assignedTo")?.toString(),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid lead data." };
  }

  const rawPhone = parsed.data.phone?.trim() || "";
  const normalizedPhone = rawPhone ? normalizeIndianPhone(rawPhone) : "";
  const normalizedEmail = parsed.data.email?.trim().toLowerCase() || "";

  if (!normalizedPhone && !normalizedEmail) {
    return {
      error: "Provide at least a phone number or email address for deduplication.",
    };
  }

  if (rawPhone && normalizedPhone.length < 10) {
    return { error: "Please enter a valid 10-digit phone number." };
  }

  const supabase = await createClient();

  // Duplicate check inside organization
  if (normalizedPhone) {
    const { data: dupPhone } = await supabase
      .from("leads")
      .select("id, name")
      .eq("organization_id", ctx.organization.id)
      .eq("normalized_phone", normalizedPhone)
      .limit(1)
      .maybeSingle();

    if (dupPhone) {
      return {
        error: `Duplicate found: "${dupPhone.name}" already has phone ${normalizedPhone}.`,
        duplicateLeadId: dupPhone.id as string,
      };
    }
  }

  if (normalizedEmail) {
    const { data: dupEmail } = await supabase
      .from("leads")
      .select("id, name")
      .eq("organization_id", ctx.organization.id)
      .ilike("email", normalizedEmail)
      .limit(1)
      .maybeSingle();

    if (dupEmail) {
      return {
        error: `Duplicate found: "${dupEmail.name}" already has email ${normalizedEmail}.`,
        duplicateLeadId: dupEmail.id as string,
      };
    }
  }

  let assigneeId: string | null = ctx.user.id;
  if (canAssignLeads(ctx.membership.role)) {
    assigneeId =
      parsed.data.assignedTo && parsed.data.assignedTo.length > 0
        ? parsed.data.assignedTo
        : await pickNextAssignee(ctx.organization.id);
  }

  const budgetVal =
    typeof parsed.data.budgetInr === "number" && parsed.data.budgetInr > 0
      ? parsed.data.budgetInr
      : null;

  const scoreInfo = deriveInitialLeadScore({
    budgetInr: budgetVal,
    priority: parsed.data.priority,
    preferredLocation: parsed.data.preferredLocation,
  });

  const { data: created, error } = await supabase
    .from("leads")
    .insert({
      organization_id: ctx.organization.id,
      name: parsed.data.name,
      phone: rawPhone || null,
      normalized_phone: normalizedPhone || null,
      email: normalizedEmail || null,
      source: parsed.data.source,
      stage: "new",
      priority: parsed.data.priority,
      assigned_to: assigneeId,
      budget_inr: budgetVal,
      preferred_location: parsed.data.preferredLocation || null,
      requirement: parsed.data.requirement || null,
      score: scoreInfo.score,
      score_breakdown: scoreInfo.breakdown,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { error: error?.message ?? "Could not create lead." };
  }

  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    lead_id: created.id,
    user_id: ctx.user.id,
    activity_type: "system",
    summary: `Lead created via ${parsed.data.source}`,
  });

  if (assigneeId && assigneeId !== ctx.user.id) {
    await supabase.from("notifications").insert({
      organization_id: ctx.organization.id,
      user_id: assigneeId,
      type: "lead.assigned",
      title: `New lead assigned: ${parsed.data.name}`,
      body: parsed.data.requirement || "Open lead to schedule follow-up.",
      link: `/leads/${created.id}`,
    });
  }

  revalidatePath("/leads");
  revalidatePath("/dashboard");
  return { success: `Lead "${parsed.data.name}" created.` };
}

const updateLeadSchema = z.object({
  leadId: z.string().uuid("Invalid lead ID."),
  stage: z
    .enum([
      "new",
      "contacted",
      "qualified",
      "proposal_negotiation",
      "won",
      "lost",
    ])
    .optional(),
  sideOutcome: z
    .enum(["not_interested", "unreachable", "nurture_later"])
    .nullable()
    .optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  preferredLocation: z.string().trim().max(150).nullable().optional(),
  requirement: z.string().trim().max(255).nullable().optional(),
  budgetInr: z.coerce.number().nonnegative().nullable().optional(),
});

export async function updateLeadAction(input: {
  leadId: string;
  stage?: LeadStage;
  sideOutcome?: LeadSideOutcome | null;
  priority?: LeadPriority;
  assignedTo?: string | null;
  preferredLocation?: string | null;
  requirement?: string | null;
  budgetInr?: number | null;
}): Promise<LeadActionState> {
  const ctx = await requireOrgContext();
  if (ctx.membership.role === "support") {
    return { error: "Support users cannot modify sales leads." };
  }

  const parsed = updateLeadSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid lead update." };
  }
  const clean = parsed.data;
  const supabase = await createClient();

  const patch: Record<string, unknown> = {};
  if (clean.stage !== undefined) patch.stage = clean.stage;
  if (clean.sideOutcome !== undefined) patch.side_outcome = clean.sideOutcome;
  if (clean.priority !== undefined) patch.priority = clean.priority;
  if (clean.preferredLocation !== undefined)
    patch.preferred_location = clean.preferredLocation;
  if (clean.requirement !== undefined) patch.requirement = clean.requirement;
  if (clean.budgetInr !== undefined) patch.budget_inr = clean.budgetInr;

  if (clean.assignedTo !== undefined && canAssignLeads(ctx.membership.role)) {
    patch.assigned_to = clean.assignedTo;
  }

  if (Object.keys(patch).length === 0) {
    return { error: "No valid fields to update." };
  }

  // Recompute deterministic lead score when scoring attributes change
  if (
    clean.budgetInr !== undefined ||
    clean.priority !== undefined ||
    clean.preferredLocation !== undefined
  ) {
    const { data: current } = await supabase
      .from("leads")
      .select("budget_inr, priority, preferred_location, last_contacted_at")
      .eq("id", clean.leadId)
      .eq("organization_id", ctx.organization.id)
      .single();

    if (current) {
      const nextScore = deriveInitialLeadScore({
        budgetInr:
          clean.budgetInr !== undefined
            ? clean.budgetInr
            : (current.budget_inr as number | null),
        priority: (clean.priority ?? current.priority) as LeadPriority,
        preferredLocation:
          clean.preferredLocation !== undefined
            ? clean.preferredLocation
            : (current.preferred_location as string | null),
        responded: Boolean(current.last_contacted_at),
      });
      patch.score = nextScore.score;
      patch.score_breakdown = nextScore.breakdown;
    }
  }

  const { error } = await supabase
    .from("leads")
    .update(patch)
    .eq("id", clean.leadId)
    .eq("organization_id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    lead_id: clean.leadId,
    user_id: ctx.user.id,
    activity_type: "system",
    summary: `Lead updated (${Object.keys(patch).join(", ")})`,
  });

  if (clean.stage !== undefined || clean.assignedTo !== undefined) {
    await logAuditEvent({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      action: "lead.updated",
      entityType: "lead",
      entityId: clean.leadId,
      newData: patch,
    });
  }

  revalidatePath(`/leads/${clean.leadId}`);
  revalidatePath("/leads");
  revalidatePath("/dashboard");
  return { success: "Lead updated." };
}

export async function bulkAssignLeadsAction(
  leadIds: string[],
  assigneeId: string
): Promise<LeadActionState> {
  const ctx = await requireOrgContext();
  if (!canAssignLeads(ctx.membership.role)) {
    return { error: "Only Owners and Sales Managers can bulk-assign leads." };
  }
  if (leadIds.length === 0) {
    return { error: "Select at least one lead." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("leads")
    .update({ assigned_to: assigneeId })
    .in("id", leadIds)
    .eq("organization_id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/leads");
  return { success: `Assigned ${leadIds.length} lead(s).` };
}

export async function importLeadsCsvAction(
  _prev: CsvImportState,
  formData: FormData
): Promise<CsvImportState> {
  const ctx = await requireOrgContext();
  if (ctx.membership.role === "support") {
    return { error: "Support users cannot import leads." };
  }

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { error: "Please choose a CSV file to upload." };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { error: "CSV file must be under 5 MB." };
  }

  const csvText = await file.text();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("leads")
    .select("id, normalized_phone, email")
    .eq("organization_id", ctx.organization.id);

  const parsed = parseAndValidateLeadCsv(csvText, existing ?? []);

  if (parsed.validRows.length > 0) {
    const defaultAssignee = canAssignLeads(ctx.membership.role)
      ? await pickNextAssignee(ctx.organization.id)
      : ctx.user.id;

    const inserts = parsed.validRows.map((row) => {
      const scoreInfo = deriveInitialLeadScore({
        budgetInr: row.budgetInr,
        priority: row.priority,
        preferredLocation: row.preferredLocation,
      });

      return {
        organization_id: ctx.organization.id,
        name: row.name,
        phone: row.phone,
        normalized_phone: row.normalizedPhone,
        email: row.email,
        source: row.source,
        stage: "new" as const,
        priority: row.priority,
        assigned_to: defaultAssignee,
        budget_inr: row.budgetInr,
        preferred_location: row.preferredLocation,
        requirement: row.requirement,
        score: scoreInfo.score,
        score_breakdown: scoreInfo.breakdown,
      };
    });

    const { error } = await supabase.from("leads").insert(inserts);
    if (error) {
      return { error: error.message };
    }
  }

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "leads.csv_imported",
    entityType: "lead",
    newData: {
      imported: parsed.validRows.length,
      duplicates: parsed.duplicateRows.length,
      bad_rows: parsed.badRows.length,
    },
  });

  revalidatePath("/leads");
  revalidatePath("/dashboard");

  return {
    summary: {
      importedCount: parsed.validRows.length,
      duplicateCount: parsed.duplicateRows.length,
      badCount: parsed.badRows.length,
      badRows: parsed.badRows,
    },
  };
}

export async function logLeadActivityAction(input: {
  leadId: string;
  activityType: "call" | "whatsapp" | "email" | "meeting" | "note";
  summary: string;
}): Promise<LeadActionState> {
  const ctx = await requireOrgContext();
  const trimmed = input.summary.trim();
  if (trimmed.length < 2) {
    return { error: "Please enter interaction details." };
  }

  const supabase = await createClient();

  if (input.activityType === "note") {
    const { error: noteErr } = await supabase.from("notes").insert({
      organization_id: ctx.organization.id,
      lead_id: input.leadId,
      author_id: ctx.user.id,
      content: trimmed,
    });
    if (noteErr) return { error: noteErr.message };
  }

  const { error } = await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    lead_id: input.leadId,
    user_id: ctx.user.id,
    activity_type: input.activityType,
    direction: "outbound",
    summary: trimmed,
  });

  if (error) {
    return { error: error.message };
  }

  if (input.activityType !== "note") {
    await supabase
      .from("leads")
      .update({
        last_contacted_at: new Date().toISOString(),
      })
      .eq("id", input.leadId)
      .eq("organization_id", ctx.organization.id);
  }

  revalidatePath(`/leads/${input.leadId}`);
  return { success: "Activity logged." };
}

export async function deleteLeadAction(leadId: string): Promise<LeadActionState> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can delete leads." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("leads")
    .delete()
    .eq("id", leadId)
    .eq("organization_id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "lead.deleted",
    entityType: "lead",
    entityId: leadId,
  });

  revalidatePath("/leads");
  redirect("/leads");
}

export async function convertLeadToCustomerAction(input: {
  leadId: string;
  createInitialDeal: boolean;
  dealTitle?: string;
  expectedValueInr?: number;
}): Promise<{ error?: string; contactId?: string }> {
  const ctx = await requireOrgContext();
  if (ctx.membership.role === "support") {
    return { error: "Support users cannot convert leads." };
  }

  const supabase = await createClient();
  const { data: lead, error: leadErr } = await supabase
    .from("leads")
    .select("*")
    .eq("id", input.leadId)
    .eq("organization_id", ctx.organization.id)
    .single();

  if (leadErr || !lead) {
    return { error: "Lead not found." };
  }

  if (lead.converted_contact_id) {
    return { contactId: lead.converted_contact_id as string };
  }

  const customerCode = `CUS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

  const { data: contact, error: contactErr } = await supabase
    .from("contacts")
    .insert({
      organization_id: ctx.organization.id,
      customer_code: customerCode,
      name: lead.name,
      phone: lead.phone,
      normalized_phone: lead.normalized_phone,
      email: lead.email,
      location: lead.preferred_location,
      assigned_to: lead.assigned_to ?? ctx.user.id,
      status: "active",
    })
    .select("id")
    .single();

  if (contactErr || !contact) {
    return { error: contactErr?.message ?? "Failed to create customer profile." };
  }

  // Link lead -> contact and preserve history
  const { error: linkErr } = await supabase
    .from("leads")
    .update({
      converted_contact_id: contact.id,
      stage: "qualified",
    })
    .eq("id", lead.id)
    .eq("organization_id", ctx.organization.id);

  if (linkErr) {
    return { error: linkErr.message };
  }

  // Copy existing lead activities & notes reference onto the new contact
  await Promise.all([
    supabase
      .from("activities")
      .update({ contact_id: contact.id })
      .eq("lead_id", lead.id)
      .eq("organization_id", ctx.organization.id),
    supabase
      .from("notes")
      .update({ contact_id: contact.id })
      .eq("lead_id", lead.id)
      .eq("organization_id", ctx.organization.id),
  ]);

  if (input.createInitialDeal) {
    const { data: pipeline } = await supabase
      .from("pipelines")
      .select("id")
      .eq("organization_id", ctx.organization.id)
      .eq("is_default", true)
      .limit(1)
      .maybeSingle();

    if (pipeline) {
      const { data: stage } = await supabase
        .from("pipeline_stages")
        .select("id, default_probability")
        .eq("pipeline_id", pipeline.id)
        .order("sort_order", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (stage) {
        await supabase.from("deals").insert({
          organization_id: ctx.organization.id,
          contact_id: contact.id,
          lead_id: lead.id,
          pipeline_id: pipeline.id,
          stage_id: stage.id,
          title:
            input.dealTitle?.trim() ||
            `${lead.requirement || "Property"} — ${lead.name}`,
          expected_value_inr:
            input.expectedValueInr ?? (Number(lead.budget_inr) || 0),
          probability: stage.default_probability,
          assigned_to: lead.assigned_to ?? ctx.user.id,
        });
      }
    }
  }

  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    lead_id: lead.id,
    contact_id: contact.id,
    user_id: ctx.user.id,
    activity_type: "system",
    summary: `Lead converted to 360° Customer (${customerCode})`,
  });

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "lead.converted",
    entityType: "contact",
    entityId: contact.id as string,
    newData: { lead_id: lead.id, customer_code: customerCode },
  });

  revalidatePath(`/leads/${lead.id}`);
  revalidatePath("/leads");
  revalidatePath("/contacts");

  return { contactId: contact.id as string };
}

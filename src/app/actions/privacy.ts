"use server";

import { revalidatePath } from "next/cache";
import { logAuditEvent } from "@/lib/audit";
import { canManageTeam } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { seedDemoWorkspace } from "@/lib/demo/seed";
import { createClient } from "@/lib/supabase/server";

export async function exportOrgDataAction(): Promise<{
  error?: string;
  jsonPayload?: string;
}> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can export organization data." };
  }

  const supabase = await createClient();
  const [
    { data: leads },
    { data: contacts },
    { data: deals },
    { data: tasks },
  ] = await Promise.all([
    supabase
      .from("leads")
      .select("*")
      .eq("organization_id", ctx.organization.id),
    supabase
      .from("contacts")
      .select("*")
      .eq("organization_id", ctx.organization.id),
    supabase
      .from("deals")
      .select("*")
      .eq("organization_id", ctx.organization.id),
    supabase
      .from("tasks")
      .select("*")
      .eq("organization_id", ctx.organization.id),
  ]);

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "dpdp.data_exported",
    entityType: "organization",
    entityId: ctx.organization.id,
    newData: {
      leads_count: leads?.length ?? 0,
      contacts_count: contacts?.length ?? 0,
    },
  });

  return {
    jsonPayload: JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        organization: ctx.organization,
        leads: leads ?? [],
        contacts: contacts ?? [],
        deals: deals ?? [],
        tasks: tasks ?? [],
      },
      null,
      2
    ),
  };
}

export async function dpdpEraseLeadPiiAction(leadId: string): Promise<{
  error?: string;
  success?: string;
}> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can execute DPDP erasure requests." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("leads")
    .update({
      name: "Erased User (DPDP)",
      phone: null,
      normalized_phone: null,
      email: null,
      preferred_location: null,
      ai_explanation: null,
    })
    .eq("id", leadId)
    .eq("organization_id", ctx.organization.id);

  if (error) return { error: error.message };

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "dpdp.lead_erased",
    entityType: "lead",
    entityId: leadId,
  });

  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);
  return { success: "Lead PII anonymized per DPDP request." };
}

export async function seedDemoWorkspaceAction(): Promise<{
  error?: string;
  success?: string;
}> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can load demo sample data." };
  }

  const supabase = await createClient();
  const res = await seedDemoWorkspace(
    supabase,
    ctx.organization.id,
    ctx.user.id
  );

  if (!res.seeded) {
    return { error: res.message };
  }

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "workspace.demo_seeded",
    entityType: "organization",
    entityId: ctx.organization.id,
  });

  revalidatePath("/", "layout");
  return { success: res.message };
}

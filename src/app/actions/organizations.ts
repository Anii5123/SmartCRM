"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { canManageTeam } from "@/lib/auth/rbac";
import {
  ACTIVE_ORG_COOKIE,
  getUserMemberships,
  requireOrgContext,
  requireUser,
} from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const createOrgSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required.").max(120),
  industry: z.string().trim().min(2).max(60).default("real_estate"),
});

const updateOrgSchema = z.object({
  name: z.string().trim().min(2, "Organization name is required.").max(120),
  industry: z.string().trim().min(2).max(60),
});

export interface OrgActionState {
  error?: string;
  success?: string;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "org"}-${suffix}`;
}

export async function createOrganizationAction(
  _prev: OrgActionState,
  formData: FormData
): Promise<OrgActionState> {
  await requireUser();

  const parsed = createOrgSchema.safeParse({
    name: formData.get("name"),
    industry: formData.get("industry") || "real_estate",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid organization data." };
  }

  const supabase = await createClient();
  const slug = slugify(parsed.data.name);

  const { data: orgId, error } = await supabase.rpc(
    "create_organization_with_owner",
    {
      org_name: parsed.data.name,
      org_slug: slug,
      org_industry: parsed.data.industry,
    }
  );

  if (error || !orgId) {
    return {
      error:
        error?.message ??
        "Could not create organization. Make sure Phase 1 SQL migration 0002 has been applied.",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, String(orgId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  redirect("/dashboard");
}

export async function switchOrganizationAction(organizationId: string) {
  const user = await requireUser();
  const memberships = await getUserMemberships(user.id);
  const allowed = memberships.find(
    (m) => m.organization_id === organizationId && m.status === "active"
  );

  if (!allowed) {
    throw new Error("Forbidden: not an active member of this organization.");
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, allowed.organization_id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function updateOrganizationAction(
  _prev: OrgActionState,
  formData: FormData
): Promise<OrgActionState> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can update organization settings." };
  }

  const parsed = updateOrgSchema.safeParse({
    name: formData.get("name"),
    industry: formData.get("industry"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("organizations")
    .update({
      name: parsed.data.name,
      industry: parsed.data.industry,
    })
    .eq("id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "organization.updated",
    entityType: "organization",
    entityId: ctx.organization.id,
    oldData: {
      name: ctx.organization.name,
      industry: ctx.organization.industry,
    },
    newData: {
      name: parsed.data.name,
      industry: parsed.data.industry,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { success: "Organization settings updated." };
}

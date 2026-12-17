"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAuditEvent } from "@/lib/audit";
import { canManageTeam, formatRoleLabel } from "@/lib/auth/rbac";
import {
  ACTIVE_ORG_COOKIE,
  requireOrgContext,
  requireUser,
} from "@/lib/auth/session";
import { sendTeamInviteEmail } from "@/lib/email/mailer";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/crm";

const inviteSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  role: z.enum(["owner", "sales_manager", "sales_executive", "support"]),
  teamName: z.string().trim().max(80).optional(),
});

export interface TeamActionState {
  error?: string;
  success?: string;
  inviteUrl?: string;
}

export async function inviteMemberAction(
  _prev: TeamActionState,
  formData: FormData
): Promise<TeamActionState> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can invite team members." };
  }

  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
    teamName: formData.get("teamName")?.toString() || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid invite input." };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const token = crypto.randomBytes(24).toString("hex");
  const supabase = await createClient();

  const { data: invite, error } = await supabase
    .from("organization_invitations")
    .insert({
      organization_id: ctx.organization.id,
      email: normalizedEmail,
      role: parsed.data.role,
      team_name: parsed.data.teamName || null,
      token,
      invited_by: ctx.user.id,
    })
    .select("id")
    .single();

  if (error || !invite) {
    return { error: error?.message ?? "Failed to create invitation." };
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteUrl = `${appUrl}/invite/${token}`;

  const emailResult = await sendTeamInviteEmail({
    toEmail: normalizedEmail,
    organizationName: ctx.organization.name,
    roleLabel: formatRoleLabel(parsed.data.role),
    inviterName: ctx.user.fullName,
    inviteUrl,
  });

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.invited",
    entityType: "organization_invitation",
    entityId: invite.id as string,
    newData: {
      email: normalizedEmail,
      role: parsed.data.role,
      team_name: parsed.data.teamName || null,
      email_sent: emailResult.sent,
    },
  });

  revalidatePath("/team");

  if (!emailResult.sent) {
    return {
      success: `Invitation created (email not sent: ${emailResult.reason ?? "SMTP unavailable"}). Share the invite link below:`,
      inviteUrl,
    };
  }

  return {
    success: `Invitation email sent to ${normalizedEmail}.`,
    inviteUrl,
  };
}

export async function acceptInviteAction(token: string) {
  const user = await requireUser();
  const admin = createAdminClient();

  const { data: invite, error } = await admin
    .from("organization_invitations")
    .select("*")
    .eq("token", token)
    .is("accepted_at", null)
    .single();

  if (error || !invite) {
    return { error: "Invitation not found or already used." };
  }

  if (new Date(invite.expires_at as string) < new Date()) {
    return { error: "This invitation has expired." };
  }

  const userEmail = (user.email ?? "").toLowerCase();
  if (userEmail !== (invite.email as string).toLowerCase()) {
    return {
      error: `This invitation was sent to ${invite.email}, but you are signed in as ${userEmail}.`,
    };
  }

  const { error: upsertErr } = await admin.from("memberships").upsert(
    {
      organization_id: invite.organization_id,
      user_id: user.id,
      role: invite.role,
      team_name: invite.team_name,
      status: "active",
      invited_by: invite.invited_by,
    },
    { onConflict: "organization_id,user_id" }
  );

  if (upsertErr) {
    return { error: upsertErr.message };
  }

  await admin
    .from("organization_invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("id", invite.id);

  await logAuditEvent({
    organizationId: invite.organization_id as string,
    actorId: user.id,
    action: "member.joined",
    entityType: "membership",
    newData: {
      email: userEmail,
      role: invite.role,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, invite.organization_id as string, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  redirect("/dashboard");
}

export async function updateMemberRoleAction(
  membershipId: string,
  newRole: UserRole
): Promise<TeamActionState> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can change roles." };
  }

  const supabase = await createClient();
  const { data: target, error: fetchErr } = await supabase
    .from("memberships")
    .select("id, user_id, role, organization_id")
    .eq("id", membershipId)
    .eq("organization_id", ctx.organization.id)
    .single();

  if (fetchErr || !target) {
    return { error: "Member not found in your organization." };
  }

  if (target.role === "owner" && newRole !== "owner") {
    const { count } = await supabase
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", ctx.organization.id)
      .eq("role", "owner")
      .eq("status", "active");

    if ((count ?? 0) <= 1) {
      return {
        error: "Cannot demote the last active Owner in an organization.",
      };
    }
  }

  const { error } = await supabase
    .from("memberships")
    .update({ role: newRole })
    .eq("id", membershipId)
    .eq("organization_id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.role_updated",
    entityType: "membership",
    entityId: membershipId,
    oldData: { role: target.role },
    newData: { role: newRole },
  });

  revalidatePath("/team");
  return { success: "Member role updated." };
}

export async function toggleMemberStatusAction(
  membershipId: string,
  nextStatus: "active" | "disabled"
): Promise<TeamActionState> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can update member status." };
  }

  if (membershipId === ctx.membership.id && nextStatus === "disabled") {
    return { error: "You cannot disable your own Owner membership." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("memberships")
    .update({ status: nextStatus })
    .eq("id", membershipId)
    .eq("organization_id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.status_updated",
    entityType: "membership",
    entityId: membershipId,
    newData: { status: nextStatus },
  });

  revalidatePath("/team");
  return { success: `Member status set to ${nextStatus}.` };
}

export async function revokeInviteAction(
  inviteId: string
): Promise<TeamActionState> {
  const ctx = await requireOrgContext();
  if (!canManageTeam(ctx.membership.role)) {
    return { error: "Only Owners can revoke invitations." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("organization_invitations")
    .delete()
    .eq("id", inviteId)
    .eq("organization_id", ctx.organization.id);

  if (error) {
    return { error: error.message };
  }

  await logAuditEvent({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.invite_revoked",
    entityType: "organization_invitation",
    entityId: inviteId,
  });

  revalidatePath("/team");
  return { success: "Invitation revoked." };
}

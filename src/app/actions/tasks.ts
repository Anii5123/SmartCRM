"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canAssignLeads } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { runAutomationSweep } from "@/lib/automation/engine";
import { sendAlertEmail } from "@/lib/email/mailer";
import { createClient } from "@/lib/supabase/server";
import { TASK_TYPE_LABELS } from "@/lib/tasks/schedule";
import type { TaskType } from "@/types/crm";

export interface TaskActionState {
  error?: string;
  success?: string;
}

const createTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required.").max(200),
  taskType: z
    .enum([
      "call_customer",
      "send_quotation",
      "schedule_meeting",
      "site_visit",
      "product_demo",
      "send_email",
      "follow_up",
      "contract_signing",
    ])
    .default("follow_up"),
  dueAt: z.string().min(1, "Due date and time are required."),
  description: z.string().trim().max(1000).optional(),
  leadId: z.string().uuid().optional().or(z.literal("")),
  contactId: z.string().uuid().optional().or(z.literal("")),
  dealId: z.string().uuid().optional().or(z.literal("")),
  assigneeId: z.string().uuid().optional().or(z.literal("")),
});

export async function createTaskAction(
  _prev: TaskActionState,
  formData: FormData
): Promise<TaskActionState> {
  const ctx = await requireOrgContext();
  const parsed = createTaskSchema.safeParse({
    title: formData.get("title"),
    taskType: formData.get("taskType")?.toString() || "follow_up",
    dueAt: formData.get("dueAt"),
    description: formData.get("description")?.toString() || undefined,
    leadId: formData.get("leadId")?.toString() || "",
    contactId: formData.get("contactId")?.toString() || "",
    dealId: formData.get("dealId")?.toString() || "",
    assigneeId: formData.get("assigneeId")?.toString() || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid task data." };
  }

  // Interpret datetime-local input as IST (+05:30) if no timezone offset supplied
  const rawDue = parsed.data.dueAt.trim();
  const hasOffset = /([zZ]|[+-]\d{2}:\d{2})$/.test(rawDue);
  const dueDate = new Date(hasOffset ? rawDue : `${rawDue}:00+05:30`);
  if (Number.isNaN(dueDate.getTime())) {
    return { error: "Invalid due date/time." };
  }

  const targetAssignee =
    canAssignLeads(ctx.membership.role) && parsed.data.assigneeId
      ? parsed.data.assigneeId
      : ctx.user.id;

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("tasks")
    .insert({
      organization_id: ctx.organization.id,
      lead_id: parsed.data.leadId || null,
      contact_id: parsed.data.contactId || null,
      deal_id: parsed.data.dealId || null,
      assignee_id: targetAssignee,
      created_by: ctx.user.id,
      task_type: parsed.data.taskType,
      title: parsed.data.title,
      description: parsed.data.description || null,
      due_at: dueDate.toISOString(),
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !created) {
    return { error: error?.message ?? "Failed to create task." };
  }

  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    lead_id: parsed.data.leadId || null,
    contact_id: parsed.data.contactId || null,
    deal_id: parsed.data.dealId || null,
    user_id: ctx.user.id,
    activity_type: "system",
    summary: `Scheduled ${TASK_TYPE_LABELS[parsed.data.taskType as TaskType]}: ${parsed.data.title}`,
  });

  if (targetAssignee !== ctx.user.id) {
    await supabase.from("notifications").insert({
      organization_id: ctx.organization.id,
      user_id: targetAssignee,
      type: "task.assigned",
      title: `New Task: ${parsed.data.title}`,
      body: TASK_TYPE_LABELS[parsed.data.taskType as TaskType],
      link: `/tasks?taskId=${created.id}`,
    });
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  if (parsed.data.leadId) revalidatePath(`/leads/${parsed.data.leadId}`);
  return { success: `Scheduled "${parsed.data.title}".` };
}

export async function completeTaskAction(
  taskId: string
): Promise<TaskActionState> {
  const ctx = await requireOrgContext();
  const supabase = await createClient();

  const { data: task, error: fetchErr } = await supabase
    .from("tasks")
    .select("id, title, task_type, lead_id, contact_id, deal_id")
    .eq("id", taskId)
    .eq("organization_id", ctx.organization.id)
    .single();

  if (fetchErr || !task) {
    return { error: "Task not found." };
  }

  const { error } = await supabase
    .from("tasks")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
    })
    .eq("id", taskId)
    .eq("organization_id", ctx.organization.id);

  if (error) return { error: error.message };

  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    lead_id: task.lead_id,
    contact_id: task.contact_id,
    deal_id: task.deal_id,
    user_id: ctx.user.id,
    activity_type: "system",
    summary: `Completed ${TASK_TYPE_LABELS[task.task_type as TaskType] ?? "Task"}: ${task.title}`,
  });

  if (task.lead_id) {
    await supabase
      .from("leads")
      .update({ last_contacted_at: new Date().toISOString() })
      .eq("id", task.lead_id)
      .eq("organization_id", ctx.organization.id);
    revalidatePath(`/leads/${task.lead_id}`);
  }

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { success: `Completed "${task.title}".` };
}

export async function cancelTaskAction(taskId: string): Promise<TaskActionState> {
  const ctx = await requireOrgContext();
  const supabase = await createClient();

  const { error } = await supabase
    .from("tasks")
    .update({ status: "cancelled" })
    .eq("id", taskId)
    .eq("organization_id", ctx.organization.id);

  if (error) return { error: error.message };

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { success: "Task cancelled." };
}

export async function markAllNotificationsReadAction(): Promise<TaskActionState> {
  const ctx = await requireOrgContext();
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("organization_id", ctx.organization.id)
    .eq("user_id", ctx.user.id)
    .eq("is_read", false);

  if (error) return { error: error.message };

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { success: "All notifications marked read." };
}

export async function runOrgAutomationSweepAction(): Promise<TaskActionState> {
  const ctx = await requireOrgContext();
  if (
    ctx.membership.role !== "owner" &&
    ctx.membership.role !== "sales_manager"
  ) {
    return { error: "Only Owners and Sales Managers can trigger automation sweeps." };
  }

  const summary = await runAutomationSweep({
    organizationId: ctx.organization.id,
    sendEmails: true,
  });

  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return {
    success: `Automation sweep done: ${summary.reminders24hSent} 24h reminders, ${summary.escalations48hSent} 48h manager alerts, ${summary.dueTaskAlertsSent} due task alerts.`,
  };
}

export async function sendCrmEmailAction(input: {
  toEmail: string;
  subject: string;
  body: string;
  leadId?: string;
  contactId?: string;
}): Promise<TaskActionState> {
  const ctx = await requireOrgContext();
  if (!input.toEmail || !input.subject.trim() || !input.body.trim()) {
    return { error: "Recipient email, subject, and message are required." };
  }

  const res = await sendAlertEmail({
    toEmail: input.toEmail,
    subject: input.subject.trim(),
    heading: input.subject.trim(),
    bodyText: `${input.body.trim()}\n\n— ${ctx.user.fullName}, ${ctx.organization.name}`,
  });

  if (!res.sent) {
    return { error: `Email could not be sent: ${res.reason}` };
  }

  const supabase = await createClient();
  await supabase.from("activities").insert({
    organization_id: ctx.organization.id,
    lead_id: input.leadId ?? null,
    contact_id: input.contactId ?? null,
    user_id: ctx.user.id,
    activity_type: "email",
    direction: "outbound",
    summary: `Email sent (${input.subject.trim()}): ${input.body.trim().slice(0, 180)}`,
  });

  if (input.leadId) {
    await supabase
      .from("leads")
      .update({ last_contacted_at: new Date().toISOString() })
      .eq("id", input.leadId)
      .eq("organization_id", ctx.organization.id);
    revalidatePath(`/leads/${input.leadId}`);
  }
  if (input.contactId) {
    revalidatePath(`/contacts/${input.contactId}`);
  }

  return { success: `Email sent to ${input.toEmail}.` };
}

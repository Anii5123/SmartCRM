import { sendAlertEmail } from "@/lib/email/mailer";
import { formatIST } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getIstDayBounds,
  isEligibleFor24hReminder,
  isEligibleFor48hEscalation,
  isEligibleForDueTaskReminder,
  TASK_TYPE_LABELS,
} from "@/lib/tasks/schedule";
import type { TaskStatus, TaskType } from "@/types/crm";

export interface AutomationSweepSummary {
  reminders24hSent: number;
  escalations48hSent: number;
  dueTaskAlertsSent: number;
}

/**
 * Idempotent automation sweep implementing Fixed Rules 2, 3, and 4:
 * - Rule 2: Lead uncontacted >= 24h -> remind assigned executive once
 * - Rule 3: Lead still uncontacted >= 48h -> escalate to Sales Manager / Owner once
 * - Rule 4: Pending task due today (IST) or overdue -> notify assignee once
 */
export async function runAutomationSweep(options?: {
  organizationId?: string;
  sendEmails?: boolean;
  now?: Date;
}): Promise<AutomationSweepSummary> {
  const admin = createAdminClient();
  const now = options?.now ?? new Date();
  const sendEmails = options?.sendEmails ?? true;
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  let reminders24hSent = 0;
  let escalations48hSent = 0;
  let dueTaskAlertsSent = 0;

  // 1. Check uncontacted leads for 24h & 48h rules
  let leadsQuery = admin
    .from("leads")
    .select(
      "id, organization_id, name, stage, assigned_to, last_contacted_at, created_at, escalated_24h_at, escalated_48h_at"
    )
    .is("last_contacted_at", null)
    .not("stage", "in", '("won","lost")');

  if (options?.organizationId) {
    leadsQuery = leadsQuery.eq("organization_id", options.organizationId);
  }

  const { data: uncontactedLeads } = await leadsQuery.limit(500);

  // 2. Fetch due pending tasks up front so we can batch-load all recipient emails
  const { endUtc } = getIstDayBounds(now);
  let tasksQuery = admin
    .from("tasks")
    .select(
      "id, organization_id, assignee_id, task_type, title, due_at, status, reminded_at, lead_id, contact_id"
    )
    .eq("status", "pending")
    .is("reminded_at", null)
    .lte("due_at", endUtc.toISOString());

  if (options?.organizationId) {
    tasksQuery = tasksQuery.eq("organization_id", options.organizationId);
  }

  const { data: dueTasks } = await tasksQuery.limit(500);

  // Batch-load manager memberships for affected orgs and emails for all involved users
  const orgIds = Array.from(
    new Set((uncontactedLeads ?? []).map((r) => r.organization_id as string))
  );
  const orgManagersMap = new Map<string, string[]>();
  if (orgIds.length > 0) {
    const { data: mgrRows } = await admin
      .from("memberships")
      .select("organization_id, user_id")
      .in("organization_id", orgIds)
      .eq("status", "active")
      .in("role", ["owner", "sales_manager"]);

    for (const m of mgrRows ?? []) {
      const oId = m.organization_id as string;
      const list = orgManagersMap.get(oId) ?? [];
      list.push(m.user_id as string);
      orgManagersMap.set(oId, list);
    }
  }

  const userEmailCache = new Map<string, string>();
  if (sendEmails) {
    const userIds = new Set<string>();
    for (const r of uncontactedLeads ?? []) {
      if (r.assigned_to) userIds.add(r.assigned_to as string);
    }
    for (const mgrIds of orgManagersMap.values()) {
      for (const id of mgrIds) userIds.add(id);
    }
    for (const t of dueTasks ?? []) {
      if (t.assignee_id) userIds.add(t.assignee_id as string);
    }

    if (userIds.size > 0) {
      const { data: users } = await admin
        .from("users")
        .select("id, email")
        .in("id", Array.from(userIds));
      for (const u of users ?? []) {
        if (u.email) {
          userEmailCache.set(u.id as string, u.email as string);
        }
      }
    }
  }

  const getUserEmail = async (userId: string): Promise<string | null> =>
    userEmailCache.get(userId) ?? null;

  for (const row of uncontactedLeads ?? []) {
    const lead = {
      id: row.id as string,
      organizationId: row.organization_id as string,
      name: row.name as string,
      stage: row.stage as string,
      assignedTo: (row.assigned_to as string | null) ?? null,
      lastContactedAt: (row.last_contacted_at as string | null) ?? null,
      createdAt: row.created_at as string,
      escalated24hAt: (row.escalated_24h_at as string | null) ?? null,
      escalated48hAt: (row.escalated_48h_at as string | null) ?? null,
    };

    // Rule 2: 24h reminder to assigned executive
    if (lead.assignedTo && isEligibleFor24hReminder(lead, now)) {
      const { data: claimed } = await admin
        .from("leads")
        .update({ escalated_24h_at: now.toISOString() })
        .eq("id", lead.id)
        .is("escalated_24h_at", null)
        .select("id");

      if (claimed && claimed.length > 0) {
        reminders24hSent++;
        await admin.from("notifications").insert({
          organization_id: lead.organizationId,
          user_id: lead.assignedTo,
          type: "lead.uncontacted_24h",
          title: `24h Follow-Up Reminder: ${lead.name}`,
          body: "This lead has been waiting over 24 hours without logged contact.",
          link: `/leads/${lead.id}`,
        });

        if (sendEmails) {
          const email = await getUserEmail(lead.assignedTo);
          if (email) {
            await sendAlertEmail({
              toEmail: email,
              subject: `Reminder: ${lead.name} uncontacted for 24+ hours`,
              heading: "24-Hour Lead Contact Reminder",
              bodyText: `Lead "${lead.name}" has not been contacted for over 24 hours. Please call or message them and log your activity.`,
              ctaLabel: "Open Lead",
              ctaUrl: `${appUrl}/leads/${lead.id}`,
            });
          }
        }
      }
    }

    // Rule 3: 48h escalation to Sales Managers & Owners
    if (isEligibleFor48hEscalation(lead, now)) {
      const { data: claimed } = await admin
        .from("leads")
        .update({ escalated_48h_at: now.toISOString() })
        .eq("id", lead.id)
        .is("escalated_48h_at", null)
        .select("id");

      if (claimed && claimed.length > 0) {
        const mgrIds = orgManagersMap.get(lead.organizationId) ?? [];

        for (const mgrId of mgrIds) {
          escalations48hSent++;
          await admin.from("notifications").insert({
            organization_id: lead.organizationId,
            user_id: mgrId,
            type: "lead.escalated_48h",
            title: `48h Manager Escalation: ${lead.name}`,
            body: "Lead remains uncontacted after 48 hours. Immediate reassignment or follow-up recommended.",
            link: `/leads/${lead.id}`,
          });

          if (sendEmails) {
            const email = await getUserEmail(mgrId);
            if (email) {
              await sendAlertEmail({
                toEmail: email,
                subject: `Escalation: ${lead.name} uncontacted for 48+ hours`,
                heading: "48-Hour Unattended Lead Alert",
                bodyText: `Lead "${lead.name}" has been unattended for more than 48 hours. Review ownership and follow-up status.`,
                ctaLabel: "Review Lead",
                ctaUrl: `${appUrl}/leads/${lead.id}`,
              });
            }
          }
        }
      }
    }
  }

  // 3. Rule 4: Pending tasks due today (IST) or overdue
  for (const row of dueTasks ?? []) {
    const task = {
      id: row.id as string,
      organizationId: row.organization_id as string,
      assigneeId: row.assignee_id as string,
      taskType: row.task_type as TaskType,
      title: row.title as string,
      dueAt: row.due_at as string,
      status: row.status as TaskStatus,
      remindedAt: (row.reminded_at as string | null) ?? null,
    };

    if (!isEligibleForDueTaskReminder(task, now)) continue;

    const { data: claimed } = await admin
      .from("tasks")
      .update({ reminded_at: now.toISOString() })
      .eq("id", task.id)
      .is("reminded_at", null)
      .select("id");

    if (claimed && claimed.length > 0) {
      dueTaskAlertsSent++;
      const typeLabel = TASK_TYPE_LABELS[task.taskType] ?? "Follow-up";
      const dueStr = formatIST(task.dueAt, { includeTime: true });

      await admin.from("notifications").insert({
        organization_id: task.organizationId,
        user_id: task.assigneeId,
        type: "task.due_reminder",
        title: `${typeLabel}: ${task.title}`,
        body: `Due ${dueStr} IST`,
        link: `/tasks?taskId=${task.id}`,
      });

      if (sendEmails) {
        const email = await getUserEmail(task.assigneeId);
        if (email) {
          await sendAlertEmail({
            toEmail: email,
            subject: `Task Due: ${task.title} (${typeLabel})`,
            heading: `${typeLabel} Reminder`,
            bodyText: `Task: ${task.title}\nDue: ${dueStr} IST`,
            ctaLabel: "Open Tasks",
            ctaUrl: `${appUrl}/tasks`,
          });
        }
      }
    }
  }

  return {
    reminders24hSent,
    escalations48hSent,
    dueTaskAlertsSent,
  };
}

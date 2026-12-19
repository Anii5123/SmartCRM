import { AppShell } from "@/components/layout/app-shell";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import {
  TasksWorkspaceClient,
  type LinkableEntityOption,
  type NotificationItem,
  type TaskRowItem,
} from "@/components/tasks/tasks-workspace-client";
import { canAssignLeads } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { TaskStatus, TaskType } from "@/types/crm";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const sp = await searchParams;
  const auth = await requireOrgContext();
  const supabase = await createClient();

  const [
    { data: rawTasks },
    { data: rawNotifications },
    { data: rawMembers },
    { data: rawLeads },
    { data: rawContacts },
    { data: rawDeals },
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, task_type, description, due_at, status, assignee_id, lead_id, contact_id, deal_id, leads(name), contacts(name), deals(title)"
      )
      .eq("organization_id", auth.organization.id)
      .order("due_at", { ascending: true }),
    supabase
      .from("notifications")
      .select("id, type, title, body, link, is_read, created_at")
      .eq("organization_id", auth.organization.id)
      .eq("user_id", auth.user.id)
      .order("created_at", { ascending: false })
      .limit(15),
    supabase
      .from("memberships")
      .select("user_id, role, users(full_name)")
      .eq("organization_id", auth.organization.id)
      .eq("status", "active"),
    supabase
      .from("leads")
      .select("id, name")
      .eq("organization_id", auth.organization.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("contacts")
      .select("id, name")
      .eq("organization_id", auth.organization.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("deals")
      .select("id, title")
      .eq("organization_id", auth.organization.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const userNameMap = new Map<string, string>();
  const assignees: AssigneeOption[] = [];
  for (const m of rawMembers ?? []) {
    const u = Array.isArray(m.users) ? m.users[0] : m.users;
    const fullName =
      (u as { full_name?: string } | null)?.full_name ?? "Team Member";
    userNameMap.set(m.user_id as string, fullName);
    assignees.push({
      userId: m.user_id as string,
      fullName,
      role: m.role as string,
    });
  }

  const tasks: TaskRowItem[] = (rawTasks ?? []).map((t) => {
    const leadObj = Array.isArray(t.leads) ? t.leads[0] : t.leads;
    const contactObj = Array.isArray(t.contacts) ? t.contacts[0] : t.contacts;
    const dealObj = Array.isArray(t.deals) ? t.deals[0] : t.deals;
    return {
      id: t.id as string,
      title: t.title as string,
      taskType: t.task_type as TaskType,
      description: (t.description as string | null) ?? null,
      dueAt: t.due_at as string,
      status: t.status as TaskStatus,
      assigneeName: userNameMap.get(t.assignee_id as string) ?? "Team Member",
      leadId: (t.lead_id as string | null) ?? null,
      leadName: (leadObj as { name?: string } | null)?.name ?? null,
      contactId: (t.contact_id as string | null) ?? null,
      contactName: (contactObj as { name?: string } | null)?.name ?? null,
      dealId: (t.deal_id as string | null) ?? null,
      dealTitle: (dealObj as { title?: string } | null)?.title ?? null,
    };
  });

  const notifications: NotificationItem[] = (rawNotifications ?? []).map((n) => ({
    id: n.id as string,
    type: n.type as string,
    title: n.title as string,
    body: (n.body as string | null) ?? null,
    link: (n.link as string | null) ?? null,
    isRead: Boolean(n.is_read),
    createdAt: n.created_at as string,
  }));

  const leads: LinkableEntityOption[] = (rawLeads ?? []).map((l) => ({
    id: l.id as string,
    label: l.name as string,
  }));
  const contacts: LinkableEntityOption[] = (rawContacts ?? []).map((c) => ({
    id: c.id as string,
    label: c.name as string,
  }));
  const deals: LinkableEntityOption[] = (rawDeals ?? []).map((d) => ({
    id: d.id as string,
    label: d.title as string,
  }));

  const canRunAutomation =
    auth.membership.role === "owner" ||
    auth.membership.role === "sales_manager";

  return (
    <AppShell auth={auth}>
      <TasksWorkspaceClient
        tasks={tasks}
        notifications={notifications}
        assignees={assignees}
        leads={leads}
        contacts={contacts}
        deals={deals}
        canAssign={canAssignLeads(auth.membership.role)}
        canRunAutomation={canRunAutomation}
        openNewModalInitially={sp.new === "1"}
      />
    </AppShell>
  );
}

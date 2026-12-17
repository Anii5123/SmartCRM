import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import {
  ContactProfileClient,
  type Contact360Data,
} from "@/components/contacts/contact-profile-client";
import { requireOrgContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function ContactProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await requireOrgContext();
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("contacts")
    .select("*, users:assigned_to(full_name)")
    .eq("id", id)
    .eq("organization_id", auth.organization.id)
    .single();

  if (!row) {
    notFound();
  }

  const hideRevenue = auth.permissions.customerHistory === "all_without_revenue";

  const [{ data: enquiries }, { data: deals }, { data: activities }, { data: attachments }] =
    await Promise.all([
      supabase
        .from("leads")
        .select("id, requirement, source, budget_inr, created_at")
        .eq("converted_contact_id", id)
        .eq("organization_id", auth.organization.id)
        .order("created_at", { ascending: false }),
      hideRevenue
        ? Promise.resolve({ data: [] })
        : supabase
            .from("deals")
            .select(
              "id, title, expected_value_inr, realized_value_inr, pipeline_stages(name)"
            )
            .eq("contact_id", id)
            .eq("organization_id", auth.organization.id)
            .order("created_at", { ascending: false }),
      supabase
        .from("activities")
        .select("id, activity_type, summary, created_at, users(full_name)")
        .eq("contact_id", id)
        .eq("organization_id", auth.organization.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("attachments")
        .select("id, file_name, mime_type, size_bytes, created_at")
        .eq("contact_id", id)
        .eq("organization_id", auth.organization.id)
        .order("created_at", { ascending: false }),
    ]);

  const ownerObj = Array.isArray(row.users) ? row.users[0] : row.users;

  const contact: Contact360Data = {
    id: row.id as string,
    customerCode: (row.customer_code as string) || "CUS",
    name: row.name as string,
    phone: (row.phone as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    location: (row.location as string | null) ?? null,
    status: row.status as string,
    totalPurchasesInr: Number(row.total_purchases_inr ?? 0),
    assigneeName:
      (ownerObj as { full_name?: string } | null)?.full_name ?? null,
    enquiries: (enquiries ?? []).map((e) => ({
      id: e.id as string,
      requirement: (e.requirement as string | null) ?? null,
      source: e.source as string,
      budgetInr: e.budget_inr ? Number(e.budget_inr) : null,
      createdAt: e.created_at as string,
    })),
    deals: (deals ?? []).map((d) => {
      const stageObj = Array.isArray(d.pipeline_stages)
        ? d.pipeline_stages[0]
        : d.pipeline_stages;
      return {
        id: d.id as string,
        title: d.title as string,
        expectedValueInr: Number(d.expected_value_inr ?? 0),
        realizedValueInr: Number(d.realized_value_inr ?? 0),
        stageName: (stageObj as { name?: string } | null)?.name ?? "Open",
      };
    }),
    activities: (activities ?? []).map((a) => {
      const u = Array.isArray(a.users) ? a.users[0] : a.users;
      return {
        id: a.id as string,
        activityType: a.activity_type as string,
        summary: a.summary as string,
        authorName: (u as { full_name?: string } | null)?.full_name ?? "System",
        createdAt: a.created_at as string,
      };
    }),
    attachments: (attachments ?? []).map((att) => ({
      id: att.id as string,
      fileName: att.file_name as string,
      mimeType: att.mime_type as string,
      sizeBytes: Number(att.size_bytes),
      createdAt: att.created_at as string,
    })),
  };

  return (
    <AppShell auth={auth}>
      <ContactProfileClient contact={contact} hideRevenue={hideRevenue} />
    </AppShell>
  );
}

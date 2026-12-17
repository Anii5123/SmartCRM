import { AppShell } from "@/components/layout/app-shell";
import {
  DealsPipelineClient,
  type ContactOption,
  type DealCardItem,
  type ProductItem,
} from "@/components/deals/deals-pipeline-client";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import { canManageTeam } from "@/lib/auth/rbac";
import { requireOrgContext } from "@/lib/auth/session";
import type { StageInfo } from "@/lib/deals/metrics";
import { createClient } from "@/lib/supabase/server";

export default async function DealsPage() {
  const auth = await requireOrgContext();

  if (auth.membership.role === "support") {
    return (
      <AppShell auth={auth}>
        <div className="rounded-card border border-border bg-card p-8 text-center shadow-sm">
          <h1 className="text-lg font-bold text-foreground">
            Deals &amp; Revenue Restricted
          </h1>
          <p className="mt-2 text-xs text-muted-foreground">
            Your Support role does not include access to the Sales Pipeline or
            revenue figures.
          </p>
        </div>
      </AppShell>
    );
  }

  const supabase = await createClient();

  const [
    { data: rawStages },
    { data: rawDeals },
    { data: rawProducts },
    { data: rawContacts },
    { data: rawMembers },
  ] = await Promise.all([
    supabase
      .from("pipeline_stages")
      .select(
        "id, name, slug, sort_order, default_probability, is_won, is_lost"
      )
      .eq("organization_id", auth.organization.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("deals")
      .select(
        "id, title, contact_id, product_id, stage_id, expected_value_inr, realized_value_inr, probability, assigned_to, expected_close_date, loss_reason, contacts(name), products(project_name, unit_type)"
      )
      .eq("organization_id", auth.organization.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("id, project_name, unit_type, location, price_inr, status")
      .eq("organization_id", auth.organization.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("contacts")
      .select("id, name, customer_code")
      .eq("organization_id", auth.organization.id)
      .order("name", { ascending: true }),
    supabase
      .from("memberships")
      .select("user_id, role, users(full_name)")
      .eq("organization_id", auth.organization.id)
      .eq("status", "active"),
  ]);

  const userNameMap = new Map<string, string>();
  const assignees: AssigneeOption[] = [];
  for (const m of rawMembers ?? []) {
    const u = Array.isArray(m.users) ? m.users[0] : m.users;
    const fullName =
      (u as { full_name?: string } | null)?.full_name ?? "Team Member";
    userNameMap.set(m.user_id as string, fullName);
    if (m.role !== "support") {
      assignees.push({
        userId: m.user_id as string,
        fullName,
        role: m.role as string,
      });
    }
  }

  const stages: StageInfo[] = (rawStages ?? []).map((s) => ({
    id: s.id as string,
    name: s.name as string,
    slug: s.slug as string,
    sortOrder: Number(s.sort_order),
    defaultProbability: Number(s.default_probability),
    isWon: Boolean(s.is_won),
    isLost: Boolean(s.is_lost),
  }));

  const initialDeals: DealCardItem[] = (rawDeals ?? []).map((d) => {
    const contactObj = Array.isArray(d.contacts) ? d.contacts[0] : d.contacts;
    const prodObj = Array.isArray(d.products) ? d.products[0] : d.products;
    const prod = prodObj as { project_name?: string; unit_type?: string } | null;

    return {
      id: d.id as string,
      title: d.title as string,
      contactId: d.contact_id as string,
      contactName:
        (contactObj as { name?: string } | null)?.name ?? "Customer",
      productId: (d.product_id as string | null) ?? null,
      productLabel: prod ? `${prod.project_name} · ${prod.unit_type}` : null,
      stageId: d.stage_id as string,
      expectedValueInr: Number(d.expected_value_inr ?? 0),
      realizedValueInr: Number(d.realized_value_inr ?? 0),
      probability: Number(d.probability ?? 0),
      assignedTo: (d.assigned_to as string | null) ?? null,
      assigneeName: d.assigned_to
        ? userNameMap.get(d.assigned_to as string) ?? "Assigned"
        : null,
      expectedCloseDate: (d.expected_close_date as string | null) ?? null,
      lossReason: (d.loss_reason as string | null) ?? null,
    };
  });

  const products: ProductItem[] = (rawProducts ?? []).map((p) => ({
    id: p.id as string,
    projectName: p.project_name as string,
    unitType: p.unit_type as string,
    location: (p.location as string | null) ?? null,
    priceInr: Number(p.price_inr ?? 0),
    status: p.status as ProductItem["status"],
  }));

  const contacts: ContactOption[] = (rawContacts ?? []).map((c) => ({
    id: c.id as string,
    name: c.name as string,
    customerCode: (c.customer_code as string | null) ?? null,
  }));

  const canManageCatalog =
    auth.membership.role === "owner" ||
    auth.membership.role === "sales_manager";

  return (
    <AppShell auth={auth}>
      <DealsPipelineClient
        initialDeals={initialDeals}
        stages={stages}
        products={products}
        contacts={contacts}
        assignees={assignees}
        canManageCatalog={canManageCatalog}
        isOwner={canManageTeam(auth.membership.role)}
      />
    </AppShell>
  );
}

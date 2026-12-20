import Link from "next/link";
import { MessageCircle, Phone, UserCheck } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { requireOrgContext } from "@/lib/auth/session";
import { formatINR } from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/leads/constants";
import { createClient } from "@/lib/supabase/server";

export default async function ContactsPage() {
  const auth = await requireOrgContext();
  const supabase = await createClient();

  const { data: contacts } = await supabase
    .from("contacts")
    .select(
      "id, customer_code, name, phone, email, location, status, total_purchases_inr, created_at"
    )
    .eq("organization_id", auth.organization.id)
    .order("created_at", { ascending: false })
    .limit(1000);

  const list = contacts ?? [];

  return (
    <AppShell auth={auth}>
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            360° Customers
          </h1>
          <p className="text-xs text-muted-foreground">
            Complete customer profiles with enquiries, deals, activity timeline,
            and private documents.
          </p>
        </div>
        <Link
          href="/leads"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
        >
          <UserCheck className="h-3.5 w-3.5 text-primary" />
          Convert from Leads
        </Link>
      </div>

      {list.length === 0 ? (
        <div className="rounded-card border border-dashed border-border bg-card p-10 text-center shadow-sm">
          <h2 className="text-base font-bold text-foreground">
            No converted customers yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">
            When a qualified lead is ready to proceed, open the lead and click{" "}
            <strong>Convert to Customer</strong> to create their 360° profile.
          </p>
          <Link
            href="/leads"
            className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            Go to Leads
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {list.map((c) => {
              const waUrl = buildWhatsAppUrl(c.phone as string | null);
              return (
                <div
                  key={c.id as string}
                  className="rounded-card border border-border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[11px] font-semibold text-primary">
                        {(c.customer_code as string) || "CUS"}
                      </span>
                      <div className="text-sm font-bold text-foreground">
                        {c.name as string}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {(c.location as string) || "Location N/A"}
                      </div>
                    </div>
                    <span className="rounded bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                      {formatINR(Number(c.total_purchases_inr ?? 0))}
                    </span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    {c.phone && (
                      <a
                        href={`tel:${c.phone as string}`}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-border bg-background py-1.5 text-xs font-semibold"
                      >
                        <Phone className="h-3.5 w-3.5 text-primary" />
                        Call
                      </a>
                    )}
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-success-soft py-1.5 text-xs font-semibold text-success"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    )}
                    <Link
                      href={`/contacts/${c.id as string}`}
                      className="inline-flex flex-1 items-center justify-center rounded-lg bg-primary py-1.5 text-xs font-semibold text-white"
                    >
                      360° View
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-card border border-border bg-card shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-background text-xs font-semibold text-muted-foreground">
                  <th className="px-5 py-3">Customer ID</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3">Total Purchases</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.map((c) => (
                  <tr key={c.id as string} className="hover:bg-background/60">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-primary">
                      {(c.customer_code as string) || "CUS"}
                    </td>
                    <td className="px-5 py-3 font-semibold text-foreground">
                      {c.name as string}
                    </td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">
                      {(c.phone as string) || "—"} ·{" "}
                      {(c.email as string) || "—"}
                    </td>
                    <td className="px-5 py-3 text-xs text-muted-foreground">
                      {(c.location as string) || "—"}
                    </td>
                    <td className="px-5 py-3 text-xs font-semibold text-foreground">
                      {formatINR(Number(c.total_purchases_inr ?? 0))}
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold capitalize text-success">
                        {c.status as string}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        href={`/contacts/${c.id as string}`}
                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary-soft"
                      >
                        360° View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AppShell>
  );
}

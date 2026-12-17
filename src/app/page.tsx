import {
  CheckCircle2,
  Clock,
  Flame,
  IndianRupee,
  PhoneCall,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { formatINR, formatIST } from "@/lib/format";
import { calculateLeadScore } from "@/lib/scoring";

export default function HomePage() {
  const sampleLeadScore = calculateLeadScore({
    budgetMatch: 25,
    purchaseInterest: 25,
    callResponse: 20,
    shortTimeline: 15,
    relevantLocation: 10,
  });

  const envReadiness = [
    {
      label: "Supabase Project URL",
      ready: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    },
    {
      label: "Supabase Publishable / Anon Key",
      ready: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ),
    },
    {
      label: "Supabase Service Role Key",
      ready: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    },
    {
      label: "SMTP Email Transport",
      ready: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
    },
    {
      label: "Gemini AI Key",
      ready: Boolean(process.env.GEMINI_API_KEY),
    },
    {
      label: "PostgreSQL Direct URI (DATABASE_URL)",
      ready: Boolean(process.env.DATABASE_URL),
    },
  ];

  return (
    <AppShell>
      {/* Greeting Banner */}
      <div className="mb-6 flex flex-col justify-between gap-4 rounded-card border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
            Phase 0 · Foundation Preview
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            Good morning. Design system &amp; multi-tenant schema ready.
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Previewing Tagveda&apos;s Real Estate CRM layout with Indigo{" "}
            <code className="rounded bg-secondary px-1 py-0.5 text-xs">
              #4F46E5
            </code>{" "}
            tokens, Indian Rupee formatting, and IST timestamps (
            {formatIST(new Date(), { includeTime: true })}).
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-xs font-semibold text-success">
          <ShieldCheck className="h-4 w-4" />
          16-Table RLS Blueprint Ready
        </div>
      </div>

      {/* KPI Row */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="New Leads (Demo Target)"
          value="42"
          subtitle="95% assigned within 5 mins"
          icon={<Users className="h-4 w-4 text-primary" />}
        />
        <KpiCard
          title="Expected Pipeline Value"
          value={formatINR(18500000)}
          subtitle="Strictly separate from realized"
          icon={<TrendingUp className="h-4 w-4 text-warning" />}
        />
        <KpiCard
          title="Conversion Rate"
          value="24.5%"
          subtitle="Sample real estate benchmark"
          icon={<CheckCircle2 className="h-4 w-4 text-success" />}
        />
        <KpiCard
          title="Realized Revenue"
          value={formatINR(6000000)}
          subtitle="Closed Won deals only"
          icon={<IndianRupee className="h-4 w-4 text-success" />}
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Phase 0 Readiness Checklist */}
        <section className="rounded-card border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Environment &amp; Infrastructure Readiness
              </h2>
              <p className="text-xs text-muted-foreground">
                Live status of configured credentials for Phase 1 → Phase 6
              </p>
            </div>
            <span className="rounded-md bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground">
              Next.js + Supabase
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {envReadiness.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-lg border border-border bg-background px-3.5 py-2.5"
              >
                <span className="text-xs font-medium text-foreground">
                  {item.label}
                </span>
                {item.ready ? (
                  <span className="inline-flex items-center gap-1 rounded bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                    Configured
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning">
                    Pending URI
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Hot Lead Deterministic Preview */}
        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">
              Hot Lead Score Preview
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger">
              <Flame className="h-3.5 w-3.5" />
              {sampleLeadScore.tier} · {sampleLeadScore.score}/100
            </span>
          </div>

          <div className="rounded-lg border border-border bg-background p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                Rahul Sharma (Sample)
              </span>
              <span className="text-xs font-semibold text-primary">
                {formatINR(6000000)}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              2 BHK Apartment · Pune · Website Enquiry
            </p>
            <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-warning" />
              <span>Follow-up due today</span>
            </div>
            <div className="mt-3 flex gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-primary-soft px-2 py-1 text-[11px] font-semibold text-primary">
                <PhoneCall className="h-3 w-3" />
                Call
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-success-soft px-2 py-1 text-[11px] font-semibold text-success">
                WhatsApp
              </span>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-card border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </span>
        <div className="rounded-lg bg-secondary p-2">{icon}</div>
      </div>
      <div className="mt-3 text-2xl font-bold text-foreground">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{subtitle}</div>
    </div>
  );
}

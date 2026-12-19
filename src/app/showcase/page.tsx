import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Kanban,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

const WORKFLOW_STEPS = [
  "1. Customer submits enquiry with DPDP consent",
  "2. SmartCRM deduplicates, scores & assigns in rotation",
  "3. Executive calls, logs notes & AI summarizes requirements",
  "4. Site visit scheduled with automatic overdue & 48h escalation alerts",
  "5. Deal drags through Kanban pipeline (Qualified → Won/Lost)",
  "6. Owner monitors live conversion & realized revenue separately from forecast",
];

export default function ShowcasePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
              S
            </div>
            <div>
              <span className="text-sm font-bold text-foreground">SmartCRM</span>
              <span className="ml-2 text-xs text-muted-foreground">
                Flagship Product · Tagveda
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-semibold hover:bg-secondary"
            >
              Live Demo Login
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Start Demo Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
        {/* Hero */}
        <section className="rounded-card border border-border bg-card p-8 shadow-sm sm:p-12">
          <span className="inline-flex items-center rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            AI · SaaS · Multi-Tenant · Built by Tagveda
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            SmartCRM by Tagveda. Never lose a lead again.
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Replace scattered Excel sheets, forgotten phone calls, and
            untracked WhatsApp chats with an intelligent, multi-tenant CRM built
            for Indian Real Estate agencies and service businesses.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Try Interactive Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="mailto:aniip5122003@gmail.com?subject=Customise%20SmartCRM%20for%20our%20business"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary"
            >
              Customise it for your business
            </a>
          </div>
        </section>

        {/* Problem vs Solution */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-card border border-border bg-card p-6 shadow-sm">
            <h2 className="text-base font-bold text-foreground">
              The Problem Businesses Face
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li>• Enquiries from websites &amp; WhatsApp go uncontacted.</li>
              <li>• Salespeople forget scheduled site visits &amp; follow-ups.</li>
              <li>• Leads get assigned inconsistently with zero accountability.</li>
              <li>
                • Owners cannot distinguish expected pipeline from realized
                revenue.
              </li>
            </ul>
          </div>

          <div className="rounded-card border border-border bg-card p-6 shadow-sm">
            <h2 className="text-base font-bold text-foreground">
              How SmartCRM Solves It
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li>
                • Automatic round-robin assignment, phone/email deduplication,
                and &lt;30s mobile entry.
              </li>
              <li>
                • 24-hour executive reminders and 48-hour manager escalations.
              </li>
              <li>
                • Deterministic lead scoring + bounded Gemini AI score
                explanations, drafts, and call summaries.
              </li>
              <li>
                • Strict PostgreSQL Row-Level Security isolating every client
                organization.
              </li>
            </ul>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Capability
            icon={<Users className="h-5 w-5 text-primary" />}
            title="Intelligent Lead Management"
            body="Website DPDP forms, CSV bulk import with error diagnostics, duplicate detection, and 360° customer profiles."
          />
          <Capability
            icon={<Kanban className="h-5 w-5 text-primary" />}
            title="Drag-and-Drop Sales Pipeline"
            body="Real Estate property catalog, multi-deal tracking per customer, Undo transitions, and mandatory loss reasons."
          />
          <Capability
            icon={<Sparkles className="h-5 w-5 text-primary" />}
            title="Bounded AI Assistance"
            body="PII-redacted Gemini explanations, human-reviewed WhatsApp/email drafts, and call-note summarization."
          />
          <Capability
            icon={<BarChart3 className="h-5 w-5 text-success" />}
            title="Real-Time Business Analytics"
            body="9 core KPIs, 7 interactive charts, salesperson leaderboards, conversion funnels, and CSV export."
          />
          <Capability
            icon={<ShieldCheck className="h-5 w-5 text-success" />}
            title="Enterprise Multi-Tenancy"
            body="PostgreSQL RLS, 4-role RBAC (Owner, Manager, Executive, Support), and immutable security audit logs."
          />
          <Capability
            icon={<Lock className="h-5 w-5 text-warning" />}
            title="DPDP & Privacy Ready"
            body="Enquiry consent timestamps, private Storage with expiring signed URLs, and JSON export/erasure controls."
          />
        </section>

        {/* Real Estate End-to-End Flow */}
        <section className="rounded-card border border-border bg-card p-6 shadow-sm">
          <h2 className="text-base font-bold text-foreground">
            Real Estate Workflow Walkthrough
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step}
                className="flex items-start gap-2 rounded-lg border border-border bg-background p-3.5 text-xs font-medium text-foreground"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>{step}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Tech Stack Footer */}
        <footer className="flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row">
          <div>
            Architecture: Next.js · TypeScript · Tailwind · shadcn/ui ·
            Recharts · Supabase PostgreSQL (RLS) · Gemini API · Vercel
          </div>
          <div className="flex gap-4">
            <Link href="/privacy" className="text-primary hover:underline">
              Privacy Policy
            </Link>
            <Link href="/login" className="text-primary hover:underline">
              Sign In
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}

function Capability({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-card border border-border bg-card p-5 shadow-sm">
      <div className="mb-3 inline-flex rounded-lg bg-secondary p-2">
        {icon}
      </div>
      <h3 className="text-sm font-bold text-foreground">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{body}</p>
    </div>
  );
}

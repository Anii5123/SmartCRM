import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
              S
            </div>
            <div>
              <span className="text-sm font-bold text-foreground">SmartCRM</span>
              <span className="ml-2 text-xs text-muted-foreground">
                by Tagveda
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="rounded-card border border-border bg-card p-8 shadow-sm sm:p-12">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            Real Estate CRM · Multi-Tenant SaaS
          </span>
          <h1 className="mt-4 max-w-2xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Turn every enquiry into a followed-up opportunity.
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
            SmartCRM keeps your leads, 360° customer profiles, sales pipeline,
            follow-ups, and team performance in one isolated workspace—with
            built-in Row Level Security and bounded AI guidance.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Create Organization Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary"
            >
              Sign In to Existing Team
            </Link>
            <Link
              href="/showcase"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-semibold text-primary hover:bg-primary-soft"
            >
              Product Showcase
            </Link>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <FeatureCard
            icon={<ShieldCheck className="h-5 w-5 text-primary" />}
            title="Multi-Tenant RLS Isolation"
            description="Every record is scoped by organization_id and protected by PostgreSQL Row Level Security."
          />
          <FeatureCard
            icon={<Users className="h-5 w-5 text-success" />}
            title="4-Role Access Control"
            description="Dedicated permissions for Owner/Admin, Sales Manager, Sales Executive, and Support."
          />
          <FeatureCard
            icon={<Lock className="h-5 w-5 text-warning" />}
            title="Audit Trail & Invitations"
            description="Team email invitations, workspace switching, and immutable security audit logging."
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-success" />
            <span>
              SmartCRM V1 · Multi-Tenant Auth, Leads, Pipeline, Tasks, AI &amp;
              Analytics.
            </span>
          </div>
          <div className="flex gap-4">
            <Link href="/showcase" className="font-semibold text-primary hover:underline">
              Showcase
            </Link>
            <Link href="/privacy" className="font-semibold text-primary hover:underline">
              Privacy Policy
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-card border border-border bg-card p-5 shadow-sm">
      <div className="mb-3 inline-flex rounded-lg bg-secondary p-2">
        {icon}
      </div>
      <h2 className="text-sm font-bold text-foreground">{title}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

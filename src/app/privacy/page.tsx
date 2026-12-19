import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background px-4 py-12 text-foreground">
      <div className="mx-auto max-w-3xl rounded-card border border-border bg-card p-6 shadow-sm sm:p-10">
        <div className="mb-4 flex items-center gap-2 text-primary">
          <ShieldCheck className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">
            DPDP Privacy Notice · SmartCRM by Tagveda
          </span>
        </div>

        <h1 className="text-2xl font-bold text-foreground">
          Privacy &amp; Data Protection Policy
        </h1>
        <p className="mt-2 text-xs text-muted-foreground">
          Designed for compliance with India&apos;s Digital Personal Data
          Protection (DPDP) Act and Rules.
        </p>

        <div className="mt-6 space-y-4 text-xs leading-relaxed text-muted-foreground">
          <section>
            <h2 className="text-sm font-bold text-foreground">
              1. Purpose of Collection
            </h2>
            <p className="mt-1">
              Contact details submitted through enquiry forms (name, phone,
              email, property requirement, budget, and preferred location) are
              processed strictly to respond to your enquiry, schedule site
              visits, and manage customer communications within the respective
              business workspace.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-foreground">
              2. Tenant Isolation &amp; AI Privacy Guardrails
            </h2>
            <p className="mt-1">
              Each client organization&apos;s records are isolated using
              PostgreSQL Row Level Security (RLS). Phone numbers and email
              addresses are stripped before any optional AI summarization or
              message drafting call.
            </p>
          </section>

          <section>
            <h2 className="text-sm font-bold text-foreground">
              3. Data Export &amp; Erasure Rights
            </h2>
            <p className="mt-1">
              You may request export or erasure of your personal contact details
              at any time by contacting the organization you enquired with.
              Organization Owners can execute JSON exports and PII erasure
              directly from Settings.
            </p>
          </section>
        </div>

        <div className="mt-8 border-t border-border pt-4">
          <Link
            href="/"
            className="text-xs font-semibold text-primary hover:underline"
          >
            ← Back to SmartCRM
          </Link>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-card border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <FileQuestion className="h-5 w-5" />
        </div>
        <h1 className="text-lg font-bold text-foreground">
          Page or record not found
        </h1>
        <p className="mt-2 text-xs text-muted-foreground">
          The page, lead, or customer record you requested does not exist or is
          outside your active workspace.
        </p>
        <div className="mt-5 flex items-center justify-center gap-2.5">
          <Link
            href="/dashboard"
            className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/leads"
            className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary"
          >
            View Leads
          </Link>
        </div>
      </div>
    </div>
  );
}

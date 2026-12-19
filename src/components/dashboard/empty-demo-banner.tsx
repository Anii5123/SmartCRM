"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Database, Plus } from "lucide-react";
import { seedDemoWorkspaceAction } from "@/app/actions/privacy";

export function EmptyDashboardDemoBanner({ isOwner }: { isOwner: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSeed = () => {
    setErr(null);
    setMsg(null);
    startTransition(async () => {
      const res = await seedDemoWorkspaceAction();
      if (res.error) setErr(res.error);
      if (res.success) {
        setMsg(res.success);
        router.refresh();
      }
    });
  };

  return (
    <div className="mb-6 rounded-card border border-dashed border-primary/40 bg-primary-soft/40 p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-bold text-foreground">
            Your workspace is fresh and ready
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Start by adding your first real enquiry, or load 100% fictional
            Pune Real Estate sample data to explore Leads, Kanban Deals, Tasks,
            AI Scoring, and Reports immediately.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/leads?new=1"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Add First Lead
          </Link>
          {isOwner && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleSeed}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-60"
            >
              <Database className="h-3.5 w-3.5 text-success" />
              {isPending ? "Loading Sample Data..." : "Load Real Estate Demo Data"}
            </button>
          )}
        </div>
      </div>

      {err && (
        <div className="mt-3 rounded bg-danger-soft px-3 py-2 text-xs text-danger">
          {err}
        </div>
      )}
      {msg && (
        <div className="mt-3 rounded bg-success-soft px-3 py-2 text-xs text-success">
          {msg}
        </div>
      )}
    </div>
  );
}

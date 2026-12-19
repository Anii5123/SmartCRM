"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { Database, Download, ExternalLink, ShieldCheck } from "lucide-react";
import {
  exportOrgDataAction,
  seedDemoWorkspaceAction,
} from "@/app/actions/privacy";

export function DpdpAndDemoPanel({ isOwner }: { isOwner: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!isOwner) return null;

  const handleExport = () => {
    setErr(null);
    setMsg(null);
    startTransition(async () => {
      const res = await exportOrgDataAction();
      if (res.error) {
        setErr(res.error);
        return;
      }
      if (res.jsonPayload) {
        const blob = new Blob([res.jsonPayload], {
          type: "application/json;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "smartcrm_dpdp_export.json";
        a.click();
        URL.revokeObjectURL(url);
        setMsg("Exported organization records (logged in audit trail).");
      }
    });
  };

  const handleSeedDemo = () => {
    setErr(null);
    setMsg(null);
    startTransition(async () => {
      const res = await seedDemoWorkspaceAction();
      if (res.error) setErr(res.error);
      if (res.success) setMsg(res.success);
    });
  };

  return (
    <section className="rounded-card border border-border bg-card p-5 shadow-sm lg:col-span-2">
      <div className="mb-3 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-primary" />
        <h2 className="text-base font-bold text-foreground">
          DPDP Data Governance &amp; Demo Workspace Tools
        </h2>
      </div>

      {err && (
        <div className="mb-3 rounded bg-danger-soft px-3 py-2 text-xs text-danger">
          {err}
        </div>
      )}
      {msg && (
        <div className="mb-3 rounded bg-success-soft px-3 py-2 text-xs text-success">
          {msg}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={isPending}
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5 text-primary" />
          Export Workspace Data (DPDP JSON)
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={handleSeedDemo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-secondary disabled:opacity-60"
        >
          <Database className="h-3.5 w-3.5 text-success" />
          Load Realistic Real Estate Demo Data
        </button>

        <Link
          href="/privacy"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary-soft"
        >
          View Privacy Notice
          <ExternalLink className="h-3 w-3" />
        </Link>

        <Link
          href="/showcase"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-primary hover:bg-primary-soft"
        >
          Tagveda Product Showcase
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
    </section>
  );
}

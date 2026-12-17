"use client";

import React, { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { acceptInviteAction } from "@/app/actions/team";

export function AcceptInviteCard({
  token,
  organizationName,
  roleLabel,
  email,
}: {
  token: string;
  organizationName: string;
  roleLabel: string;
  email: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleAccept = () => {
    setError(null);
    startTransition(async () => {
      const res = await acceptInviteAction(token);
      if (res?.error) {
        setError(res.error);
      }
    });
  };

  return (
    <div className="w-full max-w-md rounded-card border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-foreground">
            Join {organizationName}
          </h1>
          <p className="text-xs text-muted-foreground">
            Invited as <strong>{roleLabel}</strong> ({email})
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleAccept}
        disabled={isPending}
        className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
      >
        {isPending ? "Joining workspace..." : "Accept Invitation & Enter CRM"}
      </button>
    </div>
  );
}

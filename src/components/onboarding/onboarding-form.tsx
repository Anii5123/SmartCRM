"use client";

import React, { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, Building2 } from "lucide-react";
import {
  createOrganizationAction,
  type OrgActionState,
} from "@/app/actions/organizations";

const initialState: OrgActionState = {};

export function OnboardingForm({
  hasExistingOrg,
}: {
  hasExistingOrg: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    createOrganizationAction,
    initialState
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-lg rounded-card border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">
              Set up your Organization
            </h1>
            <p className="text-xs text-muted-foreground">
              Create your isolated tenant workspace and default Real Estate
              pipeline.
            </p>
          </div>
        </div>

        {state.error && (
          <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-4">
          <div>
            <label
              htmlFor="name"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              Company / Agency Name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              placeholder="e.g. Skyline Realty Pune"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="industry"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              Primary Industry
            </label>
            <select
              id="industry"
              name="industry"
              defaultValue="real_estate"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            >
              <option value="real_estate">Real Estate Agency</option>
              <option value="education">Education Consultancy</option>
              <option value="agency">Marketing / IT Agency</option>
              <option value="clinic">Healthcare / Clinic</option>
              <option value="other">Other Service Business</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
          >
            {pending ? "Creating Workspace..." : "Create Organization"}
          </button>
        </form>

        {hasExistingOrg && (
          <div className="mt-4 border-t border-border pt-4 text-center">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to existing workspace dashboard
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

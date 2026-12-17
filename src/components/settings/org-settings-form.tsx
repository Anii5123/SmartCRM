"use client";

import React, { useActionState } from "react";
import {
  updateOrganizationAction,
  type OrgActionState,
} from "@/app/actions/organizations";

const initialState: OrgActionState = {};

export function OrgSettingsForm({
  initialName,
  initialIndustry,
  isOwner,
}: {
  initialName: string;
  initialIndustry: string;
  isOwner: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateOrganizationAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      {state.error && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="rounded-lg border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs font-medium text-success">
          {state.success}
        </div>
      )}

      <div>
        <label
          htmlFor="org-name"
          className="mb-1.5 block text-xs font-semibold text-foreground"
        >
          Organization Name
        </label>
        <input
          id="org-name"
          name="name"
          type="text"
          defaultValue={initialName}
          disabled={!isOwner}
          required
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-60 focus:border-primary focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="org-industry"
          className="mb-1.5 block text-xs font-semibold text-foreground"
        >
          Industry
        </label>
        <select
          id="org-industry"
          name="industry"
          defaultValue={initialIndustry}
          disabled={!isOwner}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-60 focus:border-primary focus:outline-none"
        >
          <option value="real_estate">Real Estate Agency</option>
          <option value="education">Education Consultancy</option>
          <option value="agency">Marketing / IT Agency</option>
          <option value="clinic">Healthcare / Clinic</option>
          <option value="other">Other Service Business</option>
        </select>
      </div>

      {isOwner && (
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save Organization Settings"}
        </button>
      )}
    </form>
  );
}

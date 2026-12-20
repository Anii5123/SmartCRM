"use client";

import React, { useActionState } from "react";
import { Building2, KeyRound, LogOut, Mail, Phone, Shield, User } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import {
  updateProfileAction,
  updateProfilePasswordAction,
  type ProfileActionState,
} from "@/app/actions/profile";
import { formatRoleLabel } from "@/lib/auth/rbac";
import type { UserRole } from "@/types/crm";

const initialState: ProfileActionState = {};

export function ProfileForm({
  email,
  initialFullName,
  initialPhone,
  initialAvatarUrl,
  role,
  teamName,
  organizationName,
}: {
  email: string;
  initialFullName: string;
  initialPhone: string;
  initialAvatarUrl: string;
  role: UserRole;
  teamName: string | null;
  organizationName: string;
}) {
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfileAction,
    initialState
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    updateProfilePasswordAction,
    initialState
  );

  const [imgFailed, setImgFailed] = React.useState(false);

  const initials = initialFullName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Top Identity Summary Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-card border border-border bg-card p-5 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {initialAvatarUrl && !imgFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={initialAvatarUrl}
              alt={initialFullName}
              onError={() => setImgFailed(true)}
              className="h-14 w-14 shrink-0 rounded-full border border-border object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-bold text-primary">
              {initials || "U"}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-foreground">
              {initialFullName}
            </h2>
            <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
              <Mail className="h-3.5 w-3.5" />
              {email}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                <Shield className="h-3 w-3" />
                {formatRoleLabel(role)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                <Building2 className="h-3 w-3 text-muted-foreground" />
                {organizationName}
              </span>
              {teamName && (
                <span className="inline-flex items-center rounded-full border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Team: {teamName}
                </span>
              )}
            </div>
          </div>
        </div>

        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </form>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Personal Details Form */}
        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold text-foreground">
              Personal Settings
            </h2>
          </div>

          {profileState.error && (
            <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
              {profileState.error}
            </div>
          )}
          {profileState.message && (
            <div className="mb-4 rounded-lg border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs font-medium text-success">
              {profileState.message}
            </div>
          )}

          <form action={profileAction} className="space-y-4">
            <div>
              <label
                htmlFor="profile-email"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Account Email
              </label>
              <input
                id="profile-email"
                type="email"
                value={email}
                disabled
                className="w-full cursor-not-allowed rounded-lg border border-border bg-secondary/60 px-3 py-2 text-sm text-muted-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="profile-fullName"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Full Name
              </label>
              <input
                id="profile-fullName"
                name="fullName"
                type="text"
                required
                defaultValue={initialFullName}
                placeholder="Your full name"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-foreground"
              >
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                Phone Number
              </label>
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                defaultValue={initialPhone}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-avatarUrl"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Avatar URL (optional)
              </label>
              <input
                id="profile-avatarUrl"
                name="avatarUrl"
                type="url"
                defaultValue={initialAvatarUrl}
                placeholder="https://example.com/avatar.jpg"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={profilePending}
              className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
            >
              {profilePending ? "Saving changes..." : "Save Profile Changes"}
            </button>
          </form>
        </section>

        {/* Password Update Form */}
        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold text-foreground">
              Change Password
            </h2>
          </div>

          {passwordState.error && (
            <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
              {passwordState.error}
            </div>
          )}
          {passwordState.message && (
            <div className="mb-4 rounded-lg border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs font-medium text-success">
              {passwordState.message}
            </div>
          )}

          <form action={passwordAction} className="space-y-4">
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                New Password
              </label>
              <input
                id="new-password"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Re-enter new password"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={passwordPending}
              className="rounded-lg border border-border bg-secondary px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-secondary/80 disabled:opacity-60"
            >
              {passwordPending ? "Updating password..." : "Update Password"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

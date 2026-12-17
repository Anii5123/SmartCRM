"use client";

import React, { useActionState, useState, useTransition } from "react";
import { MailPlus, Shield, Trash2, UserCheck, UserX } from "lucide-react";
import {
  inviteMemberAction,
  revokeInviteAction,
  toggleMemberStatusAction,
  updateMemberRoleAction,
  type TeamActionState,
} from "@/app/actions/team";
import { formatRoleLabel } from "@/lib/auth/rbac";
import { formatIST } from "@/lib/format";
import type { UserRole } from "@/types/crm";

export interface TeamMemberRow {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  role: UserRole;
  teamName: string | null;
  status: "active" | "disabled" | "invited";
}

export interface PendingInviteRow {
  id: string;
  email: string;
  role: UserRole;
  teamName: string | null;
  token: string;
  expiresAt: string;
}

const initialInviteState: TeamActionState = {};

export function TeamManager({
  members,
  invitations,
  isOwner,
  currentMembershipId,
  appUrl,
}: {
  members: TeamMemberRow[];
  invitations: PendingInviteRow[];
  isOwner: boolean;
  currentMembershipId: string;
  appUrl: string;
}) {
  const [inviteState, inviteAction, invitePending] = useActionState(
    inviteMemberAction,
    initialInviteState
  );
  const [rowMessage, setRowMessage] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const handleRoleChange = (membershipId: string, role: UserRole) => {
    setRowMessage(null);
    setRowError(null);
    startTransition(async () => {
      const res = await updateMemberRoleAction(membershipId, role);
      if (res.error) setRowError(res.error);
      if (res.success) setRowMessage(res.success);
    });
  };

  const handleStatusToggle = (
    membershipId: string,
    nextStatus: "active" | "disabled"
  ) => {
    setRowMessage(null);
    setRowError(null);
    startTransition(async () => {
      const res = await toggleMemberStatusAction(membershipId, nextStatus);
      if (res.error) setRowError(res.error);
      if (res.success) setRowMessage(res.success);
    });
  };

  const handleRevoke = (inviteId: string) => {
    setRowMessage(null);
    setRowError(null);
    startTransition(async () => {
      const res = await revokeInviteAction(inviteId);
      if (res.error) setRowError(res.error);
      if (res.success) setRowMessage(res.success);
    });
  };

  return (
    <div className="space-y-6">
      {/* Invite Form (Owner Only) */}
      {isOwner && (
        <section className="rounded-card border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <MailPlus className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold text-foreground">
              Invite Team Member
            </h2>
          </div>

          {inviteState.error && (
            <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
              {inviteState.error}
            </div>
          )}

          {inviteState.success && (
            <div className="mb-4 rounded-lg border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs text-success">
              <div className="font-semibold">{inviteState.success}</div>
              {inviteState.inviteUrl && (
                <div className="mt-1.5 break-all rounded bg-white/80 px-2 py-1 font-mono text-[11px] text-foreground">
                  {inviteState.inviteUrl}
                </div>
              )}
            </div>
          )}

          <form
            action={inviteAction}
            className="grid grid-cols-1 gap-3 sm:grid-cols-4"
          >
            <input
              name="email"
              type="email"
              required
              placeholder="teammate@agency.com"
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none sm:col-span-2"
            />

            <select
              name="role"
              defaultValue="sales_executive"
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            >
              <option value="sales_executive">Sales Executive</option>
              <option value="sales_manager">Sales Manager</option>
              <option value="support">Support</option>
              <option value="owner">Owner / Admin</option>
            </select>

            <div className="flex gap-2">
              <input
                name="teamName"
                type="text"
                placeholder="Team (optional)"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={invitePending}
                className="shrink-0 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary-hover disabled:opacity-60"
              >
                {invitePending ? "Sending..." : "Invite"}
              </button>
            </div>
          </form>
        </section>
      )}

      {rowError && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
          {rowError}
        </div>
      )}
      {rowMessage && (
        <div className="rounded-lg border border-success/30 bg-success-soft px-3.5 py-2.5 text-xs font-medium text-success">
          {rowMessage}
        </div>
      )}

      {/* Active Members Table */}
      <section className="rounded-card border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold text-foreground">
              Organization Members ({members.length})
            </h2>
          </div>
          {!isOwner && (
            <span className="text-xs text-muted-foreground">
              View only (Owner can edit roles)
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-background text-xs font-semibold text-muted-foreground">
                <th className="px-5 py-3">Member</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Team</th>
                <th className="px-5 py-3">Status</th>
                {isOwner && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-background/60">
                  <td className="px-5 py-3">
                    <div className="font-semibold text-foreground">
                      {m.fullName}
                      {m.id === currentMembershipId && (
                        <span className="ml-2 rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {m.email}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    {isOwner ? (
                      <select
                        value={m.role}
                        disabled={isMutating}
                        onChange={(e) =>
                          handleRoleChange(m.id, e.target.value as UserRole)
                        }
                        className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
                      >
                        <option value="owner">Owner / Admin</option>
                        <option value="sales_manager">Sales Manager</option>
                        <option value="sales_executive">Sales Executive</option>
                        <option value="support">Support</option>
                      </select>
                    ) : (
                      <span className="text-xs font-medium text-foreground">
                        {formatRoleLabel(m.role)}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs text-muted-foreground">
                    {m.teamName || "—"}
                  </td>
                  <td className="px-5 py-3">
                    {m.status === "active" ? (
                      <span className="inline-flex rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger">
                        Disabled
                      </span>
                    )}
                  </td>
                  {isOwner && (
                    <td className="px-5 py-3 text-right">
                      {m.id !== currentMembershipId && (
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            handleStatusToggle(
                              m.id,
                              m.status === "active" ? "disabled" : "active"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-secondary"
                        >
                          {m.status === "active" ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-danger" />
                              Disable
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-success" />
                              Enable
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Pending Invitations (Owner Only) */}
      {isOwner && invitations.length > 0 && (
        <section className="rounded-card border border-border bg-card shadow-sm">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-base font-bold text-foreground">
              Pending Invitations ({invitations.length})
            </h2>
          </div>
          <div className="divide-y divide-border">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="text-sm font-semibold text-foreground">
                    {inv.email}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatRoleLabel(inv.role)}
                    {inv.teamName ? ` · Team: ${inv.teamName}` : ""} · Expires{" "}
                    {formatIST(inv.expiresAt)}
                  </div>
                  <div className="mt-1 break-all font-mono text-[11px] text-muted-foreground">
                    {`${appUrl}/invite/${inv.token}`}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => handleRevoke(inv.id)}
                  className="inline-flex items-center gap-1 self-start rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger-soft sm:self-center"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

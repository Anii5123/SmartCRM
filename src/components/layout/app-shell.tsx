"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  CheckSquare,
  Kanban,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  Settings,
  Users,
  UserCheck,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { switchOrganizationAction } from "@/app/actions/organizations";
import { formatRoleLabel } from "@/lib/auth/rbac";
import type { AuthContext } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Leads", href: "#leads", icon: Users, badge: "Phase 2" },
  { label: "Contacts", href: "#contacts", icon: UserCheck, badge: "Phase 2" },
  { label: "Deals", href: "#deals", icon: Kanban, badge: "Phase 3" },
  { label: "Tasks", href: "#tasks", icon: CheckSquare, badge: "Phase 4" },
  { label: "Reports", href: "#reports", icon: BarChart3, badge: "Phase 6" },
  { label: "Team", href: "/team", icon: Building2 },
  { label: "Settings", href: "/settings", icon: Settings },
];

const MOBILE_NAV = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Leads", href: "#leads", icon: Users },
  { label: "Deals", href: "#deals", icon: Kanban },
  { label: "Team", href: "/team", icon: Building2 },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function AppShell({
  auth,
  children,
}: {
  auth: AuthContext;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const initials = auth.user.fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
          <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
              S
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-foreground">
                SmartCRM
              </div>
              <div className="truncate text-[11px] font-medium text-muted-foreground">
                {auth.organization.name}
              </div>
            </div>
          </div>

          {auth.memberships.length > 1 && (
            <div className="border-b border-border px-3 py-2.5">
              <label
                htmlFor="org-switcher"
                className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Active Workspace
              </label>
              <select
                id="org-switcher"
                value={auth.organization.id}
                onChange={(e) => {
                  void switchOrganizationAction(e.target.value);
                }}
                className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
              >
                {auth.memberships.map((m) => (
                  <option key={m.organization_id} value={m.organization_id}>
                    {m.organization.name} ({formatRoleLabel(m.role)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <nav className="flex-1 space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href !== "#" && pathname.startsWith(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary-soft text-primary"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-border p-3">
            <div className="mb-2 rounded-lg bg-secondary p-3">
              <div className="truncate text-xs font-semibold text-foreground">
                {auth.user.fullName}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {formatRoleLabel(auth.membership.role)}
              </div>
            </div>
            <form action={signOutAction}>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </form>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur lg:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
                S
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">SmartCRM</div>
                <div className="truncate text-[11px] text-muted-foreground">
                  {auth.organization.name}
                </div>
              </div>
            </div>

            <div className="hidden max-w-md flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 sm:flex">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                readOnly
                placeholder="Search leads, contacts, or deals... (Phase 2)"
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                title="Lead creation unlocks in Phase 2"
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Lead
              </button>
              <button
                type="button"
                title="Task creation unlocks in Phase 4"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
              >
                <Plus className="h-3.5 w-3.5" />
                Task
              </button>
              <div
                title={`${auth.user.fullName} (${formatRoleLabel(auth.membership.role)})`}
                className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary"
              >
                {initials || "U"}
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-8">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-card py-2 lg:hidden">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href !== "#" && pathname.startsWith(item.href);
          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 px-2 py-1 text-[11px] font-medium",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

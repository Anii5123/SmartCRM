"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Building2,
  CheckSquare,
  Kanban,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  Settings,
  Shield,
  UserCheck,
  UserCog,
  Users,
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
  requiresRevenueAccess?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Leads", href: "/leads", icon: Users },
  { label: "Contacts", href: "/contacts", icon: UserCheck },
  { label: "Deals", href: "/deals", icon: Kanban, requiresRevenueAccess: true },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  {
    label: "Reports",
    href: "/reports",
    icon: BarChart3,
    requiresRevenueAccess: true,
  },
  { label: "Team", href: "/team", icon: Building2 },
  { label: "Settings", href: "/settings", icon: Settings },
];

const MOBILE_NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Leads", href: "/leads", icon: Users },
  { label: "Deals", href: "/deals", icon: Kanban, requiresRevenueAccess: true },
  { label: "Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Contacts", href: "/contacts", icon: UserCheck },
];

function UserAvatar({
  avatarUrl,
  initials,
  fullName,
  size = "sm",
  isActive = false,
}: {
  avatarUrl: string | null;
  initials: string;
  fullName: string;
  size?: "sm" | "md";
  isActive?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass = size === "md" ? "h-10 w-10 text-sm" : "h-9 w-9 text-xs";

  if (avatarUrl && !imgFailed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={fullName}
        onError={() => setImgFailed(true)}
        className={cn(
          sizeClass,
          "rounded-full border border-border object-cover",
          isActive && "ring-2 ring-primary/40"
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        sizeClass,
        "flex items-center justify-center rounded-full bg-primary-soft font-bold text-primary transition",
        size === "sm" && "hover:bg-primary hover:text-white",
        isActive && "bg-primary text-white ring-2 ring-primary/30"
      )}
    >
      {initials || "U"}
    </span>
  );
}

export function AppShell({
  auth,
  children,
}: {
  auth: AuthContext;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [globalQuery, setGlobalQuery] = useState("");
  const initials = auth.user.fullName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const hasRevenueAccess = auth.permissions.revenueReports !== "none";
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.requiresRevenueAccess || hasRevenueAccess
  );
  const visibleMobileNav = MOBILE_NAV.filter(
    (item) => !item.requiresRevenueAccess || hasRevenueAccess
  );
  const canCreateLead = auth.membership.role !== "support";

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = globalQuery.trim();
    router.push(
      trimmed ? `/leads?q=${encodeURIComponent(trimmed)}` : "/leads"
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground lg:h-screen lg:overflow-hidden">
      <div className="flex min-h-screen lg:h-full">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card lg:flex lg:h-full lg:overflow-y-auto">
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
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href !== "#" && pathname.startsWith(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  prefetch={false}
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
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:h-full lg:overflow-hidden lg:pb-0">
          <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur lg:px-8">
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

            <form
              onSubmit={handleGlobalSearch}
              className="hidden max-w-md flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 focus-within:border-primary sm:flex"
            >
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                aria-label="Search leads"
                placeholder="Search leads by name, phone, or location..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </form>

            <div className="flex items-center gap-2">
              {canCreateLead && (
                <Link
                  href="/leads?new=1"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-hover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Lead
                </Link>
              )}
              <Link
                href="/tasks?new=1"
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
              >
                <Plus className="h-3.5 w-3.5" />
                Task
              </Link>
              <Link
                href="/tasks#notifications"
                prefetch={false}
                aria-label={`Notifications (${auth.unreadNotifications} unread)`}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              >
                <Bell className="h-4 w-4" />
                {auth.unreadNotifications > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                    {auth.unreadNotifications > 9 ? "9+" : auth.unreadNotifications}
                  </span>
                )}
              </Link>
              <div className="group relative ml-1">
                <Link
                  href="/profile"
                  prefetch={false}
                  aria-label="Open profile settings"
                  className="block rounded-full ring-offset-background focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                >
                  <UserAvatar
                    avatarUrl={auth.user.avatarUrl}
                    initials={initials}
                    fullName={auth.user.fullName}
                    isActive={pathname.startsWith("/profile")}
                  />
                </Link>

                {/* Hover & Focus Profile Info Card */}
                <div
                  role="region"
                  aria-label="Account summary"
                  className="pointer-events-none invisible absolute right-0 top-full z-40 w-72 translate-y-1 pt-2 opacity-0 transition-all duration-150 group-hover:pointer-events-auto group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100"
                >
                  <div className="rounded-xl border border-border bg-card p-3.5 shadow-lg">
                    <div className="flex items-center gap-3 border-b border-border pb-3">
                      <div className="shrink-0">
                        <UserAvatar
                          avatarUrl={auth.user.avatarUrl}
                          initials={initials}
                          fullName={auth.user.fullName}
                          size="md"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-foreground">
                          {auth.user.fullName}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {auth.user.email}
                        </div>
                      </div>
                    </div>

                    {/* Tab-style quick summary info */}
                    <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg bg-secondary/70 p-1.5">
                      <div className="rounded-md bg-card px-2.5 py-1.5 shadow-sm">
                        <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          <Shield className="h-3 w-3 text-primary" />
                          Role
                        </div>
                        <div className="mt-0.5 truncate text-xs font-semibold text-foreground">
                          {formatRoleLabel(auth.membership.role)}
                        </div>
                      </div>
                      <div className="rounded-md bg-card px-2.5 py-1.5 shadow-sm">
                        <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          <Building2 className="h-3 w-3 text-primary" />
                          Workspace
                        </div>
                        <div className="mt-0.5 truncate text-xs font-semibold text-foreground">
                          {auth.organization.name}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 border-t border-border pt-2.5">
                      <Link
                        href="/profile"
                        prefetch={false}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-primary-hover"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        Profile Settings
                      </Link>
                      <form action={signOutAction}>
                        <button
                          type="submit"
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Sign out
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </header>

          <div className="flex-1 lg:overflow-y-auto">
            <main className="mx-auto w-full max-w-7xl p-4 lg:p-8">
              {children}
            </main>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-card py-2 lg:hidden">
        {visibleMobileNav.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href !== "#" && pathname.startsWith(item.href);
          return (
            <Link
              key={item.label}
              href={item.href}
              prefetch={false}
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

"use client";

import React from "react";
import {
  BarChart3,
  Building2,
  CheckSquare,
  Kanban,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Users,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard, active: true },
  { label: "Leads", href: "#leads", icon: Users, badge: "Phase 2" },
  { label: "Contacts", href: "#contacts", icon: UserCheck, badge: "Phase 2" },
  { label: "Deals", href: "#deals", icon: Kanban, badge: "Phase 3" },
  { label: "Tasks", href: "#tasks", icon: CheckSquare, badge: "Phase 4" },
  { label: "Reports", href: "#reports", icon: BarChart3, badge: "Phase 6" },
  { label: "Team", href: "#team", icon: Building2, badge: "Phase 1" },
  { label: "Settings", href: "#settings", icon: Settings, badge: "Phase 1" },
];

const MOBILE_NAV = NAV_ITEMS.slice(0, 5);

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
          <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
              S
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-foreground">
                SmartCRM
              </div>
              <div className="text-[11px] font-medium text-muted-foreground">
                by Tagveda · Real Estate
              </div>
            </div>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.label}
                  href={item.href}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    item.active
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
                </a>
              );
            })}
          </nav>

          <div className="border-t border-border p-4">
            <div className="rounded-lg bg-secondary p-3">
              <div className="text-xs font-semibold text-foreground">
                Phase 0: Foundation
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                Design System, Schema &amp; CI Ready
              </div>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
          {/* Top Header */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur lg:px-8">
            <div className="flex items-center gap-3 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-white">
                S
              </div>
              <span className="text-sm font-bold">SmartCRM</span>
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Lead
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-secondary"
              >
                <Plus className="h-3.5 w-3.5" />
                Task
              </button>
              <div className="ml-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                TV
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
          return (
            <a
              key={item.label}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 px-2 py-1 text-[11px] font-medium",
                item.active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}

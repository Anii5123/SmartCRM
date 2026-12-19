"use client";

import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AssigneeOption } from "@/components/leads/leads-workspace";
import type { StageInfo } from "@/lib/deals/metrics";
import { formatINR } from "@/lib/format";
import {
  buildReportsCsv,
  computeAnalyticsMetrics,
  type AnalyticsDealInput,
  type AnalyticsLeadInput,
  type AnalyticsTaskInput,
  type AnalyticsUserMap,
} from "@/lib/reports/analytics";

const PIE_COLORS = ["#4F46E5", "#16A34A", "#D97706", "#DC2626", "#0EA5E9"];

export function ReportsClient({
  leads,
  deals,
  tasks,
  stages,
  userNames,
  assignees,
}: {
  leads: AnalyticsLeadInput[];
  deals: AnalyticsDealInput[];
  tasks: AnalyticsTaskInput[];
  stages: StageInfo[];
  userNames: AnalyticsUserMap;
  assignees: AssigneeOption[];
}) {
  const [rangeDays, setRangeDays] = useState<"30" | "90" | "180" | "all">("all");
  const [selectedRep, setSelectedRep] = useState<string>("all");

  const analytics = useMemo(() => {
    const cutoffMs =
      rangeDays === "all"
        ? 0
        : Date.now() - Number(rangeDays) * 24 * 60 * 60 * 1000;

    const filteredLeads = leads.filter((l) => {
      if (cutoffMs > 0 && new Date(l.createdAt).getTime() < cutoffMs)
        return false;
      if (selectedRep !== "all" && l.assignedTo !== selectedRep) return false;
      return true;
    });

    const filteredDeals = deals.filter((d) => {
      if (cutoffMs > 0 && new Date(d.createdAt).getTime() < cutoffMs)
        return false;
      if (selectedRep !== "all" && d.assignedTo !== selectedRep) return false;
      return true;
    });

    return computeAnalyticsMetrics({
      leads: filteredLeads,
      deals: filteredDeals,
      tasks,
      stages,
      userNames,
    });
  }, [leads, deals, tasks, stages, userNames, rangeDays, selectedRep]);

  const handleExportCsv = () => {
    const csv = buildReportsCsv(analytics);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smartcrm_analytics_report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Business Analytics &amp; Reports
          </h1>
          <p className="text-xs text-muted-foreground">
            Real-time database metrics. Expected Pipeline Value and Realized
            Revenue are tracked separately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Date range filter"
            value={rangeDays}
            onChange={(e) =>
              setRangeDays(e.target.value as typeof rangeDays)
            }
            className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
          >
            <option value="all">All Time</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="180">Last 180 Days</option>
          </select>

          <select
            aria-label="Team member filter"
            value={selectedRep}
            onChange={(e) => setSelectedRep(e.target.value)}
            className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground"
          >
            <option value="all">All Team Members</option>
            {assignees.map((a) => (
              <option key={a.userId} value={a.userId}>
                {a.fullName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* 9 Blueprint KPIs (+ Expected Pipeline separate) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <MetricTile label="Total Leads" value={String(analytics.kpis.totalLeads)} />
        <MetricTile label="New Leads" value={String(analytics.kpis.newLeads)} />
        <MetricTile
          label="Qualified Leads"
          value={String(analytics.kpis.qualifiedLeads)}
        />
        <MetricTile
          label="Active Deals"
          value={String(analytics.kpis.activeDeals)}
        />
        <MetricTile label="Won Deals" value={String(analytics.kpis.wonDeals)} />
        <MetricTile label="Lost Deals" value={String(analytics.kpis.lostDeals)} />
        <MetricTile
          label="Conversion Rate"
          value={`${analytics.kpis.conversionRatePct}%`}
        />
        <MetricTile
          label="Realized Revenue"
          value={formatINR(analytics.kpis.realizedRevenueInr)}
          highlight="success"
        />
        <MetricTile
          label="Expected Pipeline"
          value={formatINR(analytics.kpis.expectedPipelineInr)}
          highlight="warning"
        />
        <MetricTile
          label="Pending Follow-Ups"
          value={String(analytics.kpis.pendingFollowUps)}
        />
      </div>

      {/* 7 Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Monthly Lead Generation */}
        <ChartCard title="1. Monthly Lead Generation">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={analytics.monthlySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis allowDecimals={false} fontSize={11} />
              <Tooltip />
              <Bar dataKey="leads" name="Leads" fill="#4F46E5" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 2. Monthly Realized Revenue */}
        <ChartCard title="2. Monthly Realized Revenue">
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={analytics.monthlySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} tickFormatter={(v) => formatINR(Number(v))} />
              <Tooltip formatter={(v) => formatINR(Number(v))} />
              <Area
                type="monotone"
                dataKey="realizedRevenueInr"
                name="Realized Revenue"
                stroke="#16A34A"
                fill="#DCFCE7"
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 3. Lead Source Performance */}
        <ChartCard title="3. Lead Source Performance">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={analytics.sourcePerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="source" fontSize={11} />
              <YAxis allowDecimals={false} fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="leads" name="Total Leads" fill="#4F46E5" />
              <Bar dataKey="converted" name="Converted" fill="#16A34A" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 4. Salesperson Performance */}
        <ChartCard title="4. Salesperson Performance">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={analytics.salespersonPerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" fontSize={11} />
              <YAxis allowDecimals={false} fontSize={11} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="leads" name="Assigned Leads" fill="#4F46E5" />
              <Bar dataKey="wonDeals" name="Won Deals" fill="#16A34A" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 5. Lead Conversion Funnel */}
        <ChartCard title="5. Lead Conversion Funnel">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={analytics.conversionFunnel} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" allowDecimals={false} fontSize={11} />
              <YAxis type="category" dataKey="stage" width={100} fontSize={11} />
              <Tooltip />
              <Bar dataKey="count" name="Count" fill="#4F46E5" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 6. Lost Deal Reasons */}
        <ChartCard title="6. Lost Deal Reasons">
          {analytics.lostReasons.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-muted-foreground">
              No lost deals recorded in this range.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={analytics.lostReasons}
                  dataKey="count"
                  nameKey="reason"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {analytics.lostReasons.map((entry, idx) => (
                    <Cell
                      key={entry.reason}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* 7. Revenue Forecast vs. Actual */}
        <ChartCard title="7. Revenue Forecast (Weighted Pipeline) vs. Actual">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={analytics.monthlySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} tickFormatter={(v) => formatINR(Number(v))} />
              <Tooltip formatter={(v) => formatINR(Number(v))} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                dataKey="forecastPipelineInr"
                name="Weighted Forecast"
                fill="#D97706"
              />
              <Bar
                dataKey="realizedRevenueInr"
                name="Actual Realized"
                fill="#16A34A"
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

function MetricTile({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: "success" | "warning";
}) {
  return (
    <div className="rounded-card border border-border bg-card p-4 shadow-sm">
      <div className="text-[11px] font-semibold text-muted-foreground">
        {label}
      </div>
      <div
        className={`mt-1 text-lg font-bold ${
          highlight === "success"
            ? "text-success"
            : highlight === "warning"
              ? "text-warning"
              : "text-foreground"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function ChartCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card border border-border bg-card p-5 shadow-sm">
      <h2 className="mb-3 text-sm font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

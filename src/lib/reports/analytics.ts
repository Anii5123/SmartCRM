import type { StageInfo } from "@/lib/deals/metrics";

export interface AnalyticsLeadInput {
  id: string;
  source: string;
  stage: string;
  assignedTo: string | null;
  createdAt: string;
  convertedContactId: string | null;
}

export interface AnalyticsDealInput {
  id: string;
  stageId: string;
  expectedValueInr: number;
  realizedValueInr: number;
  probability: number;
  assignedTo: string | null;
  lossReason: string | null;
  expectedCloseDate: string | null;
  closedAt: string | null;
  createdAt: string;
}

export interface AnalyticsTaskInput {
  id: string;
  status: string;
}

export interface AnalyticsUserMap {
  [userId: string]: string;
}

export interface AnalyticsResult {
  kpis: {
    totalLeads: number;
    newLeads: number;
    qualifiedLeads: number;
    activeDeals: number;
    wonDeals: number;
    lostDeals: number;
    conversionRatePct: number;
    expectedPipelineInr: number;
    realizedRevenueInr: number;
    pendingFollowUps: number;
  };
  monthlySeries: {
    month: string;
    leads: number;
    realizedRevenueInr: number;
    forecastPipelineInr: number;
  }[];
  sourcePerformance: { source: string; leads: number; converted: number }[];
  salespersonPerformance: {
    name: string;
    leads: number;
    wonDeals: number;
    realizedRevenueInr: number;
  }[];
  conversionFunnel: { stage: string; count: number }[];
  lostReasons: { reason: string; count: number }[];
}

function monthKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return d.toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function monthSortKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "0000-00";
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function computeAnalyticsMetrics(input: {
  leads: AnalyticsLeadInput[];
  deals: AnalyticsDealInput[];
  tasks: AnalyticsTaskInput[];
  stages: StageInfo[];
  userNames: AnalyticsUserMap;
}): AnalyticsResult {
  const stageMap = new Map(input.stages.map((s) => [s.id, s]));

  const totalLeads = input.leads.length;
  const newLeads = input.leads.filter((l) => l.stage === "new").length;
  const qualifiedLeads = input.leads.filter(
    (l) =>
      l.stage === "qualified" ||
      l.stage === "proposal_negotiation" ||
      l.stage === "won" ||
      Boolean(l.convertedContactId)
  ).length;
  const convertedCount = input.leads.filter(
    (l) => Boolean(l.convertedContactId) || l.stage === "won"
  ).length;

  let activeDeals = 0;
  let wonDeals = 0;
  let lostDeals = 0;
  let expectedPipelineInr = 0;
  let realizedRevenueInr = 0;

  const lostReasonCounts = new Map<string, number>();
  const monthlyMap = new Map<
    string,
    {
      sortKey: string;
      month: string;
      leads: number;
      realizedRevenueInr: number;
      forecastPipelineInr: number;
    }
  >();

  const ensureMonth = (iso: string) => {
    const sk = monthSortKey(iso);
    const existing = monthlyMap.get(sk);
    if (existing) return existing;
    const entry = {
      sortKey: sk,
      month: monthKey(iso),
      leads: 0,
      realizedRevenueInr: 0,
      forecastPipelineInr: 0,
    };
    monthlyMap.set(sk, entry);
    return entry;
  };

  const repMap = new Map<
    string,
    { name: string; leads: number; wonDeals: number; realizedRevenueInr: number }
  >();
  const ensureRep = (uid: string | null) => {
    const key = uid || "unassigned";
    const existing = repMap.get(key);
    if (existing) return existing;
    const entry = {
      name: uid ? input.userNames[uid] || "Team Member" : "Unassigned",
      leads: 0,
      wonDeals: 0,
      realizedRevenueInr: 0,
    };
    repMap.set(key, entry);
    return entry;
  };

  const sourceMap = new Map<string, { leads: number; converted: number }>();

  for (const lead of input.leads) {
    ensureMonth(lead.createdAt).leads += 1;
    ensureRep(lead.assignedTo).leads += 1;

    const src = sourceMap.get(lead.source) ?? { leads: 0, converted: 0 };
    src.leads += 1;
    if (lead.convertedContactId || lead.stage === "won") {
      src.converted += 1;
    }
    sourceMap.set(lead.source, src);
  }

  for (const deal of input.deals) {
    const stage = stageMap.get(deal.stageId);
    const dateRef =
      stage?.isWon && deal.closedAt
        ? deal.closedAt
        : deal.expectedCloseDate || deal.createdAt;
    const mEntry = ensureMonth(dateRef);

    if (stage?.isWon) {
      wonDeals += 1;
      const rev = Number(
        deal.realizedValueInr > 0 ? deal.realizedValueInr : deal.expectedValueInr
      );
      realizedRevenueInr += rev;
      mEntry.realizedRevenueInr += rev;

      const rep = ensureRep(deal.assignedTo);
      rep.wonDeals += 1;
      rep.realizedRevenueInr += rev;
    } else if (stage?.isLost) {
      lostDeals += 1;
      const reason = deal.lossReason?.trim() || "Unspecified";
      lostReasonCounts.set(reason, (lostReasonCounts.get(reason) ?? 0) + 1);
    } else {
      activeDeals += 1;
      const exp = Number(deal.expectedValueInr) || 0;
      const weighted = Math.round(
        (exp * Math.max(0, Math.min(100, Number(deal.probability) || 0))) / 100
      );
      expectedPipelineInr += exp;
      mEntry.forecastPipelineInr += weighted;
    }
  }

  const pendingFollowUps = input.tasks.filter(
    (t) => t.status === "pending"
  ).length;

  const conversionRatePct =
    totalLeads > 0 ? Number(((convertedCount / totalLeads) * 100).toFixed(1)) : 0;

  const monthlySeries = Array.from(monthlyMap.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map(({ month, leads, realizedRevenueInr, forecastPipelineInr }) => ({
      month,
      leads,
      realizedRevenueInr,
      forecastPipelineInr,
    }));

  const sourcePerformance = Array.from(sourceMap.entries()).map(
    ([source, stats]) => ({
      source,
      leads: stats.leads,
      converted: stats.converted,
    })
  );

  const salespersonPerformance = Array.from(repMap.values()).sort(
    (a, b) => b.realizedRevenueInr - a.realizedRevenueInr || b.leads - a.leads
  );

  const conversionFunnel = [
    { stage: "Total Leads", count: totalLeads },
    {
      stage: "Contacted+",
      count: input.leads.filter((l) => l.stage !== "new").length,
    },
    { stage: "Qualified+", count: qualifiedLeads },
    { stage: "Active Deals", count: activeDeals + wonDeals },
    { stage: "Won", count: wonDeals },
  ];

  const lostReasons = Array.from(lostReasonCounts.entries()).map(
    ([reason, count]) => ({ reason, count })
  );

  return {
    kpis: {
      totalLeads,
      newLeads,
      qualifiedLeads,
      activeDeals,
      wonDeals,
      lostDeals,
      conversionRatePct,
      expectedPipelineInr,
      realizedRevenueInr,
      pendingFollowUps,
    },
    monthlySeries,
    sourcePerformance,
    salespersonPerformance,
    conversionFunnel,
    lostReasons,
  };
}

export function buildReportsCsv(result: AnalyticsResult): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    "Metric,Value",
    `Total Leads,${esc(result.kpis.totalLeads)}`,
    `New Leads,${esc(result.kpis.newLeads)}`,
    `Qualified Leads,${esc(result.kpis.qualifiedLeads)}`,
    `Active Deals,${esc(result.kpis.activeDeals)}`,
    `Won Deals,${esc(result.kpis.wonDeals)}`,
    `Lost Deals,${esc(result.kpis.lostDeals)}`,
    `Conversion Rate %,${esc(result.kpis.conversionRatePct)}`,
    `Expected Pipeline INR,${esc(result.kpis.expectedPipelineInr)}`,
    `Realized Revenue INR,${esc(result.kpis.realizedRevenueInr)}`,
    `Pending Follow-Ups,${esc(result.kpis.pendingFollowUps)}`,
    "",
    "Salesperson,Leads,Won Deals,Realized Revenue INR",
    ...result.salespersonPerformance.map(
      (r) =>
        `${esc(r.name)},${r.leads},${r.wonDeals},${r.realizedRevenueInr}`
    ),
  ];
  return lines.join("\n");
}

import { describe, expect, it } from "vitest";
import type { StageInfo } from "@/lib/deals/metrics";
import {
  buildReportsCsv,
  computeAnalyticsMetrics,
} from "@/lib/reports/analytics";
import { checkRateLimit } from "@/lib/security/rate-limit";

const STAGES: StageInfo[] = [
  {
    id: "st-qual",
    name: "Qualified",
    slug: "qualified",
    sortOrder: 1,
    defaultProbability: 20,
    isWon: false,
    isLost: false,
  },
  {
    id: "st-prop",
    name: "Proposal",
    slug: "proposal",
    sortOrder: 3,
    defaultProbability: 60,
    isWon: false,
    isLost: false,
  },
  {
    id: "st-won",
    name: "Won",
    slug: "won",
    sortOrder: 5,
    defaultProbability: 100,
    isWon: true,
    isLost: false,
  },
  {
    id: "st-lost",
    name: "Lost",
    slug: "lost",
    sortOrder: 6,
    defaultProbability: 0,
    isWon: false,
    isLost: true,
  },
];

describe("Phase 6 Executive Analytics, Rate Limiting & CSV Export", () => {
  it("computes all 9 KPIs, funnel, lost reasons, and CSV cleanly", () => {
    const res = computeAnalyticsMetrics({
      leads: [
        {
          id: "l1",
          source: "website",
          stage: "won",
          assignedTo: "u1",
          createdAt: "2026-12-01T10:00:00Z",
          convertedContactId: "c1",
        },
        {
          id: "l2",
          source: "whatsapp",
          stage: "qualified",
          assignedTo: "u1",
          createdAt: "2026-12-05T10:00:00Z",
          convertedContactId: "c2",
        },
        {
          id: "l3",
          source: "facebook",
          stage: "new",
          assignedTo: "u2",
          createdAt: "2026-12-10T10:00:00Z",
          convertedContactId: null,
        },
        {
          id: "l4",
          source: "referral",
          stage: "lost",
          assignedTo: "u2",
          createdAt: "2026-12-12T10:00:00Z",
          convertedContactId: null,
        },
      ],
      deals: [
        {
          id: "d1",
          stageId: "st-won",
          expectedValueInr: 6_000_000,
          realizedValueInr: 6_000_000,
          probability: 100,
          assignedTo: "u1",
          lossReason: null,
          expectedCloseDate: null,
          closedAt: "2026-12-15T10:00:00Z",
          createdAt: "2026-12-02T10:00:00Z",
        },
        {
          id: "d2",
          stageId: "st-prop",
          expectedValueInr: 8_000_000,
          realizedValueInr: 0,
          probability: 60,
          assignedTo: "u1",
          lossReason: null,
          expectedCloseDate: "2026-12-25",
          closedAt: null,
          createdAt: "2026-12-06T10:00:00Z",
        },
        {
          id: "d3",
          stageId: "st-lost",
          expectedValueInr: 4_000_000,
          realizedValueInr: 0,
          probability: 0,
          assignedTo: "u2",
          lossReason: "Budget mismatch",
          expectedCloseDate: null,
          closedAt: "2026-12-13T10:00:00Z",
          createdAt: "2026-12-12T10:00:00Z",
        },
      ],
      tasks: [
        { id: "t1", status: "pending" },
        { id: "t2", status: "completed" },
      ],
      stages: STAGES,
      userNames: { u1: "Amit", u2: "Sneha" },
    });

    expect(res.kpis.totalLeads).toBe(4);
    expect(res.kpis.newLeads).toBe(1);
    expect(res.kpis.qualifiedLeads).toBe(2);
    expect(res.kpis.activeDeals).toBe(1);
    expect(res.kpis.wonDeals).toBe(1);
    expect(res.kpis.lostDeals).toBe(1);
    expect(res.kpis.conversionRatePct).toBe(50);
    expect(res.kpis.expectedPipelineInr).toBe(8_000_000);
    expect(res.kpis.realizedRevenueInr).toBe(6_000_000);
    expect(res.kpis.pendingFollowUps).toBe(1);

    expect(res.lostReasons).toHaveLength(1);
    expect(res.lostReasons[0].reason).toBe("Budget mismatch");

    const csv = buildReportsCsv(res);
    expect(csv).toContain("Realized Revenue INR");
    expect(csv).toContain("Amit");
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });
});

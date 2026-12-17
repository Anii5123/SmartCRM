import { describe, expect, it } from "vitest";
import {
  computePipelineSummary,
  validateStageTransition,
  type StageInfo,
} from "@/lib/deals/metrics";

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

describe("Phase 3 Deals Pipeline & Revenue Integrity", () => {
  it("separates expected pipeline value from realized won revenue", () => {
    const summary = computePipelineSummary(
      [
        {
          stageId: "st-qual",
          expectedValueInr: 6_000_000,
          realizedValueInr: 0,
          probability: 20,
        },
        {
          stageId: "st-prop",
          expectedValueInr: 8_000_000,
          realizedValueInr: 0,
          probability: 60,
        },
        {
          stageId: "st-won",
          expectedValueInr: 3_500_000,
          realizedValueInr: 3_500_000,
          probability: 100,
        },
        {
          stageId: "st-lost",
          expectedValueInr: 4_500_000,
          realizedValueInr: 0,
          probability: 0,
        },
      ],
      STAGES
    );

    expect(summary.openDealsCount).toBe(2);
    expect(summary.wonDealsCount).toBe(1);
    expect(summary.lostDealsCount).toBe(1);
    expect(summary.expectedPipelineInr).toBe(14_000_000);
    expect(summary.weightedPipelineInr).toBe(1_200_000 + 4_800_000);
    expect(summary.realizedRevenueInr).toBe(3_500_000);
  });

  it("blocks moving a deal to Lost without a loss reason", () => {
    const rejected = validateStageTransition({
      targetStage: STAGES[3],
      expectedValueInr: 5_000_000,
      lossReason: "  ",
    });
    expect(rejected.valid).toBe(false);
    expect(rejected.error).toContain("loss reason");

    const accepted = validateStageTransition({
      targetStage: STAGES[3],
      expectedValueInr: 5_000_000,
      lossReason: "Budget mismatch",
    });
    expect(accepted.valid).toBe(true);
    expect(accepted.patch?.loss_reason).toBe("Budget mismatch");
    expect(accepted.patch?.probability).toBe(0);
    expect(accepted.patch?.realized_value_inr).toBe(0);
  });

  it("sets probability to 100 and records realized revenue when moving to Won", () => {
    const won = validateStageTransition({
      targetStage: STAGES[2],
      expectedValueInr: 6_000_000,
    });
    expect(won.valid).toBe(true);
    expect(won.patch?.probability).toBe(100);
    expect(won.patch?.realized_value_inr).toBe(6_000_000);
    expect(won.patch?.closed_at).toBeTruthy();
  });
});

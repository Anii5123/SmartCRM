export interface StageInfo {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  defaultProbability: number;
  isWon: boolean;
  isLost: boolean;
}

export interface DealMetricInput {
  stageId: string;
  expectedValueInr: number;
  realizedValueInr: number;
  probability: number;
}

export interface PipelineRevenueSummary {
  openDealsCount: number;
  wonDealsCount: number;
  lostDealsCount: number;
  expectedPipelineInr: number;
  weightedPipelineInr: number;
  realizedRevenueInr: number;
}

export const LOSS_REASON_PRESETS = [
  "Budget mismatch",
  "Location mismatch",
  "Purchased from competitor",
  "Financing / loan issue",
  "Timeline postponed",
  "Customer unresponsive",
] as const;

/**
 * Strictly separates Expected Pipeline Value (open deals) from Realized Revenue (won deals).
 */
export function computePipelineSummary(
  deals: DealMetricInput[],
  stages: StageInfo[]
): PipelineRevenueSummary {
  const stageMap = new Map(stages.map((s) => [s.id, s]));

  let openDealsCount = 0;
  let wonDealsCount = 0;
  let lostDealsCount = 0;
  let expectedPipelineInr = 0;
  let weightedPipelineInr = 0;
  let realizedRevenueInr = 0;

  for (const deal of deals) {
    const stage = stageMap.get(deal.stageId);
    if (stage?.isWon) {
      wonDealsCount++;
      realizedRevenueInr += Number(
        deal.realizedValueInr > 0 ? deal.realizedValueInr : deal.expectedValueInr
      );
    } else if (stage?.isLost) {
      lostDealsCount++;
    } else {
      openDealsCount++;
      const expected = Number(deal.expectedValueInr) || 0;
      const prob = Math.max(0, Math.min(100, Number(deal.probability) || 0));
      expectedPipelineInr += expected;
      weightedPipelineInr += Math.round((expected * prob) / 100);
    }
  }

  return {
    openDealsCount,
    wonDealsCount,
    lostDealsCount,
    expectedPipelineInr,
    weightedPipelineInr,
    realizedRevenueInr,
  };
}

/**
 * Validates moving a deal into a target stage (enforcing loss_reason for Lost stages).
 */
export function validateStageTransition(input: {
  targetStage: StageInfo;
  expectedValueInr: number;
  lossReason?: string | null;
  realizedValueInr?: number | null;
}): {
  valid: boolean;
  error?: string;
  patch?: {
    stage_id: string;
    probability: number;
    realized_value_inr: number;
    closed_at: string | null;
    loss_reason: string | null;
  };
} {
  if (input.targetStage.isLost) {
    const reason = input.lossReason?.trim() ?? "";
    if (reason.length < 3) {
      return {
        valid: false,
        error: "A loss reason is required when marking a deal as Lost.",
      };
    }
    return {
      valid: true,
      patch: {
        stage_id: input.targetStage.id,
        probability: 0,
        realized_value_inr: 0,
        closed_at: new Date().toISOString(),
        loss_reason: reason,
      },
    };
  }

  if (input.targetStage.isWon) {
    const finalValue =
      input.realizedValueInr !== undefined &&
      input.realizedValueInr !== null &&
      input.realizedValueInr > 0
        ? input.realizedValueInr
        : input.expectedValueInr;

    return {
      valid: true,
      patch: {
        stage_id: input.targetStage.id,
        probability: 100,
        realized_value_inr: finalValue,
        closed_at: new Date().toISOString(),
        loss_reason: null,
      },
    };
  }

  return {
    valid: true,
    patch: {
      stage_id: input.targetStage.id,
      probability: input.targetStage.defaultProbability,
      realized_value_inr: 0,
      closed_at: null,
      loss_reason: null,
    },
  };
}

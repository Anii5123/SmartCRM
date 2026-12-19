import { describe, expect, it } from "vitest";
import {
  classifyTaskBucket,
  getIstDateKey,
  isEligibleFor24hReminder,
  isEligibleFor48hEscalation,
  isEligibleForDueTaskReminder,
} from "@/lib/tasks/schedule";

describe("Phase 4 Tasks, IST Schedule & Automation Rules", () => {
  const now = new Date("2026-12-19T06:00:00Z"); // 11:30 AM IST on 2026-12-19

  it("computes IST date keys accurately across midnight boundary", () => {
    // 20:00 UTC on Dec 18 = 01:30 AM IST on Dec 19
    expect(getIstDateKey("2026-12-18T20:00:00Z")).toBe("2026-12-19");
    // 18:00 UTC on Dec 18 = 23:30 IST on Dec 18
    expect(getIstDateKey("2026-12-18T18:00:00Z")).toBe("2026-12-18");
  });

  it("classifies tasks into overdue, today, upcoming, and completed buckets", () => {
    expect(
      classifyTaskBucket(
        { dueAt: "2026-12-19T05:00:00Z", status: "pending" },
        now
      )
    ).toBe("overdue");

    expect(
      classifyTaskBucket(
        { dueAt: "2026-12-19T12:00:00Z", status: "pending" }, // 17:30 IST same day
        now
      )
    ).toBe("today");

    expect(
      classifyTaskBucket(
        { dueAt: "2026-12-20T06:00:00Z", status: "pending" },
        now
      )
    ).toBe("upcoming");

    expect(
      classifyTaskBucket(
        { dueAt: "2026-12-19T05:00:00Z", status: "completed" },
        now
      )
    ).toBe("completed");
  });

  it("enforces 24h reminder and 48h escalation eligibility & idempotency", () => {
    const lead26h = {
      stage: "new",
      lastContactedAt: null,
      createdAt: new Date(now.getTime() - 26 * 3600 * 1000).toISOString(),
      escalated24hAt: null,
      escalated48hAt: null,
    };

    expect(isEligibleFor24hReminder(lead26h, now)).toBe(true);
    expect(isEligibleFor48hEscalation(lead26h, now)).toBe(false);

    // Already reminded -> idempotent false
    expect(
      isEligibleFor24hReminder(
        { ...lead26h, escalated24hAt: now.toISOString() },
        now
      )
    ).toBe(false);

    // Contacted lead -> no reminder
    expect(
      isEligibleFor24hReminder(
        { ...lead26h, lastContactedAt: now.toISOString() },
        now
      )
    ).toBe(false);

    const lead50h = {
      ...lead26h,
      createdAt: new Date(now.getTime() - 50 * 3600 * 1000).toISOString(),
    };
    expect(isEligibleFor48hEscalation(lead50h, now)).toBe(true);
    expect(
      isEligibleFor48hEscalation(
        { ...lead50h, stage: "lost" },
        now
      )
    ).toBe(false);
  });

  it("enforces due task reminder eligibility & idempotency", () => {
    expect(
      isEligibleForDueTaskReminder(
        {
          status: "pending",
          dueAt: "2026-12-19T12:00:00Z", // same IST day
          remindedAt: null,
        },
        now
      )
    ).toBe(true);

    expect(
      isEligibleForDueTaskReminder(
        {
          status: "pending",
          dueAt: "2026-12-19T12:00:00Z",
          remindedAt: now.toISOString(),
        },
        now
      )
    ).toBe(false);
  });
});

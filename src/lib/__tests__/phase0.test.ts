import { describe, expect, it } from "vitest";
import { formatINR, formatIST, normalizeIndianPhone } from "@/lib/format";
import { calculateLeadScore } from "@/lib/scoring";
import { ROLE_PERMISSION_MATRIX } from "@/types/crm";

describe("Phase 0 Foundation Utilities", () => {
  it("formats INR values in Lakh and Crore", () => {
    expect(formatINR(6000000)).toBe("₹60 L");
    expect(formatINR(12500000)).toBe("₹1.25 Cr");
    expect(formatINR(45000)).toBe("₹45,000");
    expect(formatINR(0)).toBe("₹0");
  });

  it("normalizes Indian phone numbers to 10 digits", () => {
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("9876543210");
    expect(normalizeIndianPhone("919876543210")).toBe("9876543210");
    expect(normalizeIndianPhone("09876543210")).toBe("9876543210");
    expect(normalizeIndianPhone("9876543210")).toBe("9876543210");
  });

  it("formats dates in IST", () => {
    const formatted = formatIST("2026-12-17T12:00:00Z", { includeTime: true });
    expect(formatted).toContain("Dec");
    expect(formatted).toContain("2026");
  });

  it("computes deterministic lead scores and temperature tiers", () => {
    const hot = calculateLeadScore({
      budgetMatch: 25,
      purchaseInterest: 25,
      callResponse: 20,
      shortTimeline: 15,
      relevantLocation: 10,
    });
    expect(hot.score).toBe(95);
    expect(hot.tier).toBe("Hot");

    const warm = calculateLeadScore({
      budgetMatch: 25,
      purchaseInterest: 15,
      callResponse: 10,
    });
    expect(warm.score).toBe(50);
    expect(warm.tier).toBe("Warm");

    const cold = calculateLeadScore({ budgetMatch: 10 });
    expect(cold.score).toBe(10);
    expect(cold.tier).toBe("Cold");
  });

  it("defines the 4-role RBAC matrix accurately", () => {
    expect(ROLE_PERMISSION_MATRIX.owner.usersAndSettings).toBe(true);
    expect(ROLE_PERMISSION_MATRIX.sales_manager.assignLeads).toBe("team");
    expect(ROLE_PERMISSION_MATRIX.sales_executive.viewLeads).toBe("own");
    expect(ROLE_PERMISSION_MATRIX.support.customerHistory).toBe(
      "all_without_revenue"
    );
  });
});

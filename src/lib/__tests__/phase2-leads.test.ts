import { describe, expect, it } from "vitest";
import {
  buildWhatsAppUrl,
  deriveInitialLeadScore,
  validateAttachmentFile,
} from "@/lib/leads/constants";
import { parseAndValidateLeadCsv } from "@/lib/leads/csv";

describe("Phase 2 Lead CSV, Deduplication & Attachment Utilities", () => {
  it("parses valid CSV rows, Lakh/Crore budgets, and flags bad rows & duplicates", () => {
    const csv = [
      'name,phone,email,source,priority,budget,location,requirement',
      '"Rahul Sharma","+91 98765-43210","rahul@example.com",website,high,60L,Pune,"2 BHK Apartment"',
      '"Priya Kulkarni","9123456789","priya@example.com",whatsapp,medium,1.2Cr,Mumbai,"3 BHK"',
      '"Duplicate Rahul","09876543210","other@example.com",csv,low,50L,Pune,"2 BHK"',
      '"Existing DB Lead","9998887776","existing@db.com",referral,medium,40L,Nashik,"1 BHK"',
      '"A","123","bad-email",manual,medium,30L,Pune,"Plot"',
      '"Missing Contact","","",manual,low,20L,Pune,"Plot"',
    ].join("\n");

    const result = parseAndValidateLeadCsv(csv, [
      { id: "lead-existing-1", normalized_phone: "9998887776", email: null },
    ]);

    expect(result.validRows).toHaveLength(2);
    expect(result.validRows[0].normalizedPhone).toBe("9876543210");
    expect(result.validRows[0].budgetInr).toBe(6_000_000);
    expect(result.validRows[1].budgetInr).toBe(12_000_000);

    expect(result.duplicateRows).toHaveLength(2);
    expect(result.badRows).toHaveLength(2);
  });

  it("validates attachment MIME types and 10 MB limit", () => {
    expect(
      validateAttachmentFile({
        name: "brochure.pdf",
        type: "application/pdf",
        size: 1024 * 500,
      }).valid
    ).toBe(true);

    expect(
      validateAttachmentFile({
        name: "malware.exe",
        type: "application/x-msdownload",
        size: 1024,
      }).valid
    ).toBe(false);

    expect(
      validateAttachmentFile({
        name: "huge.pdf",
        type: "application/pdf",
        size: 12 * 1024 * 1024,
      }).valid
    ).toBe(false);
  });

  it("builds valid WhatsApp wa.me links from Indian phone numbers", () => {
    expect(buildWhatsAppUrl("+91 98765-43210")).toBe("https://wa.me/919876543210");
    expect(buildWhatsAppUrl("09876543210")).toBe("https://wa.me/919876543210");
    expect(buildWhatsAppUrl("123")).toBeNull();
  });

  it("derives initial deterministic lead scores cleanly", () => {
    const high = deriveInitialLeadScore({
      budgetInr: 6_000_000,
      priority: "high",
      preferredLocation: "Pune",
      responded: true,
    });
    expect(high.score).toBe(100);
    expect(high.tier).toBe("Hot");
  });
});

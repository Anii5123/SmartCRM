import { normalizeIndianPhone } from "@/lib/format";
import type { LeadPriority } from "@/types/crm";

export interface ParsedLeadRow {
  rowNumber: number;
  name: string;
  phone: string | null;
  normalizedPhone: string | null;
  email: string | null;
  source: string;
  priority: LeadPriority;
  budgetInr: number | null;
  preferredLocation: string | null;
  requirement: string | null;
}

export interface BadLeadRow {
  rowNumber: number;
  reason: string;
  raw: string;
}

export interface ExistingLeadContactKey {
  id: string;
  normalized_phone: string | null;
  email: string | null;
}

export interface CsvParseResult {
  validRows: ParsedLeadRow[];
  badRows: BadLeadRow[];
  duplicateRows: { rowNumber: number; matchedLeadId: string; reason: string }[];
}

/**
 * RFC-4180 compliant CSV line parser supporting quoted fields and escaped quotes.
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  const clean = csvText.replace(/^\uFEFF/, "");

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) rows.push(row);

  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parseBudget(raw?: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[₹,\s]/g, "").toLowerCase();
  if (!cleaned) return null;

  const lakhMatch = cleaned.match(/^(\d+(?:\.\d+)?)(l|lakh|lakhs)$/);
  if (lakhMatch) {
    return Math.round(Number(lakhMatch[1]) * 100_000);
  }

  const crMatch = cleaned.match(/^(\d+(?:\.\d+)?)(cr|crore|crores)$/);
  if (crMatch) {
    return Math.round(Number(crMatch[1]) * 10_000_000);
  }

  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

function parsePriority(raw?: string): LeadPriority {
  const val = (raw ?? "").toLowerCase().trim();
  if (val === "high" || val === "hot") return "high";
  if (val === "low" || val === "cold") return "low";
  return "medium";
}

export function parseAndValidateLeadCsv(
  csvText: string,
  existingLeads: ExistingLeadContactKey[] = []
): CsvParseResult {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return {
      validRows: [],
      badRows: [
        {
          rowNumber: 1,
          reason: "CSV must contain a header row and at least one data row.",
          raw: csvText.slice(0, 120),
        },
      ],
      duplicateRows: [],
    };
  }

  const headers = matrix[0].map(normalizeHeader);
  const colIndex = (aliases: string[]) =>
    headers.findIndex((h) => aliases.includes(h));

  const idxName = colIndex(["name", "fullname", "leadname", "customername"]);
  const idxPhone = colIndex(["phone", "mobile", "phonenumber", "contact"]);
  const idxEmail = colIndex(["email", "emailaddress"]);
  const idxSource = colIndex(["source", "leadsource", "channel"]);
  const idxPriority = colIndex(["priority"]);
  const idxBudget = colIndex(["budget", "budgetinr", "price"]);
  const idxLocation = colIndex(["location", "preferredlocation", "city"]);
  const idxRequirement = colIndex(["requirement", "interestedin", "property", "notes"]);

  if (idxName === -1) {
    return {
      validRows: [],
      badRows: [
        {
          rowNumber: 1,
          reason: 'Missing required "name" column in CSV header.',
          raw: matrix[0].join(","),
        },
      ],
      duplicateRows: [],
    };
  }

  const seenPhones = new Map<string, string>();
  const seenEmails = new Map<string, string>();

  for (const ex of existingLeads) {
    if (ex.normalized_phone) seenPhones.set(ex.normalized_phone, ex.id);
    if (ex.email) seenEmails.set(ex.email.toLowerCase(), ex.id);
  }

  const validRows: ParsedLeadRow[] = [];
  const badRows: BadLeadRow[] = [];
  const duplicateRows: CsvParseResult["duplicateRows"] = [];

  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    const rowNumber = i + 1;
    const rawLine = cells.join(",");

    const name = (cells[idxName] ?? "").trim();
    const rawPhone = idxPhone >= 0 ? (cells[idxPhone] ?? "").trim() : "";
    const rawEmail = idxEmail >= 0 ? (cells[idxEmail] ?? "").trim().toLowerCase() : "";

    if (name.length < 2) {
      badRows.push({ rowNumber, reason: "Name is missing or too short.", raw: rawLine });
      continue;
    }

    const normalizedPhone = rawPhone ? normalizeIndianPhone(rawPhone) : "";
    if (rawPhone && normalizedPhone.length < 10) {
      badRows.push({
        rowNumber,
        reason: `Invalid phone number "${rawPhone}".`,
        raw: rawLine,
      });
      continue;
    }

    if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      badRows.push({
        rowNumber,
        reason: `Invalid email "${rawEmail}".`,
        raw: rawLine,
      });
      continue;
    }

    if (!normalizedPhone && !rawEmail) {
      badRows.push({
        rowNumber,
        reason: "Either phone or email is required for deduplication.",
        raw: rawLine,
      });
      continue;
    }

    const dupByPhone = normalizedPhone ? seenPhones.get(normalizedPhone) : undefined;
    const dupByEmail = rawEmail ? seenEmails.get(rawEmail) : undefined;
    const matchedLeadId = dupByPhone ?? dupByEmail;

    if (matchedLeadId) {
      duplicateRows.push({
        rowNumber,
        matchedLeadId,
        reason: dupByPhone
          ? `Duplicate phone (${normalizedPhone})`
          : `Duplicate email (${rawEmail})`,
      });
      continue;
    }

    if (normalizedPhone) seenPhones.set(normalizedPhone, `csv-row-${rowNumber}`);
    if (rawEmail) seenEmails.set(rawEmail, `csv-row-${rowNumber}`);

    validRows.push({
      rowNumber,
      name,
      phone: rawPhone || null,
      normalizedPhone: normalizedPhone || null,
      email: rawEmail || null,
      source:
        idxSource >= 0 && cells[idxSource]
          ? cells[idxSource].toLowerCase()
          : "csv_import",
      priority: parsePriority(idxPriority >= 0 ? cells[idxPriority] : undefined),
      budgetInr: parseBudget(idxBudget >= 0 ? cells[idxBudget] : undefined),
      preferredLocation:
        idxLocation >= 0 && cells[idxLocation] ? cells[idxLocation] : null,
      requirement:
        idxRequirement >= 0 && cells[idxRequirement] ? cells[idxRequirement] : null,
    });
  }

  return { validRows, badRows, duplicateRows };
}

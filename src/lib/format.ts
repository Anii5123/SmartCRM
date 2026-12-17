/**
 * Format Indian Rupee values into readable Lakh / Crore notation.
 */
export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "₹0";
  }

  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";

  if (abs >= 1_00_00_000) {
    const crores = abs / 1_00_00_000;
    return `${sign}₹${Number(crores.toFixed(2))} Cr`;
  }

  if (abs >= 1_00_000) {
    const lakhs = abs / 1_00_000;
    return `${sign}₹${Number(lakhs.toFixed(2))} L`;
  }

  return `${sign}₹${Math.round(abs).toLocaleString("en-IN")}`;
}

/**
 * Format a date/timestamp in Indian Standard Time (Asia/Kolkata).
 */
export function formatIST(
  dateInput: string | Date,
  options: { includeTime?: boolean } = {}
): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(options.includeTime
      ? { hour: "2-digit", minute: "2-digit", hour12: true }
      : {}),
  }).format(date);
}

/**
 * Normalize Indian phone numbers to 10-digit canonical form for duplicate detection.
 * Strips whitespace, hyphens, parentheses, leading +91, 91, or 0.
 */
export function normalizeIndianPhone(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

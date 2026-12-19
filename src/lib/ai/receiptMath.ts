import type { ProofAnalysisResult } from "../schemas";

export interface ArithmeticCheckResult {
  status: "passed" | "mismatch" | "not_applicable";
  signal?: string;
}

export interface DateCheckResult {
  status: "passed" | "future_date" | "not_applicable";
  computedAgeDays?: number;
  signal?: string;
}

/**
 * Parses a currency string like "$189.50", "INR 1,499.00", "€42.10" into a finite number.
 */
export function parseCurrencyAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9.,-]/g, "").trim();
  if (!cleaned) return null;

  // Handle European decimal comma when no dot is present (e.g., "42,50")
  let normalized = cleaned;
  if (normalized.includes(",") && !normalized.includes(".")) {
    const parts = normalized.split(",");
    if (parts.length === 2 && parts[1].length === 2) {
      normalized = `${parts[0]}.${parts[1]}`;
    } else {
      normalized = normalized.replace(/,/g, "");
    }
  } else {
    normalized = normalized.replace(/,/g, "");
  }

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

/**
 * Pass-2 Deterministic Receipt Arithmetic Verification.
 * Never trusts LLM math: verifies subtotal + tax = total and sum(line_items) + tax = total.
 */
export function verifyReceiptArithmetic(
  fields: ProofAnalysisResult["extracted_fields"]
): ArithmeticCheckResult {
  const total = parseCurrencyAmount(fields.total_amount);
  if (total === null) {
    return { status: "not_applicable" };
  }

  const subtotal = parseCurrencyAmount(fields.subtotal_amount);
  const tax = parseCurrencyAmount(fields.tax_amount) ?? 0;
  const tolerance = 0.06;

  if (subtotal !== null) {
    const expected = subtotal + tax;
    const diff = Math.abs(expected - total);
    if (diff > tolerance) {
      return {
        status: "mismatch",
        signal: `Deterministic receipt math mismatch: subtotal (${subtotal.toFixed(2)}) + tax (${tax.toFixed(2)}) = ${expected.toFixed(2)}, but receipt total displays ${total.toFixed(2)} (Δ ${diff.toFixed(2)}).`,
      };
    }
    return {
      status: "passed",
      signal: `Receipt arithmetic verified: ${subtotal.toFixed(2)} + ${tax.toFixed(2)} tax = ${total.toFixed(2)}.`,
    };
  }

  if (fields.line_items && fields.line_items.length >= 2) {
    const parsedItems = fields.line_items
      .map((item) => parseCurrencyAmount(item.amount))
      .filter((n): n is number => n !== null);
    if (parsedItems.length === fields.line_items.length) {
      const itemsSum = parsedItems.reduce((acc, v) => acc + v, 0);
      const expected = itemsSum + tax;
      const diff = Math.abs(expected - total);
      if (diff > tolerance) {
        return {
          status: "mismatch",
          signal: `Deterministic line-item math mismatch: ${parsedItems.length} line items (${itemsSum.toFixed(2)}) + tax (${tax.toFixed(2)}) = ${expected.toFixed(2)}, but total states ${total.toFixed(2)}.`,
        };
      }
      return {
        status: "passed",
        signal: `Line-item receipt math verified (${parsedItems.length} items + tax = ${total.toFixed(2)}).`,
      };
    }
  }

  return { status: "not_applicable" };
}

/**
 * Pass-2 Deterministic Exact Date Parser & Purchase Age Calculator.
 * Eliminates LLM date-subtraction errors and flags impossible future dates.
 */
export function computeExactPurchaseAgeDays(
  dateText: string | undefined,
  now: Date = new Date()
): DateCheckResult {
  if (!dateText || !dateText.trim()) {
    return { status: "not_applicable" };
  }

  const trimmed = dateText.trim();
  let parsedDate: Date | null = null;

  // 1. ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(trimmed);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      parsedDate = new Date(Date.UTC(y, m - 1, d));
    }
  }

  // 2. Named month formats or standard JS Date fallback (e.g., "Dec 10, 2026", "10 Dec 2026")
  if (!parsedDate && /[A-Za-z]{3,}/.test(trimmed)) {
    const ts = Date.parse(trimmed);
    if (Number.isFinite(ts)) {
      const d = new Date(ts);
      parsedDate = new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
      );
    }
  }

  // 3. Numeric MM/DD/YYYY or DD/MM/YYYY (only unambiguous or standard US when first <= 12)
  if (!parsedDate) {
    const slashMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
    if (slashMatch) {
      const first = Number(slashMatch[1]);
      const second = Number(slashMatch[2]);
      const year = Number(slashMatch[3]);
      if (first > 12 && first <= 31 && second >= 1 && second <= 12) {
        parsedDate = new Date(Date.UTC(year, second - 1, first));
      } else if (first >= 1 && first <= 12 && second >= 1 && second <= 31) {
        parsedDate = new Date(Date.UTC(year, first - 1, second));
      }
    }
  }

  if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
    return { status: "not_applicable" };
  }

  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const diffDays = Math.floor(
    (todayUtc - parsedDate.getTime()) / (1000 * 60 * 60 * 24)
  );

  // Allow 1-day timezone buffer before flagging future date
  if (diffDays < -1) {
    return {
      status: "future_date",
      signal: `Impossible future receipt date detected ("${trimmed}" is ${Math.abs(diffDays)} days in the future).`,
    };
  }

  const clampedAge = Math.max(0, Math.min(3650, diffDays));
  return {
    status: "passed",
    computedAgeDays: clampedAge,
    signal: `Deterministic date calculation: "${trimmed}" equals ${clampedAge} day(s) ago.`,
  };
}

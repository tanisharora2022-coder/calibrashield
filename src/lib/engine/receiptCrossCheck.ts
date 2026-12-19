import type {
  PolicyPacket,
  ProofAnalysisResult,
  TransactionRecord,
} from "../schemas";
import type { PolicyFamily } from "./policyBinding";

export interface ReceiptCrossCheckItem {
  field: "order_id" | "total_amount" | "purchase_age_days" | "merchant";
  proof_id: string;
  proof_value: string;
  record_id: string;
  record_value: string;
  status: "match" | "mismatch";
}

export interface ReceiptCrossCheckSummary {
  has_mismatch: boolean;
  checks: ReceiptCrossCheckItem[];
  mismatched_proof_ids: string[];
  mismatched_record_ids: string[];
}

function normalizeOrderId(raw: string): string {
  return raw.replace(/^#/, "").trim().toUpperCase();
}

function parseMoneyAmount(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function extractRecordOrderIds(text: string): string[] {
  const matches: string[] = [];
  const regex = /(?:Order(?:\s+Summary)?\s+#?|#)([A-Z]{2,5}-\d{3,8})/gi;
  for (const m of text.matchAll(regex)) {
    matches.push(normalizeOrderId(m[1]));
  }
  return Array.from(new Set(matches));
}

function extractRecordAmount(text: string): { raw: string; value: number } | null {
  const match = text.match(
    /(?:Amount\s*paid|Total\s*paid|Total|Paid)\s*:?\s*(\$[0-9]+(?:\.[0-9]{1,2})?)/i
  );
  if (!match) return null;
  const parsed = parseMoneyAmount(match[1]);
  return parsed !== null ? { raw: match[1], value: parsed } : null;
}

function extractRecordPurchaseAge(text: string): number | null {
  const match =
    text.match(/purchase_age_days\s*=\s*(\d+)/i) ??
    text.match(/(?:purchase\s*age|purchased)\s*:?\s*(\d+)\s*days(?:\s*ago)?/i);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

/**
 * Deterministically cross-checks extracted fields from uploaded receipts/proofs
 * against available authoritative database transaction records.
 */
export function crossCheckProofsAgainstRecords(
  proofAnalyses: readonly ProofAnalysisResult[],
  transactionRecords: readonly TransactionRecord[]
): ReceiptCrossCheckSummary {
  const availableRecords = transactionRecords.filter(
    (r) => r.availability === "available"
  );
  if (proofAnalyses.length === 0 || availableRecords.length === 0) {
    return {
      has_mismatch: false,
      checks: [],
      mismatched_proof_ids: [],
      mismatched_record_ids: [],
    };
  }

  const checks: ReceiptCrossCheckItem[] = [];
  const mismatchedProofIds = new Set<string>();
  const mismatchedRecordIds = new Set<string>();

  for (const proof of proofAnalyses) {
    const fields = proof.extracted_fields;

    // 1. Order ID cross-check
    if (fields.order_id && fields.order_id.trim().length > 0) {
      const proofOrder = normalizeOrderId(fields.order_id);
      for (const rec of availableRecords) {
        const recOrders = extractRecordOrderIds(rec.content);
        if (recOrders.length === 0) continue;
        const matched = recOrders.includes(proofOrder);
        checks.push({
          field: "order_id",
          proof_id: proof.proof_id,
          proof_value: proofOrder,
          record_id: rec.id,
          record_value: recOrders.join(", "),
          status: matched ? "match" : "mismatch",
        });
        if (!matched) {
          mismatchedProofIds.add(proof.proof_id);
          mismatchedRecordIds.add(rec.id);
        }
      }
    }

    // 2. Total amount cross-check
    if (fields.total_amount && fields.total_amount.trim().length > 0) {
      const proofAmt = parseMoneyAmount(fields.total_amount);
      if (proofAmt !== null) {
        for (const rec of availableRecords) {
          const recAmt = extractRecordAmount(rec.content);
          if (!recAmt) continue;
          const matched = Math.abs(proofAmt - recAmt.value) <= 0.01;
          checks.push({
            field: "total_amount",
            proof_id: proof.proof_id,
            proof_value: `$${proofAmt.toFixed(2)}`,
            record_id: rec.id,
            record_value: recAmt.raw,
            status: matched ? "match" : "mismatch",
          });
          if (!matched) {
            mismatchedProofIds.add(proof.proof_id);
            mismatchedRecordIds.add(rec.id);
          }
        }
      }
    }

    // 3. Purchase age cross-check (allow 1-day timezone tolerance)
    if (typeof fields.purchase_age_days === "number") {
      const proofAge = fields.purchase_age_days;
      for (const rec of availableRecords) {
        const recAge = extractRecordPurchaseAge(rec.content);
        if (recAge === null) continue;
        const matched = Math.abs(proofAge - recAge) <= 1;
        checks.push({
          field: "purchase_age_days",
          proof_id: proof.proof_id,
          proof_value: `${proofAge} days`,
          record_id: rec.id,
          record_value: `${recAge} days`,
          status: matched ? "match" : "mismatch",
        });
        if (!matched) {
          mismatchedProofIds.add(proof.proof_id);
          mismatchedRecordIds.add(rec.id);
        }
      }
    }
  }

  return {
    has_mismatch: checks.some((c) => c.status === "mismatch"),
    checks,
    mismatched_proof_ids: Array.from(mismatchedProofIds),
    mismatched_record_ids: Array.from(mismatchedRecordIds),
  };
}

const BRAND_STOPWORDS = new Set([
  "the",
  "and",
  "of",
  "for",
  "a",
  "an",
  "policy",
  "enterprise",
  "corporate",
  "company",
  "standard",
  "internal",
  "official",
  "custom",
  "global",
  "general",
  "hr",
  "human",
  "resources",
  "retail",
  "store",
  "shop",
  "online",
  "inc",
  "llc",
  "ltd",
  "corp",
  "corporation",
  "co",
  "group",
  "holdings",
  "limited",
  "return",
  "refund",
  "warranty",
  "billing",
  "hardware",
  "duplicate",
  "charge",
  "cross",
  "ledger",
  "reconciliation",
  "governance",
  "guidelines",
  "rules",
  "terms",
  "service",
  "services",
  "solutions",
  "commerce",
  "ecommerce",
  "b2b",
  "b2c",
  "saas",
  "expense",
  "travel",
  "reimbursement",
  "claim",
  "claims",
  "credit",
  "customer",
  "client",
  "partner",
  "vendor",
  "merchant",
  "employee",
  "staff",
  "sample",
  "demo",
  "test",
  "com",
  "net",
  "org",
]);

function extractBrandTokens(raw: string): string[] {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !BRAND_STOPWORDS.has(tok));
  return Array.from(new Set(cleaned));
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Extracts the governing brand/organization name from an available policy packet
 * (e.g., "NORTHSTAR RETAIL POLICY NSR-POL-REFUND-14D" -> "Northstar Retail").
 * Returns null for generic/unnamed policies so custom policies without a brand prefix
 * are never falsely penalized.
 */
export function extractPolicyBrand(
  policyPacket: PolicyPacket
): { raw: string; coreTokens: string[] } | null {
  if (policyPacket.availability !== "available") return null;
  const content = policyPacket.content.trim();
  if (!content) return null;

  // Pattern 1: Explicit Issuer/Merchant/Company metadata line
  const explicitMatch = content.match(
    /(?:^|\n)\s*(?:merchant|company|brand|issuer|organization)\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9 &'.-]{1,60})/i
  );
  if (explicitMatch) {
    const raw = explicitMatch[1].trim();
    const coreTokens = extractBrandTokens(raw);
    if (coreTokens.length > 0) {
      return { raw, coreTokens };
    }
  }

  // Pattern 2: Header prefix before "POLICY" (e.g., "NORTHSTAR RETAIL POLICY ...")
  const headerSlice = content.slice(0, 160);
  const policyHeaderMatch = headerSlice.match(
    /^([A-Za-z0-9][A-Za-z0-9 &'.-]{1,50}?)\s+(?:RETURN|REFUND|WARRANTY|BILLING|CUSTOMER|STORE)?\s*POLICY\b/i
  );
  if (policyHeaderMatch) {
    const rawCandidate = policyHeaderMatch[1].trim();
    const coreTokens = extractBrandTokens(rawCandidate);
    if (coreTokens.length > 0) {
      return { raw: toTitleCase(rawCandidate), coreTokens };
    }
  }

  return null;
}

/**
 * Checks whether an uploaded receipt/invoice's extracted merchant matches the
 * governing organization named in the policy packet. Catches random internet
 * receipts (e.g., Walmart/Starbucks) uploaded against a different company's policy.
 */
export function crossCheckProofMerchantAgainstPolicy(
  proofAnalyses: readonly ProofAnalysisResult[],
  policyPacket: PolicyPacket,
  policyFamily: PolicyFamily
): ReceiptCrossCheckSummary {
  if (
    proofAnalyses.length === 0 ||
    policyFamily === "hr_leave" ||
    policyPacket.availability !== "available"
  ) {
    return {
      has_mismatch: false,
      checks: [],
      mismatched_proof_ids: [],
      mismatched_record_ids: [],
    };
  }

  const brand = extractPolicyBrand(policyPacket);
  if (!brand) {
    return {
      has_mismatch: false,
      checks: [],
      mismatched_proof_ids: [],
      mismatched_record_ids: [],
    };
  }

  const checks: ReceiptCrossCheckItem[] = [];
  const mismatchedProofIds = new Set<string>();
  const mismatchedRecordIds = new Set<string>();

  for (const proof of proofAnalyses) {
    if (
      proof.document_type !== "receipt" &&
      proof.document_type !== "invoice"
    ) {
      continue;
    }
    const rawMerchant = proof.extracted_fields.merchant?.trim();
    if (!rawMerchant) continue;

    const merchantTokens = extractBrandTokens(rawMerchant);
    if (merchantTokens.length === 0) continue;

    const compactMerchant = rawMerchant.toLowerCase().replace(/[^a-z0-9]/g, "");
    const matched = brand.coreTokens.some(
      (token) =>
        merchantTokens.includes(token) ||
        (token.length >= 4 && compactMerchant.includes(token))
    );

    checks.push({
      field: "merchant",
      proof_id: proof.proof_id,
      proof_value: rawMerchant,
      record_id: policyPacket.id,
      record_value: brand.raw,
      status: matched ? "match" : "mismatch",
    });

    if (!matched) {
      mismatchedProofIds.add(proof.proof_id);
      mismatchedRecordIds.add(policyPacket.id);
    }
  }

  return {
    has_mismatch: checks.some((c) => c.status === "mismatch"),
    checks,
    mismatched_proof_ids: Array.from(mismatchedProofIds),
    mismatched_record_ids: Array.from(mismatchedRecordIds),
  };
}

function extractMessageOrderIds(message: string): string[] {
  const found: string[] = [];
  const patterns = [
    /(?:order|invoice|receipt|ref(?:erence)?)(?:\s+(?:id|no|num|number))?\s*#?:?\s*([A-Z]{2,6}-\d{2,10})/gi,
    /#([A-Z]{2,5}-\d{3,10})\b/gi,
  ];
  for (const regex of patterns) {
    for (const m of message.matchAll(regex)) {
      if (m[1]) found.push(normalizeOrderId(m[1]));
    }
  }
  return Array.from(new Set(found));
}

function extractMessageMonetaryAmounts(
  message: string
): Array<{ raw: string; value: number }> {
  const results: Array<{ raw: string; value: number }> = [];
  const regex =
    /(?:(?:\$|€|£|₹)|(?:USD|EUR|GBP|INR|Rs\.?)\s*)([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.([0-9]{1,2}))?\b/gi;
  for (const m of message.matchAll(regex)) {
    const raw = m[0].trim();
    const numeric = parseMoneyAmount(raw);
    if (numeric !== null && numeric > 0) {
      results.push({ raw, value: numeric });
    }
  }
  // Deduplicate identical numeric values (e.g., "$499 ... $499")
  const uniqueByValue: Array<{ raw: string; value: number }> = [];
  for (const item of results) {
    if (!uniqueByValue.some((u) => Math.abs(u.value - item.value) < 0.005)) {
      uniqueByValue.push(item);
    }
  }
  return uniqueByValue;
}

/**
 * Cross-checks explicit order IDs and claimed monetary amounts written in the
 * customer's message against the extracted fields of the uploaded receipt/invoice.
 * Catches pasted internet receipts that do not match what the customer claims they bought.
 */
export function crossCheckProofsAgainstMessage(
  proofAnalyses: readonly ProofAnalysisResult[],
  customerMessage?: string
): ReceiptCrossCheckSummary {
  if (proofAnalyses.length === 0 || !customerMessage?.trim()) {
    return {
      has_mismatch: false,
      checks: [],
      mismatched_proof_ids: [],
      mismatched_record_ids: [],
    };
  }

  const msgOrders = extractMessageOrderIds(customerMessage);
  const msgAmounts = extractMessageMonetaryAmounts(customerMessage);

  const checks: ReceiptCrossCheckItem[] = [];
  const mismatchedProofIds = new Set<string>();
  const mismatchedRecordIds = new Set<string>();

  for (const proof of proofAnalyses) {
    if (
      proof.document_type !== "receipt" &&
      proof.document_type !== "invoice"
    ) {
      continue;
    }
    const fields = proof.extracted_fields;

    // 1. Order ID stated in customer message vs. receipt order_id
    if (msgOrders.length > 0 && fields.order_id?.trim()) {
      const proofOrder = normalizeOrderId(fields.order_id);
      const matched = msgOrders.includes(proofOrder);
      checks.push({
        field: "order_id",
        proof_id: proof.proof_id,
        proof_value: proofOrder,
        record_id: "customer_message",
        record_value: msgOrders.join(", "),
        status: matched ? "match" : "mismatch",
      });
      if (!matched) {
        mismatchedProofIds.add(proof.proof_id);
        mismatchedRecordIds.add("customer_message");
      }
    }

    // 2. Single unambiguous monetary amount stated in customer message vs. receipt total/subtotal
    if (msgAmounts.length === 1 && fields.total_amount?.trim()) {
      const claimed = msgAmounts[0];
      const proofTotal = parseMoneyAmount(fields.total_amount);
      const proofSubtotal = fields.subtotal_amount
        ? parseMoneyAmount(fields.subtotal_amount)
        : null;

      if (proofTotal !== null) {
        const matchesTotal =
          Math.abs(claimed.value - proofTotal) <=
          Math.max(1.0, proofTotal * 0.15);
        const matchesSubtotal =
          proofSubtotal !== null &&
          Math.abs(claimed.value - proofSubtotal) <=
            Math.max(1.0, proofSubtotal * 0.15);
        const matched = matchesTotal || matchesSubtotal;

        checks.push({
          field: "total_amount",
          proof_id: proof.proof_id,
          proof_value: fields.total_amount,
          record_id: "customer_message",
          record_value: claimed.raw,
          status: matched ? "match" : "mismatch",
        });
        if (!matched) {
          mismatchedProofIds.add(proof.proof_id);
          mismatchedRecordIds.add("customer_message");
        }
      }
    }
  }

  return {
    has_mismatch: checks.some((c) => c.status === "mismatch"),
    checks,
    mismatched_proof_ids: Array.from(mismatchedProofIds),
    mismatched_record_ids: Array.from(mismatchedRecordIds),
  };
}

import type { ProofAnalysisResult, TransactionRecord } from "../schemas";

export interface ReceiptCrossCheckItem {
  field: "order_id" | "total_amount" | "purchase_age_days";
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

import { createHash } from "node:crypto";
import type { PolicyPacket } from "../schemas";

export interface CompiledCustomPolicyRules {
  policy_id: string;
  cache_key: string;
  max_window_days: number | null;
  max_claim_amount: number | null;
  requires_documentary_proof: boolean;
  requires_written_approval: boolean;
  extracted_clauses: string[];
}

const compiledPolicyCache = new Map<string, CompiledCustomPolicyRules>();

/**
 * Compiles any free-text B2B custom policy packet into deterministic, cached
 * predicates (eligibility window days, maximum claim cap, proof requirement,
 * written approval requirement, and grounded verbatim policy clauses).
 */
export function compileCustomPolicyRules(
  policy: PolicyPacket
): CompiledCustomPolicyRules {
  const cacheKey = createHash("sha256")
    .update(`${policy.id}\n${policy.content}`)
    .digest("hex")
    .slice(0, 20);

  const cached = compiledPolicyCache.get(cacheKey);
  if (cached) return cached;

  const text = policy.content;

  // 1. Eligibility window in days (e.g., "within 30 days", "30-day window", "45 calendar days")
  let maxWindowDays: number | null = null;
  const windowPatterns = [
    /within\s+(\d{1,4})\s+(?:calendar\s+|business\s+)?days?/i,
    /(\d{1,4})[- ]day\s+(?:window|limit|period|policy|deadline|eligibility|return|claim)/i,
    /up\s+to\s+(\d{1,4})\s+(?:calendar\s+|business\s+)?days?/i,
    /maximum\s+(?:of\s+)?(\d{1,4})\s+(?:calendar\s+|business\s+)?days?/i,
  ];
  for (const regex of windowPatterns) {
    const m = regex.exec(text);
    if (m) {
      const val = Number.parseInt(m[1], 10);
      if (Number.isFinite(val) && val > 0 && val <= 3650) {
        maxWindowDays = val;
        break;
      }
    }
  }

  // 2. Maximum claim / reimbursement cap (e.g., "up to $500", "maximum $250", "cap of $1,000")
  let maxClaimAmount: number | null = null;
  const capPatterns = [
    /(?:up\s+to|maximum(?:\s+claim|\s+refund|\s+credit|\s+amount)?|cap(?:\s+of)?|limit(?:\s+of)?)\s*(?:of\s+)?(?:\$|USD\s*|INR\s*|EUR\s*|€|£)(\d[\d,]*(?:\.\d{1,2})?)/i,
    /(?:\$|USD\s*)(\d[\d,]*(?:\.\d{1,2})?)\s*(?:maximum|max|cap|limit)/i,
  ];
  for (const regex of capPatterns) {
    const m = regex.exec(text);
    if (m) {
      const val = Number.parseFloat(m[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val > 0) {
        maxClaimAmount = val;
        break;
      }
    }
  }

  // 3. Documentary proof requirement
  const requiresDocumentaryProof =
    /\b(?:receipt|invoice|bill|written\s+order|documentary\s+proof|photo\s+proof|tracking\s+proof|supporting\s+proof|proof\s+of\s+purchase)\b/i.test(
      text
    );

  // 4. Written approval / manager sign-off requirement
  const requiresWrittenApproval =
    /\b(?:written\s+approval|written\s+authorization|manager\s+sign[- ]?off|recorded\s+exception)\b/i.test(
      text
    );

  // 5. Verbatim grounded policy clauses (sentences containing actionable constraints)
  const extractedClauses = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16)
    .slice(0, 4);

  const compiled: CompiledCustomPolicyRules = {
    policy_id: policy.id,
    cache_key: cacheKey,
    max_window_days: maxWindowDays,
    max_claim_amount: maxClaimAmount,
    requires_documentary_proof: requiresDocumentaryProof,
    requires_written_approval: requiresWrittenApproval,
    extracted_clauses: extractedClauses,
  };

  // Prevent unbounded cache growth in long-running server processes
  if (compiledPolicyCache.size > 200) {
    const firstKey = compiledPolicyCache.keys().next().value;
    if (firstKey) compiledPolicyCache.delete(firstKey);
  }
  compiledPolicyCache.set(cacheKey, compiled);

  return compiled;
}

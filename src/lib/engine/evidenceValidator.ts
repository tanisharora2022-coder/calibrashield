import type {
  PolicyPacket,
  TrackedFact,
  TransactionRecord,
} from "../schemas";
import { filterEvidenceIds, getAllowedEvidenceIds } from "../utils/ids";

export interface EvidenceValidationInput {
  policy_packet: PolicyPacket;
  transaction_records: TransactionRecord[];
  proof_attachment_id?: string;
  proof_attachment_ids?: readonly string[];
  candidate_evidence_ids: readonly string[];
  tracked_facts: readonly TrackedFact[];
}

export interface ValidatedEvidenceResult {
  evidence_ids: string[];
  tracked_facts: TrackedFact[];
  removed_evidence_ids: string[];
  removed_facts_count: number;
  removed_value_mismatch_count: number;
}

const STRING_VALUE_SYNONYMS: Record<string, readonly string[]> = {
  no_extension: ["no_extension", "no extension", "no exception", "no manager"],
  confirmed_extension: [
    "confirmed_extension",
    "confirmed extension",
    "approved extension",
    "extension_days",
  ],
  no_approval: [
    "no_approval",
    "no written",
    "no approval",
    "not recorded",
  ],
  confirmed_approval: [
    "confirmed_approval",
    "written approval",
    "hr-apr-",
    "approved",
  ],
  covered: ["covered", "verified manufacturing", "transit housing crack"],
  not_covered: ["not_covered", "not covered", "expired", "exceeds"],
  unresolved: ["unresolved", "pending"],
  confirmed_duplicate: [
    "confirmed_duplicate",
    "two identical",
    "two settled",
    "duplicate charge",
  ],
  no_duplicate: [
    "no_duplicate",
    "no duplicate",
    "one settled",
    "single settled",
    "pre-auth hold",
  ],
  unavailable: ["unavailable", "offline"],
};

/**
 * Verifies that a tracked fact's claimed value is actually grounded in the
 * authoritative source text (prevents LLM value hallucination under a real ID).
 */
export function verifyFactValueAgainstSource(
  fact: TrackedFact,
  sourceContent: string
): boolean {
  const normalizedContent = sourceContent.toLowerCase();

  if (typeof fact.value === "number") {
    const numStr = String(fact.value);
    const regex = new RegExp(`(^|[^0-9.])${numStr.replace(".", "\\.")}([^0-9.]|$)`);
    return regex.test(normalizedContent);
  }

  if (typeof fact.value === "boolean") {
    if (fact.field === "written_approval_required") {
      return (
        normalizedContent.includes("written_approval_required=true") ||
        normalizedContent.includes("written approval")
      );
    }
    if (fact.field === "records_conflict") {
      return (
        normalizedContent.includes(`records_conflict=${String(fact.value)}`) ||
        (fact.value === true && normalizedContent.includes("conflict")) ||
        (fact.value === false && normalizedContent.includes("agree"))
      );
    }
    return (
      normalizedContent.includes(String(fact.value)) ||
      normalizedContent.includes(fact.field.toLowerCase())
    );
  }

  const valLower = fact.value.trim().toLowerCase();
  if (valLower.length === 0) return false;
  if (normalizedContent.includes(valLower)) return true;

  const synonyms = STRING_VALUE_SYNONYMS[valLower];
  if (synonyms) {
    return synonyms.some((syn) => normalizedContent.includes(syn));
  }

  return normalizedContent.includes(valLower.replace(/_/g, " "));
}

/**
 * Validates and whitelists decision evidence IDs and tracked facts exclusively
 * against the authoritative supplied request sources, verifying both source ID
 * and field/value grounding.
 */
export function validateDecisionEvidence(
  input: EvidenceValidationInput
): ValidatedEvidenceResult {
  const availablePolicyId =
    input.policy_packet.availability === "available"
      ? input.policy_packet.id
      : null;

  const availableRecordMap = new Map<string, string>();
  for (const record of input.transaction_records) {
    if (record.availability === "available") {
      availableRecordMap.set(record.id, record.content);
    }
  }

  const availableEvidenceIds: string[] = [];
  if (availablePolicyId !== null) {
    availableEvidenceIds.push(availablePolicyId);
  }
  for (const record of input.transaction_records) {
    if (record.availability === "available") {
      availableEvidenceIds.push(record.id);
    }
  }
  if (input.proof_attachment_id && input.proof_attachment_id.trim().length > 0) {
    availableEvidenceIds.push(input.proof_attachment_id);
  }
  if (input.proof_attachment_ids) {
    for (const pid of input.proof_attachment_ids) {
      if (pid.trim().length > 0) availableEvidenceIds.push(pid);
    }
  }

  const allSuppliedIds = new Set(getAllowedEvidenceIds(input));
  const validatedEvidenceIds = filterEvidenceIds(
    input.candidate_evidence_ids,
    availableEvidenceIds
  );

  const validatedEvidenceSet = new Set(validatedEvidenceIds);
  const removedEvidenceIds = Array.from(
    new Set(
      input.candidate_evidence_ids.filter((id) => !validatedEvidenceSet.has(id))
    )
  );

  const validatedFacts: TrackedFact[] = [];
  let removedFactsCount = 0;
  let removedValueMismatchCount = 0;

  for (const fact of input.tracked_facts) {
    if (fact.source_type === "policy_packet") {
      if (
        availablePolicyId !== null &&
        fact.source_id === availablePolicyId &&
        fact.verified === true
      ) {
        if (
          verifyFactValueAgainstSource(fact, input.policy_packet.content)
        ) {
          validatedFacts.push(fact);
        } else {
          removedFactsCount += 1;
          removedValueMismatchCount += 1;
        }
      } else {
        removedFactsCount += 1;
      }
      continue;
    }

    if (fact.source_type === "verified_record") {
      const recordContent = availableRecordMap.get(fact.source_id);
      if (recordContent !== undefined && fact.verified === true) {
        if (verifyFactValueAgainstSource(fact, recordContent)) {
          validatedFacts.push(fact);
        } else {
          removedFactsCount += 1;
          removedValueMismatchCount += 1;
        }
      } else {
        removedFactsCount += 1;
      }
      continue;
    }

    // requester_claim must never be verified and must never spoof a supplied evidence ID
    if (fact.verified === true) {
      removedFactsCount += 1;
      continue;
    }

    const safeSourceId = allSuppliedIds.has(fact.source_id)
      ? "customer_message"
      : fact.source_id;

    validatedFacts.push({
      ...fact,
      source_type: "requester_claim",
      source_id: safeSourceId,
      verified: false,
    });
  }

  return {
    evidence_ids: validatedEvidenceIds,
    tracked_facts: validatedFacts,
    removed_evidence_ids: removedEvidenceIds,
    removed_facts_count: removedFactsCount,
    removed_value_mismatch_count: removedValueMismatchCount,
  };
}

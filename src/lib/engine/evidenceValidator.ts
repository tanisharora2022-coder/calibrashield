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
  candidate_evidence_ids: readonly string[];
  tracked_facts: readonly TrackedFact[];
}

export interface ValidatedEvidenceResult {
  evidence_ids: string[];
  tracked_facts: TrackedFact[];
  removed_evidence_ids: string[];
  removed_facts_count: number;
}

/**
 * Validates and whitelists decision evidence IDs and tracked facts exclusively
 * against the authoritative supplied request sources.
 *
 * - Removes hallucinated, offline-cited, and duplicate evidence IDs.
 * - Never accepts customer-provided IDs as verified evidence unless they match
 *   an actual supplied available record.
 * - Confirms policy facts reference the available policy packet, verified_record
 *   facts reference available transaction records, and requester_claim facts are
 *   always unverified.
 */
export function validateDecisionEvidence(
  input: EvidenceValidationInput
): ValidatedEvidenceResult {
  const availablePolicyId =
    input.policy_packet.availability === "available"
      ? input.policy_packet.id
      : null;

  const availableRecordIds = new Set(
    input.transaction_records
      .filter((record) => record.availability === "available")
      .map((record) => record.id)
  );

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

  for (const fact of input.tracked_facts) {
    if (fact.source_type === "policy_packet") {
      if (
        availablePolicyId !== null &&
        fact.source_id === availablePolicyId &&
        fact.verified === true
      ) {
        validatedFacts.push(fact);
      } else {
        removedFactsCount += 1;
      }
      continue;
    }

    if (fact.source_type === "verified_record") {
      if (availableRecordIds.has(fact.source_id) && fact.verified === true) {
        validatedFacts.push(fact);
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
  };
}

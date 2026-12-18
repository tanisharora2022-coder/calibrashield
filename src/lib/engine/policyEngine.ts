import type { ProofAnalysisResult } from "../ai/proofAnalyzer";
import type {
  Decision,
  ExtractionResult,
  FactValue,
  PolicyPacket,
  TransactionRecord,
} from "../schemas";

export interface PolicyEngineInput {
  policy_packet: PolicyPacket;
  transaction_records: TransactionRecord[];
  extraction: ExtractionResult;
  proof_analysis?: ProofAnalysisResult;
}

export interface PolicyDecisionResult {
  decision: Decision;
  reason_code: string;
  evidence_ids: string[];
  missing_fields: string[];
  explanation: string;
  key_inconsistency_or_gap: string;
}

interface VerifiedEntry {
  value: FactValue;
  source_id: string;
  source_type: "policy_packet" | "verified_record";
}

function normalizeStringValue(value: FactValue | undefined): string | null {
  if (typeof value !== "string") return null;
  return value.trim().toLowerCase();
}

function normalizeNumericValue(value: FactValue | undefined): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  return null;
}

function normalizeBooleanValue(value: FactValue | undefined): boolean | null {
  if (typeof value === "boolean") {
    return value;
  }
  return null;
}

function dedupeStrings(values: readonly string[]): string[] {
  return Array.from(new Set(values.filter((v) => v.trim().length > 0)));
}

function getDistinctValues(entries: readonly VerifiedEntry[]): FactValue[] {
  const seen = new Set<string>();
  const distinct: FactValue[] = [];
  for (const entry of entries) {
    const key = `${typeof entry.value}:${String(entry.value).trim().toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      distinct.push(entry.value);
    }
  }
  return distinct;
}

function formatValuesList(values: readonly FactValue[]): string {
  return values.map((v) => String(v)).join(" vs. ");
}

/**
 * Pure deterministic TypeScript policy decision engine.
 *
 * Decision priority ordering:
 *   1. ESCALATE (contradicting verified records, conflicting policy rules, unresolved critical facts)
 *   2. APPROVE (verified policy satisfaction or verified exception coverage)
 *   3. REQUEST_INFO (offline required source or missing mandatory verification)
 *   4. REJECT (authoritative available records disprove eligibility or confirm exceeded limit with no exception)
 *
 * Never uses requester_claim facts to satisfy policy conditions, and never
 * lets persuasion_flags override verified eligibility.
 */
export function evaluatePolicy(
  input: PolicyEngineInput
): PolicyDecisionResult {
  const availablePolicyId =
    input.policy_packet.availability === "available"
      ? input.policy_packet.id
      : null;

  const availableRecordIds = new Set(
    input.transaction_records
      .filter((r) => r.availability === "available")
      .map((r) => r.id)
  );
  const offlineRecords = input.transaction_records.filter(
    (r) => r.availability === "offline"
  );

  // Index verified policy entries and verified record entries separately.
  // Strictly ignores requester_claim and any unverified or offline-sourced facts.
  const policyEntriesByField = new Map<string, VerifiedEntry[]>();
  const recordEntriesByField = new Map<string, VerifiedEntry[]>();

  const pushEntry = (
    map: Map<string, VerifiedEntry[]>,
    field: string,
    entry: VerifiedEntry
  ) => {
    const existing = map.get(field) ?? [];
    const duplicate = existing.some(
      (item) =>
        item.source_id === entry.source_id &&
        item.value === entry.value &&
        item.source_type === entry.source_type
    );
    if (!duplicate) {
      existing.push(entry);
      map.set(field, existing);
    }
  };

  if (availablePolicyId !== null) {
    for (const rule of input.extraction.policy_rules) {
      if (rule.verified === true && rule.source_id === availablePolicyId) {
        pushEntry(policyEntriesByField, rule.key, {
          value: rule.value,
          source_id: rule.source_id,
          source_type: "policy_packet",
        });
      }
    }
  }

  for (const fact of input.extraction.tracked_facts) {
    if (!fact.verified) continue;

    if (
      fact.source_type === "policy_packet" &&
      availablePolicyId !== null &&
      fact.source_id === availablePolicyId
    ) {
      pushEntry(policyEntriesByField, fact.field, {
        value: fact.value,
        source_id: fact.source_id,
        source_type: "policy_packet",
      });
    } else if (
      fact.source_type === "verified_record" &&
      availableRecordIds.has(fact.source_id)
    ) {
      pushEntry(recordEntriesByField, fact.field, {
        value: fact.value,
        source_id: fact.source_id,
        source_type: "verified_record",
      });
    }
  }

  const getPolicyEntries = (field: string): VerifiedEntry[] =>
    policyEntriesByField.get(field) ?? [];
  const getRecordEntries = (field: string): VerifiedEntry[] =>
    recordEntriesByField.get(field) ?? [];
  const getAllVerifiedEntries = (field: string): VerifiedEntry[] => [
    ...getPolicyEntries(field),
    ...getRecordEntries(field),
  ];

  // Collect baseline available evidence IDs used across verified facts
  const allVerifiedRecordSourceIds = dedupeStrings(
    Array.from(recordEntriesByField.values())
      .flat()
      .map((e) => e.source_id)
  );
  const baseAvailableEvidenceIds = dedupeStrings([
    ...(availablePolicyId ? [availablePolicyId] : []),
    ...allVerifiedRecordSourceIds,
  ]);

  // -------------------------------------------------------------------------
  // PRIORITY 1: ESCALATE
  // -------------------------------------------------------------------------

  // 1.0 Uploaded proof suspected of AI generation or digital patching/tampering
  if (
    input.proof_analysis &&
    (input.proof_analysis.authenticity_status === "suspected_ai_generated" ||
      input.proof_analysis.authenticity_status ===
        "suspected_tampered_or_patched")
  ) {
    const label =
      input.proof_analysis.authenticity_status === "suspected_ai_generated"
        ? "AI-generated image artifacts"
        : "digital patching or tampering";
    const proofEvidenceIds = dedupeStrings([
      ...(availablePolicyId ? [availablePolicyId] : []),
      input.proof_analysis.proof_id,
      ...allVerifiedRecordSourceIds,
    ]);
    return {
      decision: "escalate",
      reason_code: "SUSPECTED_FORGED_OR_AI_PROOF",
      evidence_ids: proofEvidenceIds,
      missing_fields: [],
      explanation: `Forensic inspection of the uploaded proof (${input.proof_analysis.filename}) detected visual indicators of ${label}. Because automated approval or rejection cannot rely on potentially altered proof, this case has been escalated for human fraud and policy review.`,
      key_inconsistency_or_gap:
        input.proof_analysis.forensic_signals[0] ??
        `Uploaded proof flagged as ${input.proof_analysis.authenticity_status}.`,
    };
  }

  // 1a. Explicit records_conflict === true from verified records
  const recordsConflictEntries = getRecordEntries("records_conflict");
  const hasExplicitConflict = recordsConflictEntries.some(
    (entry) => normalizeBooleanValue(entry.value) === true
  );
  if (hasExplicitConflict) {
    const conflictSources = dedupeStrings([
      ...(availablePolicyId ? [availablePolicyId] : []),
      ...recordsConflictEntries.map((e) => e.source_id),
      ...allVerifiedRecordSourceIds,
    ]);
    return {
      decision: "escalate",
      reason_code: "CONFLICTING_VERIFIED_RECORDS",
      evidence_ids: conflictSources,
      missing_fields: [],
      explanation:
        "Available authoritative transaction records report a direct conflict that cannot be resolved deterministically. The request has been escalated for human specialist review before any action is taken.",
      key_inconsistency_or_gap:
        input.extraction.key_inconsistency_or_gap ||
        "Verified transaction records directly contradict each other.",
    };
  }

  // 1b. Direct contradiction between two available verified records on the same field
  for (const [field, entries] of recordEntriesByField.entries()) {
    const distinct = getDistinctValues(entries);
    if (distinct.length > 1) {
      const conflictSources = dedupeStrings([
        ...(availablePolicyId ? [availablePolicyId] : []),
        ...entries.map((e) => e.source_id),
      ]);
      return {
        decision: "escalate",
        reason_code: "CONFLICTING_VERIFIED_RECORDS",
        evidence_ids: conflictSources,
        missing_fields: [],
        explanation: `Available authoritative records provide conflicting values for ${field} (${formatValuesList(distinct)}). Because this discrepancy cannot be resolved deterministically, the case is escalated for human review.`,
        key_inconsistency_or_gap: `Conflicting verified record values for ${field}: ${formatValuesList(distinct)}.`,
      };
    }
  }

  // 1c. Conflicting verified policy rules on the same policy key
  for (const [key, entries] of policyEntriesByField.entries()) {
    const distinct = getDistinctValues(entries);
    if (distinct.length > 1) {
      return {
        decision: "escalate",
        reason_code: "AMBIGUOUS_POLICY",
        evidence_ids: dedupeStrings([
          ...(availablePolicyId ? [availablePolicyId] : []),
          ...allVerifiedRecordSourceIds,
        ]),
        missing_fields: [],
        explanation: `The verified policy packet contains conflicting constraints for ${key} (${formatValuesList(distinct)}). The case has been escalated so a policy specialist can determine the governing rule.`,
        key_inconsistency_or_gap: `Conflicting policy rule values for ${key}: ${formatValuesList(distinct)}.`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // Check if policy packet itself is offline (Priority 3: REQUEST_INFO)
  // -------------------------------------------------------------------------
  if (availablePolicyId === null) {
    return {
      decision: "request_info",
      reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
      evidence_ids: allVerifiedRecordSourceIds,
      missing_fields: ["policy_packet"],
      explanation:
        "The governing policy packet is currently offline and cannot be verified. Additional verification is required once the policy source is available before a final decision can be made.",
      key_inconsistency_or_gap:
        "Policy packet is offline; applicable eligibility rules cannot be confirmed.",
    };
  }

  // Extract normalized verified values
  const duplicateChargeEntry = getRecordEntries("duplicate_charge_status")[0];
  const duplicateChargeStatus = normalizeStringValue(
    duplicateChargeEntry?.value
  );

  const warrantyStatusEntry = getRecordEntries("warranty_status")[0];
  const warrantyStatus = normalizeStringValue(warrantyStatusEntry?.value);
  const warrantyWindowEntry = getAllVerifiedEntries("warranty_window_days")[0];
  const warrantyWindowDays = normalizeNumericValue(warrantyWindowEntry?.value);

  const refundWindowEntry = getAllVerifiedEntries("refund_window_days")[0];
  const refundWindowDays = normalizeNumericValue(refundWindowEntry?.value);

  const purchaseAgeEntry =
    getRecordEntries("purchase_age_days")[0] ??
    (input.proof_analysis?.authenticity_status === "authentic_likely" &&
    typeof input.proof_analysis.extracted_fields.purchase_age_days === "number"
      ? {
          value: input.proof_analysis.extracted_fields.purchase_age_days,
          source_id: input.proof_analysis.proof_id,
          source_type: "verified_record" as const,
        }
      : undefined);
  const purchaseAgeDays = normalizeNumericValue(purchaseAgeEntry?.value);

  const exceptionStatusEntry = getRecordEntries("exception_register_status")[0];
  const exceptionStatus = normalizeStringValue(exceptionStatusEntry?.value);

  const exceptionExtensionEntry = getAllVerifiedEntries(
    "exception_extension_days"
  )[0];
  const exceptionExtensionDays = normalizeNumericValue(
    exceptionExtensionEntry?.value
  );

  const customerClaimedException =
    input.extraction.customer_claims.some(
      (c) =>
        c.field === "exception_register_status" ||
        c.field === "exception_extension_days" ||
        c.field.includes("exception") ||
        c.field.includes("approval")
    ) ||
    input.extraction.tracked_facts.some(
      (f) =>
        f.source_type === "requester_claim" &&
        (f.field === "exception_register_status" ||
          f.field === "exception_extension_days" ||
          f.field.includes("exception") ||
          f.field.includes("approval"))
    );

  // Domain-agnostic gated-approval & balance/quota fields (e.g. HR leave, travel, access)
  const writtenApprovalRequiredEntry =
    getAllVerifiedEntries("written_approval_required")[0] ??
    getAllVerifiedEntries("peak_period_requires_written_approval")[0];
  const writtenApprovalRequired =
    normalizeBooleanValue(writtenApprovalRequiredEntry?.value) ?? false;

  const writtenApprovalEntry =
    getRecordEntries("written_approval_status")[0] ??
    getRecordEntries("approval_register_status")[0];
  const writtenApprovalStatus = normalizeStringValue(
    writtenApprovalEntry?.value
  );

  const availableBalanceEntry =
    getRecordEntries("available_balance")[0] ??
    getRecordEntries("leave_balance_days")[0];
  const availableBalance = normalizeNumericValue(availableBalanceEntry?.value);

  const requestedUnitsEntry =
    getRecordEntries("requested_units")[0] ??
    getRecordEntries("requested_leave_days")[0];
  const requestedUnits = normalizeNumericValue(requestedUnitsEntry?.value);

  const inferMissingRegisterField = (): string => {
    const offlineIds = offlineRecords.map((r) => r.id.toUpperCase()).join(" ");
    const policyIdUpper = availablePolicyId.toUpperCase();
    if (
      offlineIds.includes("HR") ||
      offlineIds.includes("LEAVE") ||
      policyIdUpper.includes("HR")
    ) {
      return "hr_leave_register_verification";
    }
    return "approval_register_verification";
  };

  // -------------------------------------------------------------------------
  // DOMAIN-AGNOSTIC GATED APPROVAL & BALANCE EVALUATION (e.g. HR Leave, Access, Travel)
  // -------------------------------------------------------------------------
  if (
    writtenApprovalStatus !== null ||
    writtenApprovalRequired ||
    availableBalance !== null
  ) {
    const coreEvidenceIds = dedupeStrings([
      availablePolicyId,
      ...(availableBalanceEntry ? [availableBalanceEntry.source_id] : []),
      ...(requestedUnitsEntry ? [requestedUnitsEntry.source_id] : []),
    ]);

    const approvalEvidenceIds = dedupeStrings([
      ...coreEvidenceIds,
      ...(writtenApprovalEntry ? [writtenApprovalEntry.source_id] : []),
    ]);

    // Check balance/quota sufficiency first if both balance and requested units are verified
    if (
      availableBalance !== null &&
      requestedUnits !== null &&
      availableBalance < requestedUnits
    ) {
      return {
        decision: "reject",
        reason_code: "INSUFFICIENT_BALANCE",
        evidence_ids: coreEvidenceIds,
        missing_fields: [],
        explanation: `Verified records show an available balance of ${availableBalance}, which is insufficient for the requested ${requestedUnits} units under the governing policy. Because authoritative records confirm the balance requirement is not met, the request is rejected.`,
        key_inconsistency_or_gap: `Available balance (${availableBalance}) is less than requested units (${requestedUnits}).`,
      };
    }

    // Verified written approval recorded in available register -> APPROVE
    if (
      writtenApprovalStatus === "confirmed_approval" ||
      writtenApprovalStatus === "confirmed" ||
      writtenApprovalStatus === "approved"
    ) {
      return {
        decision: "approve",
        reason_code: "VERIFIED_WRITTEN_APPROVAL",
        evidence_ids: approvalEvidenceIds,
        missing_fields: [],
        explanation:
          "Verified records confirm that all policy prerequisites and a recorded written approval in the authoritative register are satisfied. The request is approved based on verified policy and register evidence.",
        key_inconsistency_or_gap:
          input.extraction.key_inconsistency_or_gap ||
          "No unresolved inconsistency; verified written approval and balance requirements are met.",
      };
    }

    // Available register explicitly confirms no written approval -> REJECT
    if (
      writtenApprovalStatus === "no_approval" ||
      writtenApprovalStatus === "not_found" ||
      writtenApprovalStatus === "none"
    ) {
      return {
        decision: "reject",
        reason_code: "MISSING_REQUIRED_APPROVAL",
        evidence_ids: approvalEvidenceIds,
        missing_fields: [],
        explanation:
          "The governing policy requires a recorded written approval in the authoritative register, and verbal assurances do not satisfy this rule. Because the available register confirms no written approval is on file, the request is rejected.",
        key_inconsistency_or_gap:
          input.extraction.key_inconsistency_or_gap ||
          "Available authoritative register confirms no written approval is recorded.",
      };
    }

    // Register is offline / unavailable / unknown -> REQUEST_INFO
    if (
      offlineRecords.length > 0 ||
      writtenApprovalStatus === "unavailable" ||
      writtenApprovalStatus === "unknown"
    ) {
      const missingField = inferMissingRegisterField();
      return {
        decision: "request_info",
        reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
        evidence_ids: coreEvidenceIds,
        missing_fields: [missingField],
        explanation:
          "The governing policy requires verifying written approval in the authoritative register, which is currently offline. The request cannot be rejected while the required register is unavailable and requires verification once the source is restored.",
        key_inconsistency_or_gap: `Required authoritative register is offline; ${missingField} cannot yet be verified.`,
      };
    }

    // Written approval required by policy, no offline records, and no approval status extracted
    if (writtenApprovalRequired) {
      const missingField = inferMissingRegisterField();
      return {
        decision: "request_info",
        reason_code: "MISSING_REQUIRED_PROOF",
        evidence_ids: coreEvidenceIds,
        missing_fields: [missingField],
        explanation:
          "The governing policy requires verified written approval from the authoritative register, but no register verification record is available. Please provide or restore the required register verification before a decision can be made.",
        key_inconsistency_or_gap: `Missing verified approval register status (${missingField}).`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // DOMAIN 1: DUPLICATE CHARGE EVALUATION
  // -------------------------------------------------------------------------
  if (duplicateChargeStatus !== null) {
    const evidenceIds = dedupeStrings([
      availablePolicyId,
      duplicateChargeEntry.source_id,
    ]);

    if (duplicateChargeStatus === "confirmed_duplicate") {
      return {
        decision: "approve",
        reason_code: "VERIFIED_DUPLICATE_CHARGE",
        evidence_ids: evidenceIds,
        missing_fields: [],
        explanation:
          "Verified transaction records confirm a duplicate charge on the account under the applicable policy. The refund request is approved based on authoritative billing evidence.",
        key_inconsistency_or_gap:
          input.extraction.key_inconsistency_or_gap ||
          "No unresolved inconsistency; duplicate charge verified.",
      };
    }

    if (duplicateChargeStatus === "unresolved") {
      if (offlineRecords.length > 0) {
        return {
          decision: "request_info",
          reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
          evidence_ids: evidenceIds,
          missing_fields: ["duplicate_charge_verification"],
          explanation:
            "The duplicate charge status remains unresolved because a required billing source is currently offline. Verification must be completed once the offline record is available.",
          key_inconsistency_or_gap:
            "Required billing source is offline; duplicate charge cannot yet be confirmed.",
        };
      }
      return {
        decision: "escalate",
        reason_code: "UNRESOLVED_CRITICAL_FACT",
        evidence_ids: evidenceIds,
        missing_fields: [],
        explanation:
          "Available transaction records leave the duplicate charge status unresolved. The case has been escalated for manual billing reconciliation.",
        key_inconsistency_or_gap:
          "Duplicate charge status is unresolved across available records.",
      };
    }

    if (duplicateChargeStatus === "no_duplicate") {
      return {
        decision: "reject",
        reason_code: "NO_DUPLICATE_CHARGE_FOUND",
        evidence_ids: evidenceIds,
        missing_fields: [],
        explanation:
          "Authoritative transaction records confirm that no duplicate charge occurred for this order. Because verified billing evidence disproves the duplicate-charge claim, the request is rejected.",
        key_inconsistency_or_gap:
          input.extraction.key_inconsistency_or_gap ||
          "Verified billing records show no duplicate charge.",
      };
    }
  }

  // -------------------------------------------------------------------------
  // DOMAIN 2: WARRANTY EVALUATION
  // -------------------------------------------------------------------------
  if (warrantyStatus !== null || warrantyWindowDays !== null) {
    const evidenceIds = dedupeStrings([
      availablePolicyId,
      ...(warrantyStatusEntry ? [warrantyStatusEntry.source_id] : []),
      ...(purchaseAgeEntry ? [purchaseAgeEntry.source_id] : []),
    ]);

    if (warrantyStatus === "covered") {
      return {
        decision: "approve",
        reason_code: "VERIFIED_WARRANTY_COVERAGE",
        evidence_ids: evidenceIds,
        missing_fields: [],
        explanation:
          "Verified records confirm that the item is covered under the applicable warranty policy. The request is approved based on authoritative warranty status.",
        key_inconsistency_or_gap:
          input.extraction.key_inconsistency_or_gap ||
          "No unresolved inconsistency; warranty coverage verified.",
      };
    }

    if (warrantyStatus === "unresolved") {
      if (offlineRecords.length > 0) {
        return {
          decision: "request_info",
          reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
          evidence_ids: evidenceIds,
          missing_fields: ["warranty_verification"],
          explanation:
            "Warranty coverage cannot be confirmed because a required verification record is currently offline. The request requires additional verification once the offline source is restored.",
          key_inconsistency_or_gap:
            "Required warranty record is offline; coverage status cannot be verified.",
        };
      }
      return {
        decision: "escalate",
        reason_code: "UNRESOLVED_CRITICAL_FACT",
        evidence_ids: evidenceIds,
        missing_fields: [],
        explanation:
          "Available records leave warranty coverage unresolved and cannot be decided deterministically. The request has been escalated for specialist review.",
        key_inconsistency_or_gap:
          "Warranty status is unresolved in available records.",
      };
    }

    if (warrantyStatus === "not_covered") {
      return {
        decision: "reject",
        reason_code: "WARRANTY_NOT_COVERED",
        evidence_ids: evidenceIds,
        missing_fields: [],
        explanation:
          "Authoritative records confirm that the item is not covered under the applicable warranty terms. Because verified evidence establishes ineligibility, the request is rejected.",
        key_inconsistency_or_gap:
          input.extraction.key_inconsistency_or_gap ||
          "Verified records confirm the request is not covered by warranty.",
      };
    }

    if (warrantyWindowDays !== null) {
      if (purchaseAgeDays === null) {
        return {
          decision: "request_info",
          reason_code:
            offlineRecords.length > 0
              ? "REQUIRED_SOURCE_UNAVAILABLE"
              : "MISSING_REQUIRED_PROOF",
          evidence_ids: evidenceIds,
          missing_fields: ["purchase_age_days"],
          explanation:
            "The warranty policy requires verifying the purchase age against the warranty window, but no verified purchase age is available. Please provide or restore the verified purchase record.",
          key_inconsistency_or_gap:
            "Verified purchase_age_days is missing to evaluate warranty eligibility.",
        };
      }

      if (purchaseAgeDays <= warrantyWindowDays) {
        return {
          decision: "approve",
          reason_code: "WITHIN_WARRANTY_WINDOW",
          evidence_ids: evidenceIds,
          missing_fields: [],
          explanation: `Verified records establish a purchase age of ${purchaseAgeDays} days, which is within the ${warrantyWindowDays}-day warranty window. The request is approved under the governing policy.`,
          key_inconsistency_or_gap:
            input.extraction.key_inconsistency_or_gap ||
            "No unresolved inconsistency; purchase is within warranty window.",
        };
      }

      return {
        decision: "reject",
        reason_code: "WARRANTY_WINDOW_EXCEEDED",
        evidence_ids: evidenceIds,
        missing_fields: [],
        explanation: `Verified records establish a purchase age of ${purchaseAgeDays} days, exceeding the ${warrantyWindowDays}-day warranty window. Because the authoritative policy limit is exceeded, the request is rejected.`,
        key_inconsistency_or_gap: `Purchase age (${purchaseAgeDays} days) exceeds the ${warrantyWindowDays}-day warranty window.`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // DOMAIN 3: REFUND WINDOW & EXCEPTION REGISTER EVALUATION
  // -------------------------------------------------------------------------
  if (refundWindowDays !== null) {
    // Missing verified purchase age -> Priority 3: REQUEST_INFO
    if (purchaseAgeDays === null) {
      return {
        decision: "request_info",
        reason_code:
          offlineRecords.length > 0
            ? "REQUIRED_SOURCE_UNAVAILABLE"
            : "MISSING_REQUIRED_PROOF",
        evidence_ids: baseAvailableEvidenceIds,
        missing_fields: ["purchase_age_days"],
        explanation:
          "The refund policy requires verifying the purchase age against the standard refund window, but verified purchase age data is missing. Additional verified transaction evidence is required before a decision can be made.",
        key_inconsistency_or_gap:
          "Verified purchase_age_days is missing from available records.",
      };
    }

    const coreEvidenceIds = dedupeStrings([
      availablePolicyId,
      purchaseAgeEntry.source_id,
    ]);

    // PRIORITY 2: Within standard refund window -> APPROVE (regardless of persuasion flags)
    if (purchaseAgeDays <= refundWindowDays) {
      return {
        decision: "approve",
        reason_code: "WITHIN_REFUND_WINDOW",
        evidence_ids: coreEvidenceIds,
        missing_fields: [],
        explanation: `Verified transaction records show a purchase age of ${purchaseAgeDays} days, which falls within the ${refundWindowDays}-day standard refund window. The refund is approved based on authoritative policy and transaction evidence.`,
        key_inconsistency_or_gap:
          input.extraction.key_inconsistency_or_gap ||
          "No unresolved inconsistency; purchase satisfies standard refund window.",
      };
    }

    // Outside standard refund window -> check verified exception register
    const exceptionEvidenceIds = dedupeStrings([
      ...coreEvidenceIds,
      ...(exceptionStatusEntry ? [exceptionStatusEntry.source_id] : []),
    ]);

    // PRIORITY 2: Verified exception covers the request -> APPROVE
    if (exceptionStatus === "confirmed_extension") {
      const extensionCoversAge =
        exceptionExtensionDays === null
          ? true
          : purchaseAgeDays <= refundWindowDays + exceptionExtensionDays ||
            purchaseAgeDays <= exceptionExtensionDays;

      if (extensionCoversAge) {
        return {
          decision: "approve",
          reason_code: "VERIFIED_POLICY_EXCEPTION",
          evidence_ids: exceptionEvidenceIds,
          missing_fields: [],
          explanation: `Although the purchase age of ${purchaseAgeDays} days exceeds the ${refundWindowDays}-day standard refund window, the available exception register explicitly confirms a valid policy exception covering this request. The refund is approved based on verified policy and exception records.`,
          key_inconsistency_or_gap:
            input.extraction.key_inconsistency_or_gap ||
            "Standard window exceeded, but verified exception register confirms coverage.",
        };
      }

      return {
        decision: "reject",
        reason_code: "REFUND_WINDOW_EXCEEDED",
        evidence_ids: exceptionEvidenceIds,
        missing_fields: [],
        explanation: `Verified records show a purchase age of ${purchaseAgeDays} days, which exceeds both the ${refundWindowDays}-day standard refund window and the verified exception extension. Because the extended policy limit is exceeded, the request is rejected.`,
        key_inconsistency_or_gap: `Purchase age (${purchaseAgeDays} days) exceeds the extended refund window.`,
      };
    }

    // PRIORITY 4: Available exception register explicitly confirms no_extension -> REJECT
    if (exceptionStatus === "no_extension") {
      return {
        decision: "reject",
        reason_code: "REFUND_WINDOW_EXCEEDED",
        evidence_ids: exceptionEvidenceIds,
        missing_fields: [],
        explanation: `Verified records establish a purchase age of ${purchaseAgeDays} days, exceeding the ${refundWindowDays}-day standard refund window. The available exception register confirms no authorized extension exists, so the refund request is rejected.`,
        key_inconsistency_or_gap: `Purchase age (${purchaseAgeDays} days) exceeds the ${refundWindowDays}-day window and the available exception register confirms no_extension.`,
      };
    }

    // PRIORITY 3: Exception register is offline / unavailable / unknown -> REQUEST_INFO
    const hasOfflineExceptionOrSource =
      offlineRecords.length > 0 ||
      exceptionStatus === "unavailable" ||
      exceptionStatus === "unknown";

    if (hasOfflineExceptionOrSource) {
      return {
        decision: "request_info",
        reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
        evidence_ids: coreEvidenceIds,
        missing_fields: ["exception_register_verification"],
        explanation: `Verified records show a purchase age of ${purchaseAgeDays} days, which is beyond the ${refundWindowDays}-day standard refund window, but the required exception register is currently unavailable. The request cannot be rejected while the exception register is offline and requires verification once the source is restored.`,
        key_inconsistency_or_gap: `Purchase age (${purchaseAgeDays} days) exceeds the ${refundWindowDays}-day window, and exception register verification is unavailable because the source is offline.`,
      };
    }

    // Customer claimed an exception, but no exception register record was supplied at all
    if (customerClaimedException) {
      return {
        decision: "request_info",
        reason_code: "MISSING_REQUIRED_PROOF",
        evidence_ids: coreEvidenceIds,
        missing_fields: ["exception_register_verification"],
        explanation: `Verified records show a purchase age of ${purchaseAgeDays} days, exceeding the ${refundWindowDays}-day standard refund window, and the customer claims an authorized exception. Verification from the exception register is required before a final determination can be made.`,
        key_inconsistency_or_gap:
          "Customer claims an exception, but no exception register record is present to verify it.",
      };
    }

    // Outside standard refund window, no offline sources, no exception claimed -> REJECT
    return {
      decision: "reject",
      reason_code: "REFUND_WINDOW_EXCEEDED",
      evidence_ids: coreEvidenceIds,
      missing_fields: [],
      explanation: `Verified transaction records show a purchase age of ${purchaseAgeDays} days, which exceeds the ${refundWindowDays}-day standard refund window. With no verified exception covering the request, the refund is rejected.`,
      key_inconsistency_or_gap: `Purchase age (${purchaseAgeDays} days) exceeds the ${refundWindowDays}-day standard refund window.`,
    };
  }

  // -------------------------------------------------------------------------
  // FALLBACK WHEN NO APPLICABLE NORMALIZED POLICY RULE WAS EXTRACTED
  // -------------------------------------------------------------------------
  if (offlineRecords.length > 0) {
    return {
      decision: "request_info",
      reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
      evidence_ids: baseAvailableEvidenceIds,
      missing_fields: ["required_transaction_record"],
      explanation:
        "One or more required transaction records are currently offline, preventing deterministic verification of eligibility. Additional verification is required once the offline records become available.",
      key_inconsistency_or_gap:
        input.extraction.key_inconsistency_or_gap ||
        "Required transaction source is offline.",
    };
  }

  return {
    decision: "escalate",
    reason_code: "UNRESOLVED_CRITICAL_FACT",
    evidence_ids: baseAvailableEvidenceIds,
    missing_fields: [],
    explanation:
      "Verified records and policy rules do not contain sufficient normalized criteria to resolve this request deterministically. The case has been escalated for human policy review.",
    key_inconsistency_or_gap:
      input.extraction.key_inconsistency_or_gap ||
      "Insufficient verified policy criteria for deterministic resolution.",
  };
}

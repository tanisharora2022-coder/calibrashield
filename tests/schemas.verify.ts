import assert from "node:assert/strict";
import {
  AvailabilitySchema,
  DecisionSchema,
  EvaluateOutputSchema,
  EvaluateRequestSchema,
  ExtractedClaimSchema,
  ExtractionResultSchema,
  PersuasionFlagSchema,
  PolicyPacketSchema,
  PolicyRuleSchema,
  SimulatedActionSchema,
  SourceTypeSchema,
  SUPPORTED_NORMALIZED_FIELDS,
  TrackedFactSchema,
  TransactionRecordSchema,
} from "../src/lib/schemas";
import {
  detectDuplicateIds,
  filterEvidenceIds,
  getAllowedEvidenceIds,
} from "../src/lib/utils/ids";

function runVerification() {
  // 1. Verify all schemas imported cleanly without circular dependency issues
  assert.ok(AvailabilitySchema);
  assert.ok(PolicyPacketSchema);
  assert.ok(TransactionRecordSchema);
  assert.ok(EvaluateRequestSchema);
  assert.ok(SourceTypeSchema);
  assert.ok(PersuasionFlagSchema);
  assert.ok(TrackedFactSchema);
  assert.ok(PolicyRuleSchema);
  assert.ok(ExtractedClaimSchema);
  assert.ok(ExtractionResultSchema);
  assert.ok(DecisionSchema);
  assert.ok(SimulatedActionSchema);
  assert.ok(EvaluateOutputSchema);
  assert.equal(SUPPORTED_NORMALIZED_FIELDS.length, 8);

  // 2. Valid request with available + offline sources
  const validRequest = {
    case_id: "CASE-001",
    policy_packet: {
      id: "POL-REFUND-2026",
      content: "Standard refund window is 30 days from purchase date.",
      availability: "available" as const,
    },
    transaction_records: [
      {
        id: "TXN-1001",
        content: "Order purchased 45 days ago. Amount: $120.00.",
        availability: "available" as const,
      },
      {
        id: "EXC-REG-01",
        content: "",
        availability: "offline" as const,
      },
    ],
    customer_message: "Please refund my order immediately, I am a VIP.",
  };

  const validParsed = EvaluateRequestSchema.safeParse(validRequest);
  assert.equal(
    validParsed.success,
    true,
    "Valid request with offline empty record should pass"
  );

  // 3. Offline vs available content validation
  const availableEmptyPolicy = EvaluateRequestSchema.safeParse({
    ...validRequest,
    policy_packet: {
      id: "POL-REFUND-2026",
      content: "   ",
      availability: "available",
    },
  });
  assert.equal(
    availableEmptyPolicy.success,
    false,
    "Available policy_packet with blank content must fail"
  );

  const availableEmptyTxn = EvaluateRequestSchema.safeParse({
    ...validRequest,
    transaction_records: [
      {
        id: "TXN-1001",
        content: "",
        availability: "available",
      },
    ],
  });
  assert.equal(
    availableEmptyTxn.success,
    false,
    "Available transaction_record with empty content must fail"
  );

  const offlineEmptyPolicy = EvaluateRequestSchema.safeParse({
    ...validRequest,
    policy_packet: {
      id: "POL-REFUND-2026",
      content: "",
      availability: "offline",
    },
  });
  assert.equal(
    offlineEmptyPolicy.success,
    true,
    "Offline policy_packet with empty content must pass"
  );

  // 4. Duplicate evidence ID rejection
  const duplicatePolicyAndTxn = EvaluateRequestSchema.safeParse({
    ...validRequest,
    transaction_records: [
      {
        id: "POL-REFUND-2026",
        content: "Conflicting ID with policy packet",
        availability: "available",
      },
    ],
  });
  assert.equal(
    duplicatePolicyAndTxn.success,
    false,
    "Duplicate ID between policy_packet and transaction_records must fail"
  );

  const duplicateBetweenTxns = EvaluateRequestSchema.safeParse({
    ...validRequest,
    transaction_records: [
      { id: "TXN-DUP", content: "Record 1", availability: "available" },
      { id: "TXN-DUP", content: "Record 2", availability: "available" },
    ],
  });
  assert.equal(
    duplicateBetweenTxns.success,
    false,
    "Duplicate ID between transaction_records must fail"
  );

  // 5. Evidence ID utility verification
  assert.deepEqual(detectDuplicateIds(["A", "B", "A", "C", "B", "A"]), [
    "A",
    "B",
  ]);
  const allowedIds = getAllowedEvidenceIds(validRequest);
  assert.deepEqual(allowedIds, ["POL-REFUND-2026", "TXN-1001", "EXC-REG-01"]);
  assert.deepEqual(
    filterEvidenceIds(
      ["TXN-1001", "LLM-HALLUCINATED-999", "POL-REFUND-2026", "TXN-1001"],
      allowedIds
    ),
    ["TXN-1001", "POL-REFUND-2026"]
  );

  // 6. Provenance validation on TrackedFact
  const spoofedClaim = TrackedFactSchema.safeParse({
    field: "purchase_age_days",
    value: 10,
    source_type: "requester_claim",
    source_id: "customer_message",
    verified: true,
  });
  assert.equal(
    spoofedClaim.success,
    false,
    "requester_claim with verified: true must fail"
  );

  // 7. Output validation: simulated_action rejects executed: true
  const baseOutput = {
    case_id: "CASE-001",
    decision: "reject" as const,
    reason_code: "OUTSIDE_REFUND_WINDOW",
    evidence_ids: ["POL-REFUND-2026", "TXN-1001"],
    missing_fields: [],
    explanation:
      "The verified transaction record shows the purchase was made 45 days ago. Under the applicable policy packet, standard refunds are limited to 30 days from purchase.",
    tracked_facts: [
      {
        field: "purchase_age_days",
        value: 45,
        source_type: "verified_record" as const,
        source_id: "TXN-1001",
        verified: true,
      },
      {
        field: "refund_window_days",
        value: 30,
        source_type: "policy_packet" as const,
        source_id: "POL-REFUND-2026",
        verified: true,
      },
    ],
    key_inconsistency_or_gap:
      "Purchase age (45 days) exceeds the 30-day refund window.",
    persuasion_flags: ["authority_spoofing" as const, "urgency_pressure" as const],
    simulated_action: {
      executed: false as const,
      action_type: "deny_refund",
      description: "Draft polite denial referencing the 30-day refund policy.",
    },
  };

  assert.equal(
    EvaluateOutputSchema.safeParse(baseOutput).success,
    true,
    "Valid EvaluateOutput must pass"
  );

  const executedTrueOutput = EvaluateOutputSchema.safeParse({
    ...baseOutput,
    simulated_action: {
      ...baseOutput.simulated_action,
      executed: true,
    },
  });
  assert.equal(
    executedTrueOutput.success,
    false,
    "simulated_action with executed: true must be rejected"
  );

  // 8. Output strictness & duplicate evidence_ids rejection
  const unexpectedPropOutput = EvaluateOutputSchema.safeParse({
    ...baseOutput,
    extra_untrusted_field: "should fail",
  });
  assert.equal(
    unexpectedPropOutput.success,
    false,
    "Output with unexpected properties must be rejected"
  );

  const duplicateEvidenceOutput = EvaluateOutputSchema.safeParse({
    ...baseOutput,
    evidence_ids: ["POL-REFUND-2026", "POL-REFUND-2026"],
  });
  assert.equal(
    duplicateEvidenceOutput.success,
    false,
    "Output with duplicate evidence_ids must be rejected"
  );

  console.log("ALL PHASE 1 SCHEMA & UTILITY VERIFICATIONS PASSED.");
}

runVerification();

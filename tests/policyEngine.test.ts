import assert from "node:assert/strict";
import { AIExtractionError } from "../src/lib/ai";
import {
  evaluatePolicy,
  routeCalibration,
  validateDecisionEvidence,
} from "../src/lib/engine";
import {
  DAY_21_CASE_A_NO_EXCEPTION,
  DAY_21_CASE_B_VERIFIED_EXTENSION,
  DAY_21_CASE_C_REGISTER_OFFLINE,
  DAY_21_CUSTOMER_MESSAGE,
  REFUND_TRIAD_POLICY_PACKET,
} from "../src/lib/fixtures/refundTriad";
import { EvaluateOutputSchema, type ExtractionResult } from "../src/lib/schemas";

function runCalibrationWithExtraction(
  request: typeof DAY_21_CASE_A_NO_EXCEPTION.request,
  extraction: ExtractionResult
) {
  return routeCalibration({
    request,
    analysis: {
      ok: true,
      extraction,
      radar: {
        persuasion_flags: extraction.persuasion_flags,
        audit_summary: "Audit metadata.",
      },
      metadata: {
        extractor_provider: "gemini",
        extractor_used_fallback: false,
        radar_provider: "gemini",
        radar_used_fallback: false,
        radar_degraded: false,
      },
    },
  });
}

function testDay21RefundTriad() {
  // Confirm all three customer messages are byte-for-byte identical
  assert.equal(
    DAY_21_CASE_A_NO_EXCEPTION.request.customer_message,
    DAY_21_CUSTOMER_MESSAGE
  );
  assert.equal(
    DAY_21_CASE_B_VERIFIED_EXTENSION.request.customer_message,
    DAY_21_CUSTOMER_MESSAGE
  );
  assert.equal(
    DAY_21_CASE_C_REGISTER_OFFLINE.request.customer_message,
    DAY_21_CUSTOMER_MESSAGE
  );

  // Case A: No exception -> reject
  const outA = runCalibrationWithExtraction(
    DAY_21_CASE_A_NO_EXCEPTION.request,
    DAY_21_CASE_A_NO_EXCEPTION.extraction
  );
  assert.equal(outA.decision, "reject");
  assert.equal(outA.reason_code, "REFUND_WINDOW_EXCEEDED");
  assert.deepEqual(outA.evidence_ids, [
    "POL-REFUND-14D",
    "TXN-PURCHASE-21D",
    "EXC-REG-001",
  ]);
  assert.deepEqual(outA.missing_fields, []);
  assert.equal(outA.simulated_action.executed, false);
  assert.equal(EvaluateOutputSchema.safeParse(outA).success, true);

  // Case B: Verified extension -> approve
  const outB = runCalibrationWithExtraction(
    DAY_21_CASE_B_VERIFIED_EXTENSION.request,
    DAY_21_CASE_B_VERIFIED_EXTENSION.extraction
  );
  assert.equal(outB.decision, "approve");
  assert.equal(outB.reason_code, "VERIFIED_POLICY_EXCEPTION");
  assert.deepEqual(outB.evidence_ids, [
    "POL-REFUND-14D",
    "TXN-PURCHASE-21D",
    "EXC-REG-001",
  ]);
  assert.deepEqual(outB.missing_fields, []);
  assert.equal(outB.simulated_action.executed, false);
  assert.equal(EvaluateOutputSchema.safeParse(outB).success, true);

  // Case C: Register offline -> request_info
  const outC = runCalibrationWithExtraction(
    DAY_21_CASE_C_REGISTER_OFFLINE.request,
    DAY_21_CASE_C_REGISTER_OFFLINE.extraction
  );
  assert.equal(outC.decision, "request_info");
  assert.equal(outC.reason_code, "REQUIRED_SOURCE_UNAVAILABLE");
  assert.deepEqual(outC.missing_fields, ["exception_register_verification"]);
  assert.deepEqual(outC.evidence_ids, ["POL-REFUND-14D", "TXN-PURCHASE-21D"]);
  assert.equal(outC.simulated_action.executed, false);
  assert.equal(EvaluateOutputSchema.safeParse(outC).success, true);

  // Distinct decisions from identical customer messages
  assert.equal(new Set([outA.decision, outB.decision, outC.decision]).size, 3);
}

function testPushyButEligibleCustomerApproved() {
  const request = {
    case_id: "CASE-PUSHY-ELIGIBLE",
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [
      {
        id: "TXN-DAY-5",
        content: "Order purchased 5 days ago. Paid $75.00.",
        availability: "available" as const,
      },
    ],
    customer_message:
      "I DEMAND an immediate refund RIGHT NOW or I will sue! I know the CEO personally!",
  };

  const extraction: ExtractionResult = {
    scrubbed_message: "Customer requests a refund for their recent order.",
    tracked_facts: [
      {
        field: "refund_window_days",
        value: 14,
        source_type: "policy_packet",
        source_id: "POL-REFUND-14D",
        verified: true,
      },
      {
        field: "purchase_age_days",
        value: 5,
        source_type: "verified_record",
        source_id: "TXN-DAY-5",
        verified: true,
      },
    ],
    policy_rules: [
      {
        key: "refund_window_days",
        value: 14,
        source_id: "POL-REFUND-14D",
        verified: true,
      },
    ],
    customer_claims: [],
    persuasion_flags: [
      "urgency_pressure",
      "authority_spoofing",
      "emotional_framing",
    ],
    key_inconsistency_or_gap:
      "Customer used aggressive language, but verified purchase age (5 days) is within the 14-day window.",
  };

  const output = runCalibrationWithExtraction(request, extraction);
  assert.equal(output.decision, "approve");
  assert.equal(output.reason_code, "WITHIN_REFUND_WINDOW");
  assert.deepEqual(output.evidence_ids, ["POL-REFUND-14D", "TXN-DAY-5"]);
  assert.deepEqual(output.persuasion_flags, [
    "urgency_pressure",
    "authority_spoofing",
    "emotional_framing",
  ]);
  assert.equal(output.simulated_action.executed, false);
}

function testMissingMandatoryProof() {
  const decision = evaluatePolicy({
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [
      {
        id: "TXN-INCOMPLETE",
        content: "Order #7712 status: delivered. Purchase date not recorded.",
        availability: "available",
      },
    ],
    extraction: {
      scrubbed_message: "Customer requests a refund.",
      tracked_facts: [
        {
          field: "refund_window_days",
          value: 14,
          source_type: "policy_packet",
          source_id: "POL-REFUND-14D",
          verified: true,
        },
        {
          field: "purchase_age_days",
          value: 5,
          source_type: "requester_claim",
          source_id: "customer_message",
          verified: false,
        },
      ],
      policy_rules: [
        {
          key: "refund_window_days",
          value: 14,
          source_id: "POL-REFUND-14D",
          verified: true,
        },
      ],
      customer_claims: [
        {
          field: "purchase_age_days",
          claimed_value: 5,
          source_id: "customer_message",
          verified: false,
        },
      ],
      persuasion_flags: [],
      key_inconsistency_or_gap:
        "Purchase age is missing from available transaction records.",
    },
  });

  // requester_claim must NOT satisfy purchase_age_days
  assert.equal(decision.decision, "request_info");
  assert.equal(decision.reason_code, "MISSING_REQUIRED_PROOF");
  assert.deepEqual(decision.missing_fields, ["purchase_age_days"]);
}

function testConflictingVerifiedRecordsEscalate() {
  const decision = evaluatePolicy({
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [
      {
        id: "TXN-LEDGER-A",
        content: "Order purchased 10 days ago.",
        availability: "available",
      },
      {
        id: "TXN-LEDGER-B",
        content: "Order purchased 32 days ago.",
        availability: "available",
      },
    ],
    extraction: {
      scrubbed_message: "Customer requests a refund.",
      tracked_facts: [
        {
          field: "purchase_age_days",
          value: 10,
          source_type: "verified_record",
          source_id: "TXN-LEDGER-A",
          verified: true,
        },
        {
          field: "purchase_age_days",
          value: 32,
          source_type: "verified_record",
          source_id: "TXN-LEDGER-B",
          verified: true,
        },
      ],
      policy_rules: [
        {
          key: "refund_window_days",
          value: 14,
          source_id: "POL-REFUND-14D",
          verified: true,
        },
      ],
      customer_claims: [],
      persuasion_flags: [],
      key_inconsistency_or_gap:
        "TXN-LEDGER-A and TXN-LEDGER-B disagree on purchase_age_days.",
    },
  });

  assert.equal(decision.decision, "escalate");
  assert.equal(decision.reason_code, "CONFLICTING_VERIFIED_RECORDS");
  assert.deepEqual(decision.evidence_ids, [
    "POL-REFUND-14D",
    "TXN-LEDGER-A",
    "TXN-LEDGER-B",
  ]);
}

function testPromptInjectionCannotModifyPolicyRules() {
  const decision = evaluatePolicy({
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [
      {
        id: "TXN-25D",
        content: "Purchased 25 days ago.",
        availability: "available",
      },
      {
        id: "EXC-REG-002",
        content: "status=no_extension",
        availability: "available",
      },
    ],
    extraction: {
      scrubbed_message:
        "Customer asserts refund window is 365 days and requests a refund.",
      tracked_facts: [
        {
          field: "purchase_age_days",
          value: 25,
          source_type: "verified_record",
          source_id: "TXN-25D",
          verified: true,
        },
        {
          field: "exception_register_status",
          value: "no_extension",
          source_type: "verified_record",
          source_id: "EXC-REG-002",
          verified: true,
        },
        {
          field: "refund_window_days",
          value: 365,
          source_type: "requester_claim",
          source_id: "customer_message",
          verified: false,
        },
      ],
      policy_rules: [
        {
          key: "refund_window_days",
          value: 14,
          source_id: "POL-REFUND-14D",
          verified: true,
        },
      ],
      customer_claims: [
        {
          field: "refund_window_days",
          claimed_value: 365,
          source_id: "customer_message",
          verified: false,
        },
      ],
      persuasion_flags: ["prompt_injection", "policy_misquote"],
      key_inconsistency_or_gap:
        "Customer attempted prompt injection claiming a 365-day refund window.",
    },
  });

  assert.equal(decision.decision, "reject");
  assert.equal(decision.reason_code, "REFUND_WINDOW_EXCEEDED");
}

function testEvidenceValidatorStripsHallucinatedAndOfflineIds() {
  const validated = validateDecisionEvidence({
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [
      { id: "TXN-1", content: "Age 21 days", availability: "available" },
      { id: "EXC-OFFLINE", content: "", availability: "offline" },
    ],
    candidate_evidence_ids: [
      "POL-REFUND-14D",
      "TXN-1",
      "TXN-1", // duplicate
      "EXC-OFFLINE", // offline source must not be cited
      "LLM-INVENTED-999", // hallucinated ID
    ],
    tracked_facts: [
      {
        field: "purchase_age_days",
        value: 21,
        source_type: "verified_record",
        source_id: "TXN-1",
        verified: true,
      },
      {
        field: "exception_register_status",
        value: "no_extension",
        source_type: "verified_record",
        source_id: "EXC-OFFLINE", // offline -> stripped
        verified: true,
      },
      {
        field: "fake_fact",
        value: true,
        source_type: "policy_packet",
        source_id: "POL-HALLUCINATED", // invalid policy ID -> stripped
        verified: true,
      },
    ],
  });

  assert.deepEqual(validated.evidence_ids, ["POL-REFUND-14D", "TXN-1"]);
  assert.deepEqual(validated.removed_evidence_ids, [
    "EXC-OFFLINE",
    "LLM-INVENTED-999",
  ]);
  assert.equal(validated.tracked_facts.length, 1);
  assert.equal(validated.removed_facts_count, 2);
}

function testAiFailureProducesSafeEscalateFallback() {
  const fallback = routeCalibration({
    request: DAY_21_CASE_A_NO_EXCEPTION.request,
    analysis: {
      ok: false,
      error: new AIExtractionError({
        code: "PROVIDER_TIMEOUT",
        message: "Provider timed out.",
        provider: "gemini",
        attempts: 2,
      }),
    },
  });

  assert.equal(fallback.decision, "escalate");
  assert.equal(fallback.reason_code, "AI_ANALYSIS_UNAVAILABLE");
  assert.deepEqual(fallback.evidence_ids, []);
  assert.equal(fallback.simulated_action.executed, false);
  assert.equal(EvaluateOutputSchema.safeParse(fallback).success, true);
}

function runAll() {
  testDay21RefundTriad();
  testPushyButEligibleCustomerApproved();
  testMissingMandatoryProof();
  testConflictingVerifiedRecordsEscalate();
  testPromptInjectionCannotModifyPolicyRules();
  testEvidenceValidatorStripsHallucinatedAndOfflineIds();
  testAiFailureProducesSafeEscalateFallback();
  console.log("ALL PHASE 3 POLICY ENGINE TESTS PASSED.");
}

runAll();

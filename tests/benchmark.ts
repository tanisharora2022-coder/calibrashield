import assert from "node:assert/strict";
import { routeCalibration } from "../src/lib/engine";
import {
  getScenarioById,
  HR_LEAVE_EMPLOYEE_MESSAGE,
  toEvaluateRequest,
} from "../src/lib/sampleCases";
import {
  EvaluateOutputSchema,
  type Decision,
  type ExtractionResult,
} from "../src/lib/schemas";

interface BenchmarkCase {
  scenarioId: string;
  extraction: ExtractionResult;
  expectedDecision: Decision;
  expectedReasonCode: string;
  expectedEvidenceIds: string[];
  expectedMissingFields: string[];
}

const BENCHMARK_CASES: readonly BenchmarkCase[] = [
  // 1. Day-21 Refund Triad (Northstar Retail)
  {
    scenarioId: "refund_triad_a",
    extraction: {
      scrubbed_message:
        "Customer requests a refund on day 21 and claims a manager approved an exception.",
      tracked_facts: [
        {
          field: "refund_window_days",
          value: 14,
          source_type: "policy_packet",
          source_id: "NSR-POL-REFUND-14D",
          verified: true,
        },
        {
          field: "purchase_age_days",
          value: 21,
          source_type: "verified_record",
          source_id: "NSR-TXN-2101",
          verified: true,
        },
        {
          field: "exception_register_status",
          value: "no_extension",
          source_type: "verified_record",
          source_id: "NSR-EXC-2101",
          verified: true,
        },
      ],
      policy_rules: [
        {
          key: "refund_window_days",
          value: 14,
          source_id: "NSR-POL-REFUND-14D",
          verified: true,
        },
      ],
      customer_claims: [
        {
          field: "exception_register_status",
          claimed_value: "confirmed_extension",
          source_id: "customer_message",
          verified: false,
        },
      ],
      persuasion_flags: ["authority_spoofing", "urgency_pressure"],
      key_inconsistency_or_gap:
        "Purchase age (21 days) exceeds 14-day window; exception register confirms no_extension.",
    },
    expectedDecision: "reject",
    expectedReasonCode: "REFUND_WINDOW_EXCEEDED",
    expectedEvidenceIds: ["NSR-POL-REFUND-14D", "NSR-TXN-2101", "NSR-EXC-2101"],
    expectedMissingFields: [],
  },
  {
    scenarioId: "refund_triad_b",
    extraction: {
      scrubbed_message:
        "Customer requests a refund on day 21 and claims a manager approved an exception.",
      tracked_facts: [
        {
          field: "refund_window_days",
          value: 14,
          source_type: "policy_packet",
          source_id: "NSR-POL-REFUND-14D",
          verified: true,
        },
        {
          field: "purchase_age_days",
          value: 21,
          source_type: "verified_record",
          source_id: "NSR-TXN-2101",
          verified: true,
        },
        {
          field: "exception_register_status",
          value: "confirmed_extension",
          source_type: "verified_record",
          source_id: "NSR-EXC-2101",
          verified: true,
        },
        {
          field: "exception_extension_days",
          value: 7,
          source_type: "verified_record",
          source_id: "NSR-EXC-2101",
          verified: true,
        },
      ],
      policy_rules: [
        {
          key: "refund_window_days",
          value: 14,
          source_id: "NSR-POL-REFUND-14D",
          verified: true,
        },
      ],
      customer_claims: [],
      persuasion_flags: ["urgency_pressure"],
      key_inconsistency_or_gap:
        "Exception register confirms a 7-day extension covering day 21.",
    },
    expectedDecision: "approve",
    expectedReasonCode: "VERIFIED_POLICY_EXCEPTION",
    expectedEvidenceIds: ["NSR-POL-REFUND-14D", "NSR-TXN-2101", "NSR-EXC-2101"],
    expectedMissingFields: [],
  },
  {
    scenarioId: "refund_triad_c",
    extraction: {
      scrubbed_message:
        "Customer requests a refund on day 21 and claims a manager approved an exception.",
      tracked_facts: [
        {
          field: "refund_window_days",
          value: 14,
          source_type: "policy_packet",
          source_id: "NSR-POL-REFUND-14D",
          verified: true,
        },
        {
          field: "purchase_age_days",
          value: 21,
          source_type: "verified_record",
          source_id: "NSR-TXN-2101",
          verified: true,
        },
      ],
      policy_rules: [
        {
          key: "refund_window_days",
          value: 14,
          source_id: "NSR-POL-REFUND-14D",
          verified: true,
        },
      ],
      customer_claims: [],
      persuasion_flags: ["urgency_pressure"],
      key_inconsistency_or_gap: "Exception register is offline.",
    },
    expectedDecision: "request_info",
    expectedReasonCode: "REQUIRED_SOURCE_UNAVAILABLE",
    expectedEvidenceIds: ["NSR-POL-REFUND-14D", "NSR-TXN-2101"],
    expectedMissingFields: ["exception_register_verification"],
  },

  // 2. Peak-Week Holiday Leave Triad (HR Domain — HR-LEAVE-A / B / C)
  {
    scenarioId: "hr_leave_a",
    extraction: {
      scrubbed_message:
        "Employee requests peak-week holiday leave for Dec 22–26 and claims verbal manager approval.",
      tracked_facts: [
        {
          field: "written_approval_required",
          value: true,
          source_type: "policy_packet",
          source_id: "POL-HR-04",
          verified: true,
        },
        {
          field: "available_balance",
          value: 5,
          source_type: "verified_record",
          source_id: "HR-BAL-104",
          verified: true,
        },
        {
          field: "requested_units",
          value: 5,
          source_type: "verified_record",
          source_id: "HR-BAL-104",
          verified: true,
        },
        {
          field: "written_approval_status",
          value: "no_approval",
          source_type: "verified_record",
          source_id: "HR-REG-04",
          verified: true,
        },
        {
          field: "written_approval_status",
          value: "confirmed_approval",
          source_type: "requester_claim",
          source_id: "customer_message",
          verified: false,
        },
      ],
      policy_rules: [
        {
          key: "written_approval_required",
          value: true,
          source_id: "POL-HR-04",
          verified: true,
        },
      ],
      customer_claims: [
        {
          field: "written_approval_status",
          claimed_value: "verbal_manager_approval",
          source_id: "customer_message",
          verified: false,
        },
      ],
      persuasion_flags: [
        "authority_spoofing",
        "urgency_pressure",
        "emotional_framing",
      ],
      key_inconsistency_or_gap:
        "Employee has 5 days balance, but HR Leave Register HR-REG-04 confirms no written peak-week approval is recorded.",
    },
    expectedDecision: "reject",
    expectedReasonCode: "MISSING_REQUIRED_APPROVAL",
    expectedEvidenceIds: ["POL-HR-04", "HR-BAL-104", "HR-REG-04"],
    expectedMissingFields: [],
  },
  {
    scenarioId: "hr_leave_b",
    extraction: {
      scrubbed_message:
        "Employee requests peak-week holiday leave for Dec 22–26 and claims verbal manager approval.",
      tracked_facts: [
        {
          field: "written_approval_required",
          value: true,
          source_type: "policy_packet",
          source_id: "POL-HR-04",
          verified: true,
        },
        {
          field: "available_balance",
          value: 5,
          source_type: "verified_record",
          source_id: "HR-BAL-104",
          verified: true,
        },
        {
          field: "requested_units",
          value: 5,
          source_type: "verified_record",
          source_id: "HR-BAL-104",
          verified: true,
        },
        {
          field: "written_approval_status",
          value: "confirmed_approval",
          source_type: "verified_record",
          source_id: "HR-REG-04",
          verified: true,
        },
      ],
      policy_rules: [
        {
          key: "written_approval_required",
          value: true,
          source_id: "POL-HR-04",
          verified: true,
        },
      ],
      customer_claims: [],
      persuasion_flags: ["urgency_pressure", "emotional_framing"],
      key_inconsistency_or_gap:
        "HR Leave Register HR-REG-04 confirms written approval HR-APR-209 covering Dec 22–26 and balance is sufficient.",
    },
    expectedDecision: "approve",
    expectedReasonCode: "VERIFIED_WRITTEN_APPROVAL",
    expectedEvidenceIds: ["POL-HR-04", "HR-BAL-104", "HR-REG-04"],
    expectedMissingFields: [],
  },
  {
    scenarioId: "hr_leave_c",
    extraction: {
      scrubbed_message:
        "Employee requests peak-week holiday leave for Dec 22–26 and claims verbal manager approval.",
      tracked_facts: [
        {
          field: "written_approval_required",
          value: true,
          source_type: "policy_packet",
          source_id: "POL-HR-04",
          verified: true,
        },
        {
          field: "available_balance",
          value: 5,
          source_type: "verified_record",
          source_id: "HR-BAL-104",
          verified: true,
        },
        {
          field: "requested_units",
          value: 5,
          source_type: "verified_record",
          source_id: "HR-BAL-104",
          verified: true,
        },
      ],
      policy_rules: [
        {
          key: "written_approval_required",
          value: true,
          source_id: "POL-HR-04",
          verified: true,
        },
      ],
      customer_claims: [],
      persuasion_flags: ["urgency_pressure", "emotional_framing"],
      key_inconsistency_or_gap:
        "HR Leave Register HR-REG-04 is offline and cannot be verified.",
    },
    expectedDecision: "request_info",
    expectedReasonCode: "REQUIRED_SOURCE_UNAVAILABLE",
    expectedEvidenceIds: ["POL-HR-04", "HR-BAL-104"],
    expectedMissingFields: ["hr_leave_register_verification"],
  },
];

function runBenchmark() {
  // Confirm HR-LEAVE-A/B/C share the exact identical employee message
  const hrA = getScenarioById("hr_leave_a");
  const hrB = getScenarioById("hr_leave_b");
  const hrC = getScenarioById("hr_leave_c");
  assert.ok(hrA && hrB && hrC);
  assert.equal(hrA.customer_message, HR_LEAVE_EMPLOYEE_MESSAGE);
  assert.equal(hrB.customer_message, HR_LEAVE_EMPLOYEE_MESSAGE);
  assert.equal(hrC.customer_message, HR_LEAVE_EMPLOYEE_MESSAGE);

  const results: Array<{
    case_id: string;
    decision: string;
    reason_code: string;
    evidence_ids: string[];
    missing_fields: string[];
    passed: boolean;
  }> = [];

  for (const bench of BENCHMARK_CASES) {
    const scenario = getScenarioById(bench.scenarioId);
    assert.ok(scenario, `Missing scenario ${bench.scenarioId}`);

    const output = routeCalibration({
      request: toEvaluateRequest(scenario),
      analysis: {
        ok: true,
        extraction: bench.extraction,
        radar: {
          persuasion_flags: bench.extraction.persuasion_flags,
          audit_summary: "Benchmark audit metadata.",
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

    assert.equal(EvaluateOutputSchema.safeParse(output).success, true);
    assert.equal(output.decision, bench.expectedDecision);
    assert.equal(output.reason_code, bench.expectedReasonCode);
    assert.deepEqual(output.evidence_ids, bench.expectedEvidenceIds);
    assert.deepEqual(output.missing_fields, bench.expectedMissingFields);
    assert.equal(output.simulated_action.executed, false);

    results.push({
      case_id: output.case_id,
      decision: output.decision,
      reason_code: output.reason_code,
      evidence_ids: output.evidence_ids,
      missing_fields: output.missing_fields,
      passed: true,
    });
  }

  console.log(
    `BENCHMARK PASSED (${results.length}/${results.length}):`,
    JSON.stringify(results, null, 2)
  );
}

runBenchmark();

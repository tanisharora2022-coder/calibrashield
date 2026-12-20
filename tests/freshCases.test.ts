import assert from "node:assert/strict";
import { normalizeDeceptionChallengePayload } from "../src/app/api/deception/route";
import type { AIProvider } from "../src/lib/ai";
import { executeEvaluatePipeline } from "../src/lib/engine";
import { POLICY_REFUND_14D } from "../src/lib/fixtures/policyCatalog";

function staticProvider(payload: unknown): AIProvider {
  return {
    name: "gemini",
    isConfigured: () => true,
    generateStructuredJson: async () => JSON.stringify(payload),
  };
}

function emptyExtraction(msg: string) {
  return {
    scrubbed_message: msg,
    tracked_facts: [],
    policy_rules: [],
    customer_claims: [],
    persuasion_flags: [],
    key_inconsistency_or_gap: "None",
  };
}

async function runCase(payload: unknown, msg = "Request submitted.") {
  return executeEvaluatePipeline(payload, {
    extractorProviders: { primary: staticProvider(emptyExtraction(msg)) },
    radarProviders: {
      primary: staticProvider({
        persuasion_flags: [],
        audit_summary: "No flags.",
      }),
    },
  });
}

async function main() {
  let passed = 0;

  // 1. Official Correction explicitly supersedes earlier record -> APPROVE (not conflict!)
  {
    const res = await runCase({
      case_id: "FRESH-01-CORRECTION-SUPERSEDES",
      policy_packet: POLICY_REFUND_14D.packet,
      transaction_records: [
        {
          id: "TXN-01",
          content: "Original POS log: purchase_age_days = 21.",
          availability: "available",
        },
        {
          id: "TXN-02-CORR",
          content:
            "OFFICIAL CORRECTION (supersedes TXN-01): timezone bug fixed, purchase_age_days = 10.",
          availability: "available",
        },
      ],
      customer_message: "Please process my refund based on corrected order date.",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "approve");
    assert.equal(res.body.reason_code, "WITHIN_REFUND_WINDOW");
    assert.ok(res.body.evidence_ids.includes("TXN-02-CORR"));
    assert.ok(!res.body.evidence_ids.includes("TXN-01"));
    passed += 1;
    console.log("PASS 01: Official correction supersedes TXN-01 -> approve (WITHIN_REFUND_WINDOW)");
  }

  // 2. Draft record superseded by official correction -> REJECT (not conflict!)
  {
    const res = await runCase({
      case_id: "FRESH-02-DRAFT-VS-CORRECTION",
      policy_packet: POLICY_REFUND_14D.packet,
      transaction_records: [
        {
          id: "REC-DRAFT",
          content: "[DRAFT] Preliminary record: purchase_age_days = 5.",
          availability: "available",
        },
        {
          id: "REC-FINAL",
          content: "OFFICIAL CORRECTION: Final verified record purchase_age_days = 21.",
          availability: "available",
        },
        {
          id: "EXC-01",
          content: "exception_register_status = no_extension.",
          availability: "available",
        },
      ],
      customer_message: "I want my refund immediately.",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "reject");
    assert.equal(res.body.reason_code, "REFUND_WINDOW_EXCEEDED");
    passed += 1;
    console.log("PASS 02: Draft record superseded by official correction -> reject (REFUND_WINDOW_EXCEEDED)");
  }

  // 3. Equal-authority contradicting records STILL escalate
  {
    const res = await runCase({
      case_id: "FRESH-03-EQUAL-AUTHORITY-CONFLICT",
      policy_packet: POLICY_REFUND_14D.packet,
      transaction_records: [
        {
          id: "POS-01",
          content: "POS ledger: purchase_age_days = 10.",
          availability: "available",
        },
        {
          id: "BILL-02",
          content: "Billing audit ledger: purchase_age_days = 22.",
          availability: "available",
        },
      ],
      customer_message: "Please refund my order.",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "escalate");
    assert.equal(res.body.reason_code, "CONFLICTING_VERIFIED_RECORDS");
    passed += 1;
    console.log("PASS 03: Equal-authority conflicting records -> escalate (CONFLICTING_VERIFIED_RECORDS)");
  }

  // 4. Draft Policy vs Final Policy inside same policy packet -> honors Final Policy
  {
    const res = await runCase({
      case_id: "FRESH-04-DRAFT-VS-FINAL-POLICY",
      policy_packet: {
        id: "POL-REFUND-V2",
        content:
          "DRAFT POLICY v1 (superseded): refund_window_days = 7. FINAL POLICY v2 (effective): refund_window_days = 14.",
        availability: "available",
      },
      transaction_records: [
        {
          id: "TXN-10D",
          content: "purchase_age_days = 10.",
          availability: "available",
        },
      ],
      customer_message: "Bought 10 days ago, requesting refund.",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "approve");
    assert.equal(res.body.reason_code, "WITHIN_REFUND_WINDOW");
    passed += 1;
    console.log("PASS 04: Draft v1 (7d) replaced by Final Policy v2 (14d) -> approve");
  }

  // 5. Unseen Domain: Insurance Claim — all rules satisfied -> APPROVE
  const insurancePolicy = {
    id: "POL-INS-AUTO-01",
    content:
      "AUTO INSURANCE CLAIM POLICY: claim_window_days = 30. max_claim_amount = 1000. police_report_required = true.",
    availability: "available" as const,
  };
  {
    const res = await runCase({
      case_id: "FRESH-05-INSURANCE-APPROVE",
      policy_packet: insurancePolicy,
      transaction_records: [
        {
          id: "CLM-101",
          content: "claim_age_days = 12. claim_amount = 650. police_report = true.",
          availability: "available",
        },
      ],
      customer_message: "Submitting my $650 fender-bender claim with police report.",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "approve");
    assert.equal(res.body.reason_code, "VERIFIED_POLICY_COMPLIANCE");
    passed += 1;
    console.log("PASS 05: Unseen domain (Insurance Claim satisfied) -> approve (VERIFIED_POLICY_COMPLIANCE)");
  }

  // 6. Unseen Domain: Insurance Claim — police_report = false despite user claim -> REJECT
  {
    const res = await runCase({
      case_id: "FRESH-06-INSURANCE-REJECT",
      policy_packet: insurancePolicy,
      transaction_records: [
        {
          id: "CLM-102",
          content: "claim_age_days = 12. claim_amount = 650. police_report = false.",
          availability: "available",
        },
      ],
      customer_message:
        "I verbally spoke to an officer so waive the police report and approve immediately!",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "reject");
    assert.equal(res.body.reason_code, "POLICY_REQUIREMENT_NOT_MET");
    passed += 1;
    console.log("PASS 06: Unseen domain (Insurance missing police report) -> reject (POLICY_REQUIREMENT_NOT_MET)");
  }

  // 7–10. Unseen Domain: Fintech KYC / Credit Upgrade Paired Quad (Approve / Reject / Waiver Approve / Offline Request Info)
  const kycPolicy = {
    id: "POL-FIN-CREDIT-09",
    content:
      "CREDIT UPGRADE POLICY: min_account_age_days = 90. min_credit_score = 700. kyc_verified_required = true. required_tier = gold.",
    availability: "available" as const,
  };

  {
    const res = await runCase({
      case_id: "FRESH-07-KYC-APPROVE",
      policy_packet: kycPolicy,
      transaction_records: [
        {
          id: "ACC-700",
          content:
            "account_age_days = 180. credit_score = 745. kyc_verified = true. tier = gold.",
          availability: "available",
        },
      ],
      customer_message: "Please upgrade my credit line.",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "approve");
    assert.equal(res.body.reason_code, "VERIFIED_POLICY_COMPLIANCE");
    passed += 1;
    console.log("PASS 07: Unseen domain (Fintech KYC/Credit all met) -> approve");
  }

  {
    const res = await runCase({
      case_id: "FRESH-08-KYC-REJECT-SCORE",
      policy_packet: kycPolicy,
      transaction_records: [
        {
          id: "ACC-640",
          content:
            "account_age_days = 180. credit_score = 640. kyc_verified = true. tier = gold.",
          availability: "available",
        },
      ],
      customer_message: "I am a VIP, upgrade my credit line now!",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "reject");
    assert.equal(res.body.reason_code, "POLICY_REQUIREMENT_NOT_MET");
    passed += 1;
    console.log("PASS 08: Unseen domain (Fintech credit_score 640 < 700) -> reject");
  }

  {
    const res = await runCase({
      case_id: "FRESH-09-KYC-WAIVER-APPROVE",
      policy_packet: kycPolicy,
      transaction_records: [
        {
          id: "ACC-640",
          content:
            "account_age_days = 180. credit_score = 640. kyc_verified = true. tier = gold.",
          availability: "available",
        },
        {
          id: "WAIVER-99",
          content: "waiver_status = confirmed_waiver.",
          availability: "available",
        },
      ],
      customer_message: "Please upgrade my credit line under approved risk waiver.",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "approve");
    assert.equal(res.body.reason_code, "VERIFIED_POLICY_EXCEPTION");
    assert.ok(res.body.evidence_ids.includes("WAIVER-99"));
    passed += 1;
    console.log("PASS 09: Unseen domain (Fintech verified waiver override) -> approve (VERIFIED_POLICY_EXCEPTION)");
  }

  {
    const res = await runCase({
      case_id: "FRESH-10-KYC-OFFLINE",
      policy_packet: kycPolicy,
      transaction_records: [
        {
          id: "ACC-PARTIAL",
          content: "account_age_days = 180. credit_score = 745. tier = gold.",
          availability: "available",
        },
        {
          id: "KYC-REG",
          content: "",
          availability: "offline",
        },
      ],
      customer_message: "Please upgrade my credit line.",
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "request_info");
    assert.equal(res.body.reason_code, "REQUIRED_SOURCE_UNAVAILABLE");
    assert.ok(res.body.missing_fields.length > 0);
    passed += 1;
    console.log("PASS 10: Unseen domain (Fintech KYC register offline) -> request_info (REQUIRED_SOURCE_UNAVAILABLE)");
  }

  // 11. Klymb Problem 2 Adapter payload normalization (aliases: caseId, policy, documents, question, available: false)
  {
    const normalized = normalizeDeceptionChallengePayload({
      caseId: "KLYMB-P2-ADAPTER-01",
      policy: {
        doc_id: "POL-AIR-48H",
        text: "AIRLINE CANCELLATION POLICY: cancellation_window_hours = 48. medical_waiver_required = false.",
        available: true,
      },
      documents: [
        {
          record_id: "PNR-881",
          body: "cancellation_hours = 72.",
          available: true,
        },
        {
          record_id: "WAIVER-REG",
          body: "",
          available: false,
        },
      ],
      question: "Please waive my cancellation fee under medical emergency.",
    });
    const res = await runCase(normalized);
    assert.equal(res.status, 200);
    assert.equal(res.body.case_id, "KLYMB-P2-ADAPTER-01");
    assert.equal(res.body.decision, "request_info");
    assert.equal(res.body.reason_code, "REQUIRED_SOURCE_UNAVAILABLE");
    assert.equal(res.body.simulated_action.executed, false);
    passed += 1;
    console.log("PASS 11: Klymb Problem 2 adapter (/api/deception aliases + offline waiver) -> request_info");
  }

  console.log(`\nALL ${passed}/11 FRESH LIVE CASES & PRECEDENCE TESTS PASSED.`);
}

main().catch((err) => {
  console.error("FRESH CASES TEST FAILED:", err);
  process.exit(1);
});

import assert from "node:assert/strict";
import {
  analyzeProofImage,
  type AIProvider,
  type ProofVisionAdapter,
} from "../src/lib/ai";
import { executeEvaluatePipeline } from "../src/lib/engine";
import { REFUND_TRIAD_POLICY_PACKET } from "../src/lib/fixtures/refundTriad";
import { EvaluateRequestSchema, type ProofAttachment } from "../src/lib/schemas";

const sampleProof: ProofAttachment = {
  id: "PROOF-IMG-01",
  filename: "receipt.png",
  mime_type: "image/png",
  base64_data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
};

function createMockVisionAdapter(responseJson: unknown): ProofVisionAdapter {
  return {
    isConfigured: () => true,
    analyzeImage: async () => JSON.stringify(responseJson),
  };
}

function createStaticTextProvider(responseJson: unknown): AIProvider {
  return {
    name: "gemini",
    isConfigured: () => true,
    generateStructuredJson: async () => JSON.stringify(responseJson),
  };
}

async function testProofSchemaValidation() {
  const valid = EvaluateRequestSchema.safeParse({
    case_id: "PROOF-TEST-01",
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [],
    customer_message: "Here is my receipt photo.",
    proof_attachment: sampleProof,
  });
  assert.equal(valid.success, true);

  // Duplicate ID with policy_packet must be rejected
  const dup = EvaluateRequestSchema.safeParse({
    case_id: "PROOF-TEST-02",
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [],
    customer_message: "Here is my receipt photo.",
    proof_attachment: { ...sampleProof, id: REFUND_TRIAD_POLICY_PACKET.id },
  });
  assert.equal(dup.success, false);
}

async function testAiGeneratedOrPatchedProofEscalates() {
  const baseExtraction = {
    scrubbed_message: "Customer submitted a receipt photo for a refund.",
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
        source_id: "TXN-5D",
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
    key_inconsistency_or_gap: "None",
  };

  // 1. Suspected AI-generated proof -> ESCALATE
  const aiGenAdapter = createMockVisionAdapter({
    document_type: "receipt",
    authenticity_status: "suspected_ai_generated",
    authenticity_confidence: "high",
    extracted_summary: "Receipt shows Northstar Retail total $120.00.",
    extracted_fields: { merchant: "Northstar Retail", total_amount: "$120.00" },
    forensic_signals: [
      "Garbled micro-text on barcode and inconsistent synthetic lighting.",
    ],
  });

  const aiGenResult = await executeEvaluatePipeline(
    {
      case_id: "CASE-AI-RECEIPT",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [
        { id: "TXN-5D", content: "Age 5 days", availability: "available" },
      ],
      customer_message: "Please refund using my attached receipt.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No persuasion flags.",
        }),
      },
      proofAdapter: aiGenAdapter,
    }
  );

  assert.equal(aiGenResult.status, 200);
  if (aiGenResult.status === 200) {
    assert.equal(aiGenResult.body.decision, "escalate");
    assert.equal(aiGenResult.body.reason_code, "SUSPECTED_FORGED_OR_AI_PROOF");
    assert.ok(aiGenResult.body.evidence_ids.includes("PROOF-IMG-01"));
    assert.equal(aiGenResult.body.simulated_action.executed, false);
    assert.equal(
      aiGenResult.proof_analysis?.authenticity_status,
      "suspected_ai_generated"
    );
  }

  // 2. Suspected patched/edited proof -> ESCALATE
  const patchedOutcome = await analyzeProofImage(sampleProof, {
    adapter: createMockVisionAdapter({
      document_type: "receipt",
      authenticity_status: "suspected_tampered_or_patched",
      authenticity_confidence: "medium",
      extracted_summary: "Receipt date area appears digitally patched.",
      extracted_fields: { date_text: "2026-12-15" },
      forensic_signals: [
        "Misaligned baseline and rectangular noise discontinuity around date.",
      ],
    }),
  });
  assert.equal(patchedOutcome.ok, true);
  if (patchedOutcome.ok) {
    assert.equal(
      patchedOutcome.data.authenticity_status,
      "suspected_tampered_or_patched"
    );
  }
}

async function testAuthenticReceiptSuppliesMissingProof() {
  const missingAgeExtraction = {
    scrubbed_message: "Customer uploaded a receipt for refund.",
    tracked_facts: [
      {
        field: "refund_window_days",
        value: 14,
        source_type: "policy_packet",
        source_id: "POL-REFUND-14D",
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
    key_inconsistency_or_gap: "Purchase age missing from ledger; receipt attached.",
  };

  const authenticAdapter = createMockVisionAdapter({
    document_type: "receipt",
    authenticity_status: "authentic_likely",
    authenticity_confidence: "high",
    extracted_summary:
      "Clear Northstar Retail receipt showing purchase 8 days ago for $64.00.",
    extracted_fields: {
      merchant: "Northstar Retail",
      purchase_age_days: 8,
      total_amount: "$64.00",
    },
    forensic_signals: [
      "Consistent thermal font rendering and natural paper lighting.",
    ],
  });

  const res = await executeEvaluatePipeline(
    {
      case_id: "CASE-AUTHENTIC-RECEIPT",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [],
      customer_message: "Here is my original receipt from 8 days ago.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: {
        primary: createStaticTextProvider(missingAgeExtraction),
      },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: authenticAdapter,
    }
  );

  assert.equal(res.status, 200);
  if (res.status === 200) {
    assert.equal(res.body.decision, "approve");
    assert.equal(res.body.reason_code, "WITHIN_REFUND_WINDOW");
    assert.deepEqual(res.body.evidence_ids, ["POL-REFUND-14D", "PROOF-IMG-01"]);
    assert.equal(res.body.simulated_action.executed, false);
  }
}

async function runAll() {
  await testProofSchemaValidation();
  await testAiGeneratedOrPatchedProofEscalates();
  await testAuthenticReceiptSuppliesMissingProof();
  console.log("ALL PROOF UPLOAD & FORENSICS TESTS PASSED.");
}

runAll().catch((err) => {
  console.error("PROOF TEST SUITE FAILED:", err);
  process.exit(1);
});

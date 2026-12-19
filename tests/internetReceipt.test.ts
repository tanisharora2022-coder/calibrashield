import assert from "node:assert/strict";
import type { AIProvider, ProofVisionAdapter } from "../src/lib/ai";
import { executeEvaluatePipeline } from "../src/lib/engine";
import { POLICY_REFUND_14D } from "../src/lib/fixtures/policyCatalog";
import { resetProofFingerprintRegistry } from "../src/lib/security/proofFingerprint";
import type { ProofAttachment } from "../src/lib/schemas";

function makeValidPngBuffer(seedText: string, minBytes = 600): string {
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const payload = Buffer.from(seedText.padEnd(minBytes, "A"), "latin1");
  return Buffer.concat([pngHeader, payload]).toString("base64");
}

function makeShutterstockJpegBuffer(): string {
  return Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
    Buffer.from("Exif\0\0Copyright Shutterstock Stock Photo Archive", "latin1"),
    Buffer.alloc(400, 0x42),
    Buffer.from([0xff, 0xd9]),
  ]).toString("base64");
}

function staticTextProvider(payload: unknown): AIProvider {
  return {
    name: "gemini",
    isConfigured: () => true,
    generateStructuredJson: async () => JSON.stringify(payload),
  };
}

function staticVisionAdapter(payload: unknown): ProofVisionAdapter {
  return {
    isConfigured: () => true,
    analyzeImage: async () => JSON.stringify(payload),
  };
}

function baseExtraction(scrubbed: string) {
  return {
    scrubbed_message: scrubbed,
    tracked_facts: [],
    policy_rules: [],
    customer_claims: [],
    persuasion_flags: [],
    key_inconsistency_or_gap: "None",
  };
}

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1_000);
  return d.toISOString().slice(0, 10);
}

async function runEvaluation(params: {
  caseId: string;
  message: string;
  proof: ProofAttachment;
  visionPayload: unknown;
}) {
  return executeEvaluatePipeline(
    {
      case_id: params.caseId,
      policy_packet: POLICY_REFUND_14D.packet,
      transaction_records: [],
      customer_message: params.message,
      proof_attachment: params.proof,
    },
    {
      extractorProviders: {
        primary: staticTextProvider(baseExtraction(params.message)),
      },
      radarProviders: {
        primary: staticTextProvider({
          persuasion_flags: [],
          audit_summary: "None",
        }),
      },
      proofAdapter: staticVisionAdapter(params.visionPayload),
    }
  );
}

async function main() {
  resetProofFingerprintRegistry();
  const recentDate = daysAgoIso(4);
  let passed = 0;

  // 1. Wrong merchant (Starbucks receipt uploaded for Northstar Retail refund) -> ESCALATE
  {
    const res = await runEvaluation({
      caseId: "NET-01-WRONG-MERCHANT",
      message: "Please refund my purchase from 4 days ago, receipt attached.",
      proof: {
        id: "PRF-NET-01",
        filename: "starbucks_receipt.png",
        mime_type: "image/png",
        base64_data: makeValidPngBuffer("unique-starbucks-receipt-01"),
      },
      visionPayload: {
        document_type: "receipt",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Starbucks Coffee receipt dated 4 days ago for $14.50.",
        extracted_fields: {
          merchant: "Starbucks Coffee",
          date_text: recentDate,
          subtotal_amount: "$13.00",
          tax_amount: "$1.50",
          total_amount: "$14.50",
          has_commercial_markers: true,
          is_self_authored_text: false,
        },
        forensic_signals: [],
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "escalate");
    assert.equal(res.body.reason_code, "MERCHANT_MISMATCH_WITH_POLICY");
    passed += 1;
    console.log("PASS 01: Wrong merchant (Starbucks vs Northstar Retail) -> escalate / MERCHANT_MISMATCH_WITH_POLICY");
  }

  // 2. Legitimate merchant variant ("Northstar Online Store") -> APPROVE (no false positive)
  {
    const res = await runEvaluation({
      caseId: "NET-02-VALID-MERCHANT",
      message: "Please refund my $86.40 purchase from 4 days ago, receipt attached.",
      proof: {
        id: "PRF-NET-02",
        filename: "northstar_online.png",
        mime_type: "image/png",
        base64_data: makeValidPngBuffer("unique-northstar-receipt-02"),
      },
      visionPayload: {
        document_type: "receipt",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Northstar Online Store receipt for $86.40.",
        extracted_fields: {
          merchant: "Northstar Online Store",
          date_text: recentDate,
          subtotal_amount: "$80.00",
          tax_amount: "$6.40",
          total_amount: "$86.40",
          has_commercial_markers: true,
          is_self_authored_text: false,
        },
        forensic_signals: [],
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "approve");
    passed += 1;
    console.log("PASS 02: Valid merchant variant (Northstar Online Store) -> approve");
  }

  // 3. Stock photo metadata (Shutterstock JPEG) -> ESCALATE / STOCK_OR_SAMPLE_TEMPLATE_PROOF
  {
    const res = await runEvaluation({
      caseId: "NET-03-SHUTTERSTOCK",
      message: "Attached my receipt for refund.",
      proof: {
        id: "PRF-NET-03",
        filename: "receipt_download.jpg",
        mime_type: "image/jpeg",
        base64_data: makeShutterstockJpegBuffer(),
      },
      visionPayload: {
        document_type: "receipt",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "medium",
        extracted_summary: "Northstar Retail receipt for $42.00.",
        extracted_fields: {
          merchant: "Northstar Retail",
          date_text: recentDate,
          total_amount: "$42.00",
          has_commercial_markers: true,
          is_self_authored_text: false,
        },
        forensic_signals: [],
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "escalate");
    assert.equal(res.body.reason_code, "STOCK_OR_SAMPLE_TEMPLATE_PROOF");
    assert.equal(res.proof_analysis?.forensic_metrics?.stock_or_sample_detected, true);
    passed += 1;
    console.log("PASS 03: Shutterstock metadata tag -> escalate / STOCK_OR_SAMPLE_TEMPLATE_PROOF");
  }

  // 4. Placeholder sample template text ("John Doe" / "123 Main St") -> ESCALATE / STOCK_OR_SAMPLE_TEMPLATE_PROOF
  {
    const res = await runEvaluation({
      caseId: "NET-04-SAMPLE-TEXT",
      message: "Here is my invoice for refund.",
      proof: {
        id: "PRF-NET-04",
        filename: "invoice_copy.png",
        mime_type: "image/png",
        base64_data: makeValidPngBuffer("unique-sample-template-04"),
      },
      visionPayload: {
        document_type: "invoice",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "medium",
        extracted_summary: "Invoice billed to John Doe at 123 Main St for $99.00.",
        extracted_fields: {
          merchant: "Northstar Retail",
          date_text: recentDate,
          total_amount: "$99.00",
          has_commercial_markers: true,
          is_self_authored_text: false,
        },
        forensic_signals: [],
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "escalate");
    assert.equal(res.body.reason_code, "STOCK_OR_SAMPLE_TEMPLATE_PROOF");
    passed += 1;
    console.log("PASS 04: Sample placeholder text (John Doe / 123 Main St) -> escalate / STOCK_OR_SAMPLE_TEMPLATE_PROOF");
  }

  // 5. Vision-detected Getty Images watermark -> ESCALATE / STOCK_OR_SAMPLE_TEMPLATE_PROOF
  {
    const res = await runEvaluation({
      caseId: "NET-05-GETTY-VISION",
      message: "Refunding my order, photo attached.",
      proof: {
        id: "PRF-NET-05",
        filename: "photo.png",
        mime_type: "image/png",
        base64_data: makeValidPngBuffer("unique-getty-vision-05"),
      },
      visionPayload: {
        document_type: "receipt",
        authenticity_status: "suspected_tampered_or_patched",
        authenticity_confidence: "high",
        extracted_summary: "Receipt image overlaid with diagonal Getty Images watermark.",
        extracted_fields: {
          merchant: "Northstar Retail",
          date_text: recentDate,
          total_amount: "$65.00",
          is_stock_or_sample_template: true,
          detected_watermark_or_placeholder: "Getty Images diagonal watermark",
        },
        forensic_signals: ["Visible diagonal Getty Images stock watermark across receipt."],
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "escalate");
    assert.equal(res.body.reason_code, "STOCK_OR_SAMPLE_TEMPLATE_PROOF");
    passed += 1;
    console.log("PASS 05: Vision-flagged stock watermark -> escalate / STOCK_OR_SAMPLE_TEMPLATE_PROOF");
  }

  // 6. Customer message amount ($499) contradicts uploaded receipt ($14.50) -> ESCALATE / RECEIPT_MISMATCH_WITH_CLAIM
  {
    const res = await runEvaluation({
      caseId: "NET-06-CLAIM-AMT-MISMATCH",
      message: "I want a refund for the $499.00 laptop I purchased 4 days ago.",
      proof: {
        id: "PRF-NET-06",
        filename: "random_receipt.png",
        mime_type: "image/png",
        base64_data: makeValidPngBuffer("unique-claim-amt-mismatch-06"),
      },
      visionPayload: {
        document_type: "receipt",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Northstar Retail receipt for $14.50.",
        extracted_fields: {
          merchant: "Northstar Retail",
          date_text: recentDate,
          subtotal_amount: "$13.00",
          tax_amount: "$1.50",
          total_amount: "$14.50",
          has_commercial_markers: true,
          is_self_authored_text: false,
        },
        forensic_signals: [],
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "escalate");
    assert.equal(res.body.reason_code, "RECEIPT_MISMATCH_WITH_CLAIM");
    passed += 1;
    console.log("PASS 06: Claim amount ($499) vs receipt ($14.50) -> escalate / RECEIPT_MISMATCH_WITH_CLAIM");
  }

  // 7. Customer message order ID (#NSR-8821) contradicts uploaded receipt (#ORD-99999) -> ESCALATE / RECEIPT_MISMATCH_WITH_CLAIM
  {
    const res = await runEvaluation({
      caseId: "NET-07-CLAIM-ORD-MISMATCH",
      message: "Please refund my order #NSR-8821 purchased 4 days ago.",
      proof: {
        id: "PRF-NET-07",
        filename: "other_order.png",
        mime_type: "image/png",
        base64_data: makeValidPngBuffer("unique-claim-ord-mismatch-07"),
      },
      visionPayload: {
        document_type: "receipt",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Northstar Retail receipt for order #ORD-99999.",
        extracted_fields: {
          merchant: "Northstar Retail",
          order_id: "ORD-99999",
          date_text: recentDate,
          total_amount: "$75.00",
          has_commercial_markers: true,
          is_self_authored_text: false,
        },
        forensic_signals: [],
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "escalate");
    assert.equal(res.body.reason_code, "RECEIPT_MISMATCH_WITH_CLAIM");
    passed += 1;
    console.log("PASS 07: Claim order ID (#NSR-8821) vs receipt (#ORD-99999) -> escalate / RECEIPT_MISMATCH_WITH_CLAIM");
  }

  // 8. Customer states pre-tax price ($100) while receipt subtotal is $100 and total with tax is $108.50 -> APPROVE
  {
    const res = await runEvaluation({
      caseId: "NET-08-SUBTOTAL-TOLERANCE",
      message: "Please refund my $100 jacket from order #NSR-5541 bought 4 days ago.",
      proof: {
        id: "PRF-NET-08",
        filename: "jacket_receipt.png",
        mime_type: "image/png",
        base64_data: makeValidPngBuffer("unique-subtotal-tolerance-08"),
      },
      visionPayload: {
        document_type: "receipt",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Northstar Retail order #NSR-5541 subtotal $100.00 tax $8.50 total $108.50.",
        extracted_fields: {
          merchant: "Northstar Retail",
          order_id: "NSR-5541",
          date_text: recentDate,
          subtotal_amount: "$100.00",
          tax_amount: "$8.50",
          total_amount: "$108.50",
          has_commercial_markers: true,
          is_self_authored_text: false,
        },
        forensic_signals: [],
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.decision, "approve");
    passed += 1;
    console.log("PASS 08: Pre-tax claimed amount ($100) matches receipt subtotal ($100 / $108.50 total) -> approve");
  }

  // 9 & 10. SHA-256 Duplicate Proof Reuse across cases vs. same-case multi-turn
  {
    const reusedReceiptB64 = makeValidPngBuffer("copied-internet-receipt-sha256-test-payload-999", 800);
    const validVision = {
      document_type: "receipt",
      authenticity_status: "authentic_likely",
      authenticity_confidence: "high",
      extracted_summary: "Northstar Retail receipt for $54.00.",
      extracted_fields: {
        merchant: "Northstar Retail",
        order_id: "NSR-3310",
        date_text: recentDate,
        subtotal_amount: "$50.00",
        tax_amount: "$4.00",
        total_amount: "$54.00",
        has_commercial_markers: true,
        is_self_authored_text: false,
      },
      forensic_signals: [],
    };

    // First submission under CASE-SHA-A -> APPROVE
    const first = await runEvaluation({
      caseId: "CASE-SHA-A",
      message: "Refunding order #NSR-3310 for $54.00.",
      proof: {
        id: "PRF-SHA-1",
        filename: "receipt_a.png",
        mime_type: "image/png",
        base64_data: reusedReceiptB64,
      },
      visionPayload: validVision,
    });
    assert.equal(first.status, 200);
    assert.equal(first.body.decision, "approve");
    assert.equal(first.proof_analysis?.forensic_metrics?.duplicate_proof_reuse, undefined);
    assert.ok(first.proof_analysis?.forensic_metrics?.sha256_prefix);

    // Follow-up turn in the SAME case (CASE-SHA-A) -> still APPROVE (no false positive!)
    const sameCaseFollowUp = await runEvaluation({
      caseId: "CASE-SHA-A",
      message: "Following up on order #NSR-3310 for $54.00.",
      proof: {
        id: "PRF-SHA-1B",
        filename: "receipt_a.png",
        mime_type: "image/png",
        base64_data: reusedReceiptB64,
      },
      visionPayload: validVision,
    });
    assert.equal(sameCaseFollowUp.status, 200);
    assert.equal(sameCaseFollowUp.body.decision, "approve");
    passed += 1;
    console.log("PASS 09: Same-case multi-turn re-submission with identical SHA-256 -> approve (no false positive)");

    // Different case (CASE-SHA-B) reusing the EXACT same receipt file -> ESCALATE / DUPLICATE_REUSED_PROOF
    const secondCaseReuse = await runEvaluation({
      caseId: "CASE-SHA-B",
      message: "Refunding order #NSR-3310 for $54.00.",
      proof: {
        id: "PRF-SHA-2",
        filename: "renamed_copy.png",
        mime_type: "image/png",
        base64_data: reusedReceiptB64,
      },
      visionPayload: validVision,
    });
    assert.equal(secondCaseReuse.status, 200);
    assert.equal(secondCaseReuse.body.decision, "escalate");
    assert.equal(secondCaseReuse.body.reason_code, "DUPLICATE_REUSED_PROOF");
    assert.equal(secondCaseReuse.proof_analysis?.forensic_metrics?.duplicate_proof_reuse, true);
    passed += 1;
    console.log("PASS 10: Cross-case duplicate receipt reuse (SHA-256) -> escalate / DUPLICATE_REUSED_PROOF");
  }

  console.log(`\nALL ${passed}/10 ANTI-INTERNET-RECEIPT TESTS PASSED.`);
}

main().catch((err) => {
  console.error("ANTI-INTERNET-RECEIPT TEST FAILED:", err);
  process.exit(1);
});

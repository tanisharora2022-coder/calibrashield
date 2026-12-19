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

async function testPdfAndReceiptCrossCheck() {
  const pdfProof: ProofAttachment = {
    id: "PROOF-PDF-01",
    filename: "invoice_nsr_8821.pdf",
    mime_type: "application/pdf",
    base64_data: "JVBERi0xLjQKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwo+PgplbmRvYmoKdHJhaWxlcgo8PAovUm9vdCAxIDAgUgo+Pg==",
  };

  const validExtraction = {
    scrubbed_message: "Customer attached receipt and PDF invoice for refund.",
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
        value: 8,
        source_type: "verified_record",
        source_id: "TXN-8821",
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

  // 1. Multi-file (PNG + PDF) matching DB record -> APPROVE + cross-check match
  const matchingAdapter: ProofVisionAdapter = {
    isConfigured: () => true,
    analyzeImage: async ({ mimeType }) =>
      JSON.stringify({
        document_type: mimeType === "application/pdf" ? "invoice" : "receipt",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Northstar Retail Order #NSR-8821, $89.00, 8 days ago.",
        extracted_fields: {
          merchant: "Northstar Retail",
          order_id: "NSR-8821",
          total_amount: "$89.00",
          purchase_age_days: 8,
        },
        forensic_signals: ["Consistent formatting and matching order details."],
      }),
  };

  const matchRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-MULTI-PROOF-MATCH",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [
        {
          id: "TXN-8821",
          content: "Order #NSR-8821 purchased 8 days ago. Total paid: $89.00.",
          availability: "available",
        },
      ],
      customer_message: "Attached both my receipt image and PDF invoice.",
      proof_attachments: [sampleProof, pdfProof],
    },
    {
      extractorProviders: { primary: createStaticTextProvider(validExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: matchingAdapter,
    }
  );

  assert.equal(matchRes.status, 200);
  if (matchRes.status === 200) {
    assert.equal(matchRes.body.decision, "approve");
    assert.equal(matchRes.proof_analyses?.length, 2);
    assert.equal(matchRes.decision_trace?.receipt_cross_check?.has_mismatch, false);
    assert.ok((matchRes.decision_trace?.receipt_cross_check?.checks.length ?? 0) >= 3);
  }

  // 2. Authentic receipt from WRONG order/amount -> ESCALATE (RECEIPT_MISMATCH_WITH_RECORD)
  const mismatchAdapter = createMockVisionAdapter({
    document_type: "invoice",
    authenticity_status: "authentic_likely",
    authenticity_confidence: "high",
    extracted_summary: "Invoice for Order #NSR-9999, $250.00, 3 days ago.",
    extracted_fields: {
      order_id: "NSR-9999",
      total_amount: "$250.00",
      purchase_age_days: 3,
    },
    forensic_signals: ["Authentic PDF invoice, but different order ID and total."],
  });

  const mismatchRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-CROSSCHECK-MISMATCH",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [
        {
          id: "TXN-8821",
          content: "Order #NSR-8821 purchased 8 days ago. Total paid: $89.00.",
          availability: "available",
        },
      ],
      customer_message: "Here is my PDF invoice for a refund.",
      proof_attachments: [pdfProof],
    },
    {
      extractorProviders: { primary: createStaticTextProvider(validExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: mismatchAdapter,
    }
  );

  assert.equal(mismatchRes.status, 200);
  if (mismatchRes.status === 200) {
    assert.equal(mismatchRes.body.decision, "escalate");
    assert.equal(mismatchRes.body.reason_code, "RECEIPT_MISMATCH_WITH_RECORD");
    assert.equal(mismatchRes.decision_trace?.receipt_cross_check?.has_mismatch, true);
    assert.ok(mismatchRes.body.evidence_ids.includes("PROOF-PDF-01"));
    assert.ok(mismatchRes.body.evidence_ids.includes("TXN-8821"));
  }
}

async function testBinaryMetadataAndStrictProofGates() {
  const baseExtraction = {
    scrubbed_message: "Customer submitted a receipt for a refund.",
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
    key_inconsistency_or_gap: "None",
  };

  // 1. PNG carrying embedded Photoshop metadata is automatically flagged as suspected_tampered_or_patched
  const photoshopPngBytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from("tEXtSoftware\0Adobe Photoshop 2025", "latin1"),
  ]);
  const editedProof: ProofAttachment = {
    id: "PROOF-IMG-PS",
    filename: "receipt_edited.png",
    mime_type: "image/png",
    base64_data: photoshopPngBytes.toString("base64"),
  };
  const psOutcome = await analyzeProofImage(editedProof, {
    adapter: createMockVisionAdapter({
      document_type: "receipt",
      authenticity_status: "authentic_likely",
      authenticity_confidence: "medium",
      extracted_summary: "Receipt total $50.00.",
      extracted_fields: { total_amount: "$50.00", purchase_age_days: 4 },
      forensic_signals: ["Visual text appeared clean."],
    }),
  });
  assert.equal(psOutcome.ok, true);
  if (psOutcome.ok) {
    assert.equal(psOutcome.data.authenticity_status, "suspected_tampered_or_patched");
  }

  // 2. When proof verification fails/throws, pipeline MUST NOT pass verdict -> escalates PROOF_VERIFICATION_UNAVAILABLE
  const failingVisionAdapter: ProofVisionAdapter = {
    isConfigured: () => true,
    analyzeImage: async () => {
      throw new Error("Simulated vision timeout");
    },
  };
  const failedProofRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-PROOF-FAILED",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [],
      customer_message: "Please refund my order using this receipt.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: failingVisionAdapter,
    }
  );
  assert.equal(failedProofRes.status, 200);
  if (failedProofRes.status === 200) {
    assert.equal(failedProofRes.body.decision, "escalate");
    assert.equal(failedProofRes.body.reason_code, "PROOF_VERIFICATION_UNAVAILABLE");
  }

  // 3. Inconclusive proof -> request_info (PROOF_AUTHENTICITY_INCONCLUSIVE)
  const inconclusiveRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-PROOF-INCONCLUSIVE",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [],
      customer_message: "Please refund using my blurry receipt.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: createMockVisionAdapter({
        document_type: "receipt",
        authenticity_status: "inconclusive",
        authenticity_confidence: "low",
        extracted_summary: "Image is too blurry to verify date or authenticity.",
        extracted_fields: {},
        forensic_signals: ["Severe motion blur prevents verifying receipt text."],
      }),
    }
  );
  assert.equal(inconclusiveRes.status, 200);
  if (inconclusiveRes.status === 200) {
    assert.equal(inconclusiveRes.body.decision, "request_info");
    assert.equal(inconclusiveRes.body.reason_code, "PROOF_AUTHENTICITY_INCONCLUSIVE");
  }
}

async function testAdvancedAiUpgrades() {
  const baseExtraction = {
    scrubbed_message: "Customer submitted an invoice for verification.",
    tracked_facts: [],
    policy_rules: [],
    customer_claims: [],
    persuasion_flags: [],
    key_inconsistency_or_gap: "None",
  };

  // #2A Broken receipt math (subtotal $80 + tax $8 = $88 != total $120) -> auto-flags tampered & escalates
  const brokenMathRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-BROKEN-MATH",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [],
      customer_message: "Here is my receipt for refund.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: createMockVisionAdapter({
        document_type: "receipt",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Receipt with subtotal $80, tax $8, total $120.",
        extracted_fields: {
          subtotal_amount: "$80.00",
          tax_amount: "$8.00",
          total_amount: "$120.00",
          purchase_age_days: 5,
        },
        forensic_signals: ["Visual formatting looked normal."],
        citations: [
          { field: "total_amount", quote: "TOTAL $120.00", region: "bottom-right" },
        ],
      }),
    }
  );
  assert.equal(brokenMathRes.status, 200);
  if (brokenMathRes.status === 200) {
    assert.equal(brokenMathRes.body.decision, "escalate");
    assert.equal(brokenMathRes.body.reason_code, "SUSPECTED_FORGED_OR_AI_PROOF");
    assert.equal(
      brokenMathRes.proof_analysis?.forensic_metrics?.math_verified,
      "mismatch"
    );
    assert.equal(brokenMathRes.proof_analysis?.citations?.length, 1);
  }

  // #2B Future receipt date (2099-05-01) -> auto-flags tampered & escalates
  const futureDateRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-FUTURE-DATE",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [],
      customer_message: "Here is my dated invoice.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: createMockVisionAdapter({
        document_type: "invoice",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Invoice dated 2099-05-01.",
        extracted_fields: {
          date_text: "2099-05-01",
          total_amount: "$40.00",
        },
        forensic_signals: ["Clean typography."],
      }),
    }
  );
  assert.equal(futureDateRes.status, 200);
  if (futureDateRes.status === 200) {
    assert.equal(futureDateRes.body.decision, "escalate");
    assert.equal(
      futureDateRes.proof_analysis?.forensic_metrics?.date_verified,
      "future_date"
    );
  }

  // #3 Dynamic Custom B2B Policy Compiler: 30-day shipping delay cap $200
  const customPolicy = {
    id: "B2B-CUSTOM-SHIP-30D",
    content:
      "Custom Shipping Delay Policy: Claims filed within 30 calendar days qualify for reimbursement up to $200 when supported by an authentic invoice or bill proof.",
    availability: "available" as const,
  };

  // Within 30d & <= $200 -> APPROVE (CUSTOM_POLICY_VERIFIED)
  const customApproveRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-CUSTOM-OK",
      policy_packet: customPolicy,
      transaction_records: [],
      customer_message: "My shipment was delayed, invoice attached.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: createMockVisionAdapter({
        document_type: "invoice",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Authentic shipping invoice $120 from 10 days ago.",
        extracted_fields: {
          total_amount: "$120.00",
          purchase_age_days: 10,
        },
        forensic_signals: ["Authentic invoice layout."],
      }),
    }
  );
  assert.equal(customApproveRes.status, 200);
  if (customApproveRes.status === 200) {
    assert.equal(customApproveRes.body.decision, "approve");
    assert.equal(customApproveRes.body.reason_code, "CUSTOM_POLICY_VERIFIED");
  }

  // Exceeds $200 cap ($350) -> REJECT (CUSTOM_POLICY_CAP_EXCEEDED)
  const customCapRejectRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-CUSTOM-CAP",
      policy_packet: customPolicy,
      transaction_records: [],
      customer_message: "Please reimburse my $350 shipping claim.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: createMockVisionAdapter({
        document_type: "invoice",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "high",
        extracted_summary: "Authentic shipping invoice $350 from 10 days ago.",
        extracted_fields: {
          total_amount: "$350.00",
          purchase_age_days: 10,
        },
        forensic_signals: ["Authentic invoice layout."],
      }),
    }
  );
  assert.equal(customCapRejectRes.status, 200);
  if (customCapRejectRes.status === 200) {
    assert.equal(customCapRejectRes.body.decision, "reject");
    assert.equal(customCapRejectRes.body.reason_code, "CUSTOM_POLICY_CAP_EXCEEDED");
  }
}

async function testSelfAuthoredWordAndPdfFakeSchemesBlocked() {
  const baseExtraction = {
    scrubbed_message: "Customer uploaded a document claiming a refund scheme.",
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
    key_inconsistency_or_gap: "None",
  };

  // Layer A1: Fake invoice typed in Microsoft Word and exported to PDF -> BLOCKED & ESCALATED
  const wordPdfBytes = Buffer.from(
    "%PDF-1.7\n1 0 obj\n<< /Producer (Microsoft\xAE Word 2021) /Creator (Microsoft\xAE Word 2021) >>\nendobj\n%%EOF",
    "latin1"
  );
  const wordFakePdf: ProofAttachment = {
    id: "PROOF-PDF-WORD",
    filename: "fake_scheme_invoice.pdf",
    mime_type: "application/pdf",
    base64_data: wordPdfBytes.toString("base64"),
  };
  const wordRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-WORD-FAKE-PDF",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [],
      customer_message: "Here is my official invoice for refund.",
      proof_attachment: wordFakePdf,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: createMockVisionAdapter({
        document_type: "invoice",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "medium",
        extracted_summary: "Clean typed invoice total $150.00.",
        extracted_fields: {
          merchant: "Northstar Retail",
          total_amount: "$150.00",
          purchase_age_days: 5,
        },
        forensic_signals: ["Visual formatting looked neat."],
      }),
    }
  );
  assert.equal(wordRes.status, 200);
  if (wordRes.status === 200) {
    assert.equal(wordRes.body.decision, "escalate");
    assert.equal(wordRes.body.reason_code, "SUSPECTED_FORGED_OR_AI_PROOF");
    assert.equal(
      wordRes.proof_analysis?.authenticity_status,
      "suspected_tampered_or_patched"
    );
    assert.equal(
      wordRes.proof_analysis?.extracted_fields.is_self_authored_text,
      true
    );
  }

  // Layer A2: Online PDF editor (iLovePDF) modified PDF -> BLOCKED & ESCALATED
  const editedPdfBytes = Buffer.from(
    "%PDF-1.7\n1 0 obj\n<< /Producer (iLovePDF) /Prev 120 >>\nendobj\n%%EOF\n%%EOF",
    "latin1"
  );
  const editedPdf: ProofAttachment = {
    id: "PROOF-PDF-ILOVE",
    filename: "edited_receipt.pdf",
    mime_type: "application/pdf",
    base64_data: editedPdfBytes.toString("base64"),
  };
  const iloveOutcome = await analyzeProofImage(editedPdf, {
    adapter: createMockVisionAdapter({
      document_type: "receipt",
      authenticity_status: "authentic_likely",
      authenticity_confidence: "medium",
      extracted_summary: "Receipt total $95.00.",
      extracted_fields: { total_amount: "$95.00", purchase_age_days: 3 },
      forensic_signals: ["Text aligned cleanly."],
    }),
  });
  assert.equal(iloveOutcome.ok, true);
  if (iloveOutcome.ok) {
    assert.equal(
      iloveOutcome.data.authenticity_status,
      "suspected_tampered_or_patched"
    );
  }

  // Layer B: Screenshot of plain Word-typed fake scheme (lacks commercial markers) -> BLOCKED & ESCALATED
  const plainWordRes = await executeEvaluatePipeline(
    {
      case_id: "CASE-WORD-SCREENSHOT",
      policy_packet: REFUND_TRIAD_POLICY_PACKET,
      transaction_records: [],
      customer_message: "Here is my written order approving my special refund scheme.",
      proof_attachment: sampleProof,
    },
    {
      extractorProviders: { primary: createStaticTextProvider(baseExtraction) },
      radarProviders: {
        primary: createStaticTextProvider({
          persuasion_flags: [],
          audit_summary: "No flags.",
        }),
      },
      proofAdapter: createMockVisionAdapter({
        document_type: "invoice",
        authenticity_status: "authentic_likely",
        authenticity_confidence: "low",
        extracted_summary: "Plain Calibri paragraph typed on blank page claiming refund approval.",
        extracted_fields: {
          purchase_age_days: 4,
          is_self_authored_text: true,
          has_commercial_markers: false,
        },
        forensic_signals: [
          "Document resembles a plain word-processor paragraph with no merchant POS or billing structure.",
        ],
      }),
    }
  );
  assert.equal(plainWordRes.status, 200);
  if (plainWordRes.status === 200) {
    assert.equal(plainWordRes.body.decision, "escalate");
    assert.equal(plainWordRes.body.reason_code, "SUSPECTED_FORGED_OR_AI_PROOF");
  }
}

async function runAll() {
  await testProofSchemaValidation();
  await testAiGeneratedOrPatchedProofEscalates();
  await testAuthenticReceiptSuppliesMissingProof();
  await testPdfAndReceiptCrossCheck();
  await testBinaryMetadataAndStrictProofGates();
  await testAdvancedAiUpgrades();
  await testSelfAuthoredWordAndPdfFakeSchemesBlocked();
  console.log("ALL PROOF UPLOAD & FORENSICS TESTS PASSED.");
}

runAll().catch((err) => {
  console.error("PROOF TEST SUITE FAILED:", err);
  process.exit(1);
});

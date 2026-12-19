import { z } from "zod";

export const ProofAuthenticityStatusSchema = z.enum([
  "authentic_likely",
  "suspected_ai_generated",
  "suspected_tampered_or_patched",
  "inconclusive",
]);

export const ProofDocumentTypeSchema = z.enum([
  "receipt",
  "invoice",
  "damage_photo",
  "approval_screenshot",
  "other",
]);

export const ProofLineItemSchema = z
  .object({
    label: z.string().min(1).max(160),
    amount: z.string().min(1).max(64),
  })
  .strict();

export const ProofCitationSchema = z
  .object({
    field: z.string().min(1).max(80),
    quote: z.string().min(1).max(240),
    region: z.string().max(120).optional(),
  })
  .strict();

export const ProofForensicMetricsSchema = z
  .object({
    header_valid: z.boolean(),
    exif_present: z.boolean(),
    dqt_table_count: z.number().int().min(0).max(64),
    entropy_variance: z.number().finite().min(0).max(100),
    math_verified: z.enum(["passed", "mismatch", "not_applicable"]),
    date_verified: z.enum(["passed", "future_date", "not_applicable"]),
    stock_or_sample_detected: z.boolean().optional(),
    duplicate_proof_reuse: z.boolean().optional(),
    sha256_prefix: z.string().max(16).optional(),
  })
  .strict();

export const ProofExtractedFieldsSchema = z
  .object({
    merchant: z.string().max(200).optional(),
    order_id: z.string().max(128).optional(),
    purchase_age_days: z.number().finite().min(0).max(3650).optional(),
    total_amount: z.string().max(64).optional(),
    subtotal_amount: z.string().max(64).optional(),
    tax_amount: z.string().max(64).optional(),
    line_items: z.array(ProofLineItemSchema).max(20).optional(),
    date_text: z.string().max(128).optional(),
    shows_damage: z.boolean().optional(),
    is_self_authored_text: z.boolean().optional(),
    has_commercial_markers: z.boolean().optional(),
    issuer_software: z.string().max(120).optional(),
    is_stock_or_sample_template: z.boolean().optional(),
    detected_watermark_or_placeholder: z.string().max(160).optional(),
  })
  .strict();

export const ProofAnalysisResultSchema = z
  .object({
    proof_id: z.string().min(1).max(128),
    filename: z.string().min(1).max(256),
    document_type: ProofDocumentTypeSchema,
    authenticity_status: ProofAuthenticityStatusSchema,
    authenticity_confidence: z.enum(["high", "medium", "low"]),
    extracted_summary: z.string().min(1).max(1_000),
    extracted_fields: ProofExtractedFieldsSchema,
    forensic_signals: z.array(z.string().max(300)).max(12),
    forensic_caveat: z.string().min(1).max(400),
    citations: z.array(ProofCitationSchema).max(10).optional(),
    forensic_metrics: ProofForensicMetricsSchema.optional(),
  })
  .strict();

export type ProofAuthenticityStatus = z.infer<
  typeof ProofAuthenticityStatusSchema
>;
export type ProofCitation = z.infer<typeof ProofCitationSchema>;
export type ProofForensicMetrics = z.infer<typeof ProofForensicMetricsSchema>;
export type ProofAnalysisResult = z.infer<typeof ProofAnalysisResultSchema>;

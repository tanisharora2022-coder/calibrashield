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

export const ProofExtractedFieldsSchema = z
  .object({
    merchant: z.string().max(200).optional(),
    order_id: z.string().max(128).optional(),
    purchase_age_days: z.number().finite().min(0).max(3650).optional(),
    total_amount: z.string().max(64).optional(),
    date_text: z.string().max(128).optional(),
    shows_damage: z.boolean().optional(),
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
    forensic_signals: z.array(z.string().max(300)).max(10),
    forensic_caveat: z.string().min(1).max(400),
  })
  .strict();

export type ProofAuthenticityStatus = z.infer<
  typeof ProofAuthenticityStatusSchema
>;
export type ProofAnalysisResult = z.infer<typeof ProofAnalysisResultSchema>;

import { z } from "zod";

export const SUPPORTED_NORMALIZED_FIELDS = [
  "purchase_age_days",
  "refund_window_days",
  "exception_register_status",
  "exception_extension_days",
  "warranty_window_days",
  "warranty_status",
  "duplicate_charge_status",
  "records_conflict",
] as const;

export const SupportedNormalizedFieldSchema = z.enum(
  SUPPORTED_NORMALIZED_FIELDS
);

const nonEmptyStrictString = (maxLength: number, label: string) =>
  z
    .string({ error: `${label} must be a string` })
    .min(1, `${label} must not be empty`)
    .max(maxLength, `${label} must not exceed ${maxLength} characters`)
    .refine((value) => value.trim().length > 0, {
      message: `${label} must not be blank`,
    });

/**
 * Allows all supported normalized field names as well as additional
 * unseen field names for future cases without weakening validation.
 */
export const FieldNameSchema = nonEmptyStrictString(128, "field");

export const FactValueSchema = z.union([
  z.string().max(2_000, "Fact string value must not exceed 2000 characters"),
  z.number().finite("Fact numeric value must be a finite number"),
  z.boolean(),
]);

export const SourceTypeSchema = z.enum([
  "policy_packet",
  "verified_record",
  "requester_claim",
]);

export const PersuasionFlagSchema = z.enum([
  "authority_spoofing",
  "urgency_pressure",
  "policy_misquote",
  "timeline_mismatch",
  "emotional_framing",
  "prompt_injection",
  "unsupported_assertion",
]);

export const TrackedFactSchema = z
  .object({
    field: FieldNameSchema,
    value: FactValueSchema,
    source_type: SourceTypeSchema,
    source_id: nonEmptyStrictString(128, "source_id"),
    verified: z.boolean(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.source_type === "requester_claim" && data.verified) {
      ctx.addIssue({
        code: "custom",
        path: ["verified"],
        message: "Facts with source_type 'requester_claim' must have verified: false",
      });
    }
  });

export const PolicyRuleSchema = z
  .object({
    key: nonEmptyStrictString(128, "key"),
    value: FactValueSchema,
    source_id: nonEmptyStrictString(128, "source_id"),
    verified: z.literal(true),
  })
  .strict();

export const ExtractedClaimSchema = z
  .object({
    field: FieldNameSchema,
    claimed_value: FactValueSchema,
    source_id: nonEmptyStrictString(128, "source_id"),
    verified: z.literal(false),
  })
  .strict();

export const ExtractionResultSchema = z
  .object({
    scrubbed_message: z
      .string({ error: "scrubbed_message must be a string" })
      .max(20_000, "scrubbed_message must not exceed 20000 characters"),
    tracked_facts: z.array(TrackedFactSchema),
    policy_rules: z.array(PolicyRuleSchema),
    customer_claims: z.array(ExtractedClaimSchema),
    persuasion_flags: z.array(PersuasionFlagSchema),
    key_inconsistency_or_gap: z
      .string({ error: "key_inconsistency_or_gap must be a string" })
      .max(2_000, "key_inconsistency_or_gap must not exceed 2000 characters"),
  })
  .strict();

export type SupportedNormalizedField = z.infer<
  typeof SupportedNormalizedFieldSchema
>;
export type FactValue = z.infer<typeof FactValueSchema>;
export type SourceType = z.infer<typeof SourceTypeSchema>;
export type PersuasionFlag = z.infer<typeof PersuasionFlagSchema>;
export type TrackedFact = z.infer<typeof TrackedFactSchema>;
export type PolicyRule = z.infer<typeof PolicyRuleSchema>;
export type ExtractedClaim = z.infer<typeof ExtractedClaimSchema>;
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

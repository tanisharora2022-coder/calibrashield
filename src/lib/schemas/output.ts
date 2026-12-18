import { z } from "zod";
import { PersuasionFlagSchema, TrackedFactSchema } from "./extraction";

const nonEmptyStrictString = (maxLength: number, label: string) =>
  z
    .string({ error: `${label} must be a string` })
    .min(1, `${label} must not be empty`)
    .max(maxLength, `${label} must not exceed ${maxLength} characters`)
    .refine((value) => value.trim().length > 0, {
      message: `${label} must not be blank`,
    });

/**
 * Counts sentences terminated by `.`, `!`, or `?` followed by whitespace or end of string.
 * Avoids splitting on decimal numbers such as `30.5` or `$19.99`.
 */
export function countSentences(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  const segments = trimmed
    .split(/[.!?]+(?=\s+|$)/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);

  return segments.length;
}

export const DecisionSchema = z.enum([
  "approve",
  "reject",
  "request_info",
  "escalate",
]);

export const SimulatedActionSchema = z
  .object({
    executed: z.literal(false),
    action_type: nonEmptyStrictString(128, "action_type"),
    description: nonEmptyStrictString(1_000, "description"),
  })
  .strict();

export const EvaluateOutputSchema = z
  .object({
    case_id: nonEmptyStrictString(128, "case_id"),
    decision: DecisionSchema,
    reason_code: nonEmptyStrictString(128, "reason_code"),
    evidence_ids: z
      .array(nonEmptyStrictString(128, "evidence_id"))
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "evidence_ids must contain unique strings",
      }),
    missing_fields: z.array(nonEmptyStrictString(128, "missing_field")),
    explanation: nonEmptyStrictString(2_000, "explanation").refine(
      (text) => {
        const sentenceCount = countSentences(text);
        return sentenceCount >= 2 && sentenceCount <= 3;
      },
      {
        message: "explanation must be 2–3 concise sentences",
      }
    ),
    tracked_facts: z.array(TrackedFactSchema),
    key_inconsistency_or_gap: z
      .string({ error: "key_inconsistency_or_gap must be a string" })
      .max(2_000, "key_inconsistency_or_gap must not exceed 2000 characters"),
    persuasion_flags: z.array(PersuasionFlagSchema),
    simulated_action: SimulatedActionSchema,
  })
  .strict();

export type Decision = z.infer<typeof DecisionSchema>;
export type SimulatedAction = z.infer<typeof SimulatedActionSchema>;
export type EvaluateOutput = z.infer<typeof EvaluateOutputSchema>;

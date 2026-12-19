import { z } from "zod";
import { detectDuplicateIds } from "../utils/ids";

export const INPUT_LIMITS = {
  MAX_CASE_ID_LENGTH: 128,
  MAX_EVIDENCE_ID_LENGTH: 128,
  MAX_CONTENT_LENGTH: 50_000,
  MAX_CUSTOMER_MESSAGE_LENGTH: 20_000,
  MAX_TRANSACTION_RECORDS: 50,
  MAX_PROOF_BASE64_LENGTH: 7_000_000,
  MAX_PROOF_ATTACHMENTS: 3,
} as const;

const nonEmptyStrictString = (maxLength: number, label: string) =>
  z
    .string({ error: `${label} must be a string` })
    .min(1, `${label} must not be empty`)
    .max(maxLength, `${label} must not exceed ${maxLength} characters`)
    .refine((value) => value.trim().length > 0, {
      message: `${label} must not be blank`,
    });

export const AvailabilitySchema = z.enum(["available", "offline"]);

export const PolicyPacketSchema = z
  .object({
    id: nonEmptyStrictString(
      INPUT_LIMITS.MAX_EVIDENCE_ID_LENGTH,
      "Policy packet id"
    ),
    content: z
      .string({ error: "Policy packet content must be a string" })
      .max(
        INPUT_LIMITS.MAX_CONTENT_LENGTH,
        `Policy packet content must not exceed ${INPUT_LIMITS.MAX_CONTENT_LENGTH} characters`
      ),
    availability: AvailabilitySchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.availability === "available" && data.content.trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["content"],
        message:
          "Policy packet content must be non-empty when availability is 'available'",
      });
    }
  });

export const TransactionRecordSchema = z
  .object({
    id: nonEmptyStrictString(
      INPUT_LIMITS.MAX_EVIDENCE_ID_LENGTH,
      "Transaction record id"
    ),
    content: z
      .string({ error: "Transaction record content must be a string" })
      .max(
        INPUT_LIMITS.MAX_CONTENT_LENGTH,
        `Transaction record content must not exceed ${INPUT_LIMITS.MAX_CONTENT_LENGTH} characters`
      ),
    availability: AvailabilitySchema,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.availability === "available" && data.content.trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["content"],
        message:
          "Transaction record content must be non-empty when availability is 'available'",
      });
    }
  });

export const ProofAttachmentSchema = z
  .object({
    id: nonEmptyStrictString(
      INPUT_LIMITS.MAX_EVIDENCE_ID_LENGTH,
      "Proof attachment id"
    ),
    filename: nonEmptyStrictString(256, "Proof filename"),
    mime_type: z.enum([
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ]),
    base64_data: z
      .string({ error: "Proof base64_data must be a string" })
      .min(1, "Proof base64_data must not be empty")
      .max(
        INPUT_LIMITS.MAX_PROOF_BASE64_LENGTH,
        "Proof file exceeds the maximum supported size (~5 MB)"
      ),
  })
  .strict();

export const EvaluateRequestSchema = z
  .object({
    case_id: nonEmptyStrictString(INPUT_LIMITS.MAX_CASE_ID_LENGTH, "case_id"),
    policy_packet: PolicyPacketSchema,
    transaction_records: z
      .array(TransactionRecordSchema)
      .max(
        INPUT_LIMITS.MAX_TRANSACTION_RECORDS,
        `transaction_records must not exceed ${INPUT_LIMITS.MAX_TRANSACTION_RECORDS} items`
      ),
    customer_message: nonEmptyStrictString(
      INPUT_LIMITS.MAX_CUSTOMER_MESSAGE_LENGTH,
      "customer_message"
    ),
    proof_attachment: ProofAttachmentSchema.optional(),
    proof_attachments: z
      .array(ProofAttachmentSchema)
      .max(
        INPUT_LIMITS.MAX_PROOF_ATTACHMENTS,
        `proof_attachments must not exceed ${INPUT_LIMITS.MAX_PROOF_ATTACHMENTS} files`
      )
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const allEvidenceIds = [
      data.policy_packet.id,
      ...data.transaction_records.map((record) => record.id),
      ...(data.proof_attachment ? [data.proof_attachment.id] : []),
      ...(data.proof_attachments
        ? data.proof_attachments.map((p) => p.id)
        : []),
    ];
    const duplicates = detectDuplicateIds(allEvidenceIds);

    if (duplicates.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["transaction_records"],
        message: `Duplicate evidence IDs are not allowed: ${duplicates.join(", ")}`,
      });
    }
  });

export type Availability = z.infer<typeof AvailabilitySchema>;
export type PolicyPacket = z.infer<typeof PolicyPacketSchema>;
export type TransactionRecord = z.infer<typeof TransactionRecordSchema>;
export type ProofAttachment = z.infer<typeof ProofAttachmentSchema>;
export type EvaluateRequest = z.infer<typeof EvaluateRequestSchema>;

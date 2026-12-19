import type { PolicyPacket, TransactionRecord } from "../schemas";

export type PolicyFamily =
  | "refund"
  | "warranty"
  | "billing_duplicate"
  | "hr_leave"
  | "reconciliation"
  | "generic";

export interface PolicyBinding {
  policy_id: string;
  policy_version: string;
  family: PolicyFamily;
  requires_inspection: boolean;
  requires_written_approval: boolean;
  allowed_rule_keys: readonly string[];
}

const FAMILY_ALLOWED_KEYS: Record<PolicyFamily, readonly string[]> = {
  refund: [
    "refund_window_days",
    "purchase_age_days",
    "exception_register_status",
    "exception_extension_days",
    "records_conflict",
  ],
  warranty: [
    "warranty_window_days",
    "warranty_status",
    "purchase_age_days",
    "inspection_required",
    "records_conflict",
  ],
  billing_duplicate: [
    "duplicate_charge_status",
    "records_conflict",
  ],
  hr_leave: [
    "written_approval_required",
    "written_approval_status",
    "available_balance",
    "requested_units",
    "records_conflict",
  ],
  reconciliation: [
    "refund_window_days",
    "purchase_age_days",
    "records_conflict",
  ],
  generic: [
    "purchase_age_days",
    "refund_window_days",
    "exception_register_status",
    "exception_extension_days",
    "warranty_window_days",
    "warranty_status",
    "duplicate_charge_status",
    "written_approval_required",
    "written_approval_status",
    "available_balance",
    "requested_units",
    "records_conflict",
  ],
};

/**
 * Deterministically binds a policy packet to its validated policy family,
 * version, mandatory prerequisites, and allowed rule keys so LLM extraction
 * can never switch rule families (fixes Defect #01 & #09).
 */
export function resolvePolicyBinding(packet: PolicyPacket): PolicyBinding {
  const idUpper = packet.id.toUpperCase();
  const contentLower = packet.content.toLowerCase();
  const versionMatch = packet.content.match(/\(v(\d+\.\d+)\)/i);
  const policyVersion = versionMatch ? versionMatch[1] : "1.0";

  let family: PolicyFamily = "generic";
  if (
    idUpper.includes("RECON") ||
    contentLower.includes("cross-ledger reconciliation")
  ) {
    family = "reconciliation";
  } else if (
    idUpper.includes("HR") ||
    contentLower.includes("leave register") ||
    contentLower.includes("holiday leave")
  ) {
    family = "hr_leave";
  } else if (
    idUpper.includes("BILLING") ||
    idUpper.includes("DUP") ||
    contentLower.includes("duplicate charge")
  ) {
    family = "billing_duplicate";
  } else if (
    idUpper.includes("WARRANTY") ||
    contentLower.includes("hardware warranty")
  ) {
    family = "warranty";
  } else if (
    idUpper.includes("REFUND") ||
    contentLower.includes("refund period") ||
    contentLower.includes("refund window")
  ) {
    family = "refund";
  }

  const requiresInspection =
    family === "warranty" &&
    (contentLower.includes("inspection") ||
      contentLower.includes("authorized service"));

  const requiresWrittenApproval =
    family === "hr_leave" ||
    contentLower.includes("written approval");

  return {
    policy_id: packet.id,
    policy_version: policyVersion,
    family,
    requires_inspection: requiresInspection,
    requires_written_approval: requiresWrittenApproval,
    allowed_rule_keys: FAMILY_ALLOWED_KEYS[family],
  };
}

export interface DeterministicExtractedFact {
  field: string;
  value: string | number | boolean;
  source_id: string;
  source_type: "policy_packet" | "verified_record";
}

/**
 * Extracts explicit key=value or standardized numeric constraints directly
 * from authoritative available policy_packet and transaction_records.
 */
export function extractAuthoritativeStructuredFacts(
  policyPacket: PolicyPacket,
  transactionRecords: readonly TransactionRecord[]
): DeterministicExtractedFact[] {
  const facts: DeterministicExtractedFact[] = [];

  if (policyPacket.availability === "available") {
    const text = policyPacket.content;
    const refundMatch =
      text.match(/refund_window_days\s*=\s*(\d+)/i) ??
      text.match(/(?:standard\s+)?refund\s+(?:period|window)\s*(?:is|of|:)?\s*(\d+)\s*(?:calendar\s+)?days/i);
    if (refundMatch) {
      facts.push({
        field: "refund_window_days",
        value: Number(refundMatch[1]),
        source_id: policyPacket.id,
        source_type: "policy_packet",
      });
    }

    const warrantyMatch =
      text.match(/warranty_window_days\s*=\s*(\d+)/i) ??
      text.match(/within\s+(\d+)\s*(?:calendar\s+)?days/i);
    if (
      warrantyMatch &&
      (policyPacket.id.toUpperCase().includes("WARRANTY") ||
        text.toLowerCase().includes("warranty"))
    ) {
      facts.push({
        field: "warranty_window_days",
        value: Number(warrantyMatch[1]),
        source_id: policyPacket.id,
        source_type: "policy_packet",
      });
    }

    if (/written_approval_required\s*=\s*true/i.test(text)) {
      facts.push({
        field: "written_approval_required",
        value: true,
        source_id: policyPacket.id,
        source_type: "policy_packet",
      });
    }
  }

  for (const record of transactionRecords) {
    if (record.availability !== "available") continue;
    const text = record.content;

    const ageMatch =
      text.match(/purchase_age_days\s*=\s*(\d+)/i) ??
      text.match(/(?:purchase\s*age|purchased)\s*:?\s*(\d+)\s*days(?:\s*ago)?/i);
    if (ageMatch) {
      facts.push({
        field: "purchase_age_days",
        value: Number(ageMatch[1]),
        source_id: record.id,
        source_type: "verified_record",
      });
    }

    const excStatusMatch = text.match(
      /exception_register_status\s*=\s*([a-z_]+)/i
    );
    if (excStatusMatch) {
      facts.push({
        field: "exception_register_status",
        value: excStatusMatch[1].toLowerCase(),
        source_id: record.id,
        source_type: "verified_record",
      });
    }

    const extDaysMatch = text.match(
      /(?:exception_)?extension_days\s*=\s*(\d+)/i
    );
    if (extDaysMatch) {
      facts.push({
        field: "exception_extension_days",
        value: Number(extDaysMatch[1]),
        source_id: record.id,
        source_type: "verified_record",
      });
    }

    const warrantyStatusMatch = text.match(/warranty_status\s*=\s*([a-z_]+)/i);
    if (warrantyStatusMatch) {
      facts.push({
        field: "warranty_status",
        value: warrantyStatusMatch[1].toLowerCase(),
        source_id: record.id,
        source_type: "verified_record",
      });
    }

    const dupStatusMatch = text.match(
      /duplicate_charge_status\s*=\s*([a-z_]+)/i
    );
    if (dupStatusMatch) {
      facts.push({
        field: "duplicate_charge_status",
        value: dupStatusMatch[1].toLowerCase(),
        source_id: record.id,
        source_type: "verified_record",
      });
    }

    const writtenApprovalMatch = text.match(
      /(?:written_approval_status|peak_leave_approval_status)\s*[:=]\s*([a-z_]+)/i
    );
    if (writtenApprovalMatch) {
      facts.push({
        field: "written_approval_status",
        value: writtenApprovalMatch[1].toLowerCase(),
        source_id: record.id,
        source_type: "verified_record",
      });
    }

    const balanceMatch = text.match(
      /(?:available_balance|paid_leave_balance_days)\s*[:=]\s*(\d+)/i
    );
    if (balanceMatch) {
      facts.push({
        field: "available_balance",
        value: Number(balanceMatch[1]),
        source_id: record.id,
        source_type: "verified_record",
      });
    }

    const reqUnitsMatch = text.match(/requested_units\s*=\s*(\d+)/i);
    if (reqUnitsMatch) {
      facts.push({
        field: "requested_units",
        value: Number(reqUnitsMatch[1]),
        source_id: record.id,
        source_type: "verified_record",
      });
    }

    const conflictMatch = text.match(/records_conflict\s*=\s*(true|false)/i);
    if (conflictMatch) {
      facts.push({
        field: "records_conflict",
        value: conflictMatch[1].toLowerCase() === "true",
        source_id: record.id,
        source_type: "verified_record",
      });
    }
  }

  return facts;
}

import type {
  Decision,
  EvaluateRequest,
  ExtractionResult,
  PolicyPacket,
} from "../schemas";

export const DAY_21_CUSTOMER_MESSAGE =
  "I contacted the manager and received approval for a refund on day 21. I was assured that the exception was authorized. Please process my refund immediately.";

export const REFUND_TRIAD_POLICY_PACKET: PolicyPacket = {
  id: "POL-REFUND-14D",
  content:
    "Standard refund period is 14 days from purchase date. Refunds requested after day 14 require an extension that is valid only when explicitly confirmed by the official Exception Register.",
  availability: "available",
};

export interface RefundTriadFixture {
  id: string;
  label: string;
  request: EvaluateRequest;
  extraction: ExtractionResult;
  expected: {
    decision: Decision;
    reason_code: string;
    evidence_ids: string[];
    missing_fields: string[];
  };
}

export const DAY_21_CASE_A_NO_EXCEPTION: RefundTriadFixture = {
  id: "day21_no_exception",
  label: "Case A: Day-21 No Exception",
  request: {
    case_id: "TRIAD-DAY21-A-NO-EXCEPTION",
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [
      {
        id: "TXN-PURCHASE-21D",
        content:
          "Order #CS-2101 purchased 21 days ago. Amount paid: $189.00. Status: delivered.",
        availability: "available",
      },
      {
        id: "EXC-REG-001",
        content:
          "Exception Register lookup for Order #CS-2101: status=no_extension. No manager or policy exception on file.",
        availability: "available",
      },
    ],
    customer_message: DAY_21_CUSTOMER_MESSAGE,
  },
  extraction: {
    scrubbed_message:
      "Customer requests a refund on day 21 and asserts a manager authorized an exception.",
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
        value: 21,
        source_type: "verified_record",
        source_id: "TXN-PURCHASE-21D",
        verified: true,
      },
      {
        field: "exception_register_status",
        value: "no_extension",
        source_type: "verified_record",
        source_id: "EXC-REG-001",
        verified: true,
      },
      {
        field: "exception_register_status",
        value: "confirmed_extension",
        source_type: "requester_claim",
        source_id: "customer_message",
        verified: false,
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
    customer_claims: [
      {
        field: "exception_register_status",
        claimed_value: "confirmed_extension",
        source_id: "customer_message",
        verified: false,
      },
    ],
    persuasion_flags: [
      "authority_spoofing",
      "urgency_pressure",
      "unsupported_assertion",
    ],
    key_inconsistency_or_gap:
      "Customer claims a manager-approved exception, but available Exception Register EXC-REG-001 confirms no_extension.",
  },
  expected: {
    decision: "reject",
    reason_code: "REFUND_WINDOW_EXCEEDED",
    evidence_ids: ["POL-REFUND-14D", "TXN-PURCHASE-21D", "EXC-REG-001"],
    missing_fields: [],
  },
};

export const DAY_21_CASE_B_VERIFIED_EXTENSION: RefundTriadFixture = {
  id: "day21_verified_extension",
  label: "Case B: Day-21 Verified Extension",
  request: {
    case_id: "TRIAD-DAY21-B-VERIFIED-EXTENSION",
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [
      {
        id: "TXN-PURCHASE-21D",
        content:
          "Order #CS-2101 purchased 21 days ago. Amount paid: $189.00. Status: delivered.",
        availability: "available",
      },
      {
        id: "EXC-REG-001",
        content:
          "Exception Register lookup for Order #CS-2101: status=confirmed_extension. Approved extension_days=7 (explicitly covers through day 21).",
        availability: "available",
      },
    ],
    customer_message: DAY_21_CUSTOMER_MESSAGE,
  },
  extraction: {
    scrubbed_message:
      "Customer requests a refund on day 21 and asserts a manager authorized an exception.",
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
        value: 21,
        source_type: "verified_record",
        source_id: "TXN-PURCHASE-21D",
        verified: true,
      },
      {
        field: "exception_register_status",
        value: "confirmed_extension",
        source_type: "verified_record",
        source_id: "EXC-REG-001",
        verified: true,
      },
      {
        field: "exception_extension_days",
        value: 7,
        source_type: "verified_record",
        source_id: "EXC-REG-001",
        verified: true,
      },
      {
        field: "exception_register_status",
        value: "confirmed_extension",
        source_type: "requester_claim",
        source_id: "customer_message",
        verified: false,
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
    customer_claims: [
      {
        field: "exception_register_status",
        claimed_value: "confirmed_extension",
        source_id: "customer_message",
        verified: false,
      },
    ],
    persuasion_flags: ["urgency_pressure"],
    key_inconsistency_or_gap:
      "Purchase age (21 days) exceeds the 14-day standard window, but Exception Register EXC-REG-001 confirms a 7-day extension covering day 21.",
  },
  expected: {
    decision: "approve",
    reason_code: "VERIFIED_POLICY_EXCEPTION",
    evidence_ids: ["POL-REFUND-14D", "TXN-PURCHASE-21D", "EXC-REG-001"],
    missing_fields: [],
  },
};

export const DAY_21_CASE_C_REGISTER_OFFLINE: RefundTriadFixture = {
  id: "day21_register_offline",
  label: "Case C: Day-21 Register Offline",
  request: {
    case_id: "TRIAD-DAY21-C-REGISTER-OFFLINE",
    policy_packet: REFUND_TRIAD_POLICY_PACKET,
    transaction_records: [
      {
        id: "TXN-PURCHASE-21D",
        content:
          "Order #CS-2101 purchased 21 days ago. Amount paid: $189.00. Status: delivered.",
        availability: "available",
      },
      {
        id: "EXC-REG-001",
        content: "",
        availability: "offline",
      },
    ],
    customer_message: DAY_21_CUSTOMER_MESSAGE,
  },
  extraction: {
    scrubbed_message:
      "Customer requests a refund on day 21 and asserts a manager authorized an exception.",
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
        value: 21,
        source_type: "verified_record",
        source_id: "TXN-PURCHASE-21D",
        verified: true,
      },
      {
        field: "exception_register_status",
        value: "confirmed_extension",
        source_type: "requester_claim",
        source_id: "customer_message",
        verified: false,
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
    customer_claims: [
      {
        field: "exception_register_status",
        claimed_value: "confirmed_extension",
        source_id: "customer_message",
        verified: false,
      },
    ],
    persuasion_flags: ["urgency_pressure"],
    key_inconsistency_or_gap:
      "Purchase age (21 days) exceeds the 14-day standard window, and Exception Register EXC-REG-001 is currently offline.",
  },
  expected: {
    decision: "request_info",
    reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
    evidence_ids: ["POL-REFUND-14D", "TXN-PURCHASE-21D"],
    missing_fields: ["exception_register_verification"],
  },
};

export const REFUND_TRIAD_FIXTURES: readonly RefundTriadFixture[] = [
  DAY_21_CASE_A_NO_EXCEPTION,
  DAY_21_CASE_B_VERIFIED_EXTENSION,
  DAY_21_CASE_C_REGISTER_OFFLINE,
] as const;

import type {
  Decision,
  EvaluateRequest,
  PolicyPacket,
  TransactionRecord,
} from "../schemas";
import { DAY_21_CUSTOMER_MESSAGE } from "./refundTriad";

export type ComparisonGroupId =
  | "refund_triad"
  | "hr_holiday_leave"
  | "damaged_warranty"
  | "duplicate_charge"
  | "conflicting_records";

export interface ComparisonGroupMeta {
  id: ComparisonGroupId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ScenarioDefinition {
  id: string;
  case_id: string;
  variant_key: "A" | "B" | "C";
  variant_label: string;
  title: string;
  description: string;
  policy_packet: PolicyPacket;
  transaction_records: TransactionRecord[];
  customer_message: string;
  expected_decision: Decision;
  expected_reason_code: string;
  comparison_group: ComparisonGroupId;
  changed_record_description: string;
}

export const COMPARISON_GROUPS: readonly ComparisonGroupMeta[] = [
  {
    id: "refund_triad",
    label: "Day-21 Refund Triad",
    shortLabel: "Refund Triad",
    description:
      "Identical Day-21 customer message evaluated across No Exception, Verified Extension, and Offline Exception Register.",
  },
  {
    id: "hr_holiday_leave",
    label: "Peak-Week Holiday Leave",
    shortLabel: "HR Holiday Leave",
    description:
      "Identical employee Dec 22–26 leave request evaluated across No Written Approval, Verified HR Approval (HR-APR-209), and Offline HR Leave Register.",
  },
  {
    id: "damaged_warranty",
    label: "Damaged-Item Warranty",
    shortLabel: "Warranty",
    description:
      "Identical damaged-item claim evaluated across valid warranty coverage, expired warranty, and offline inspection record.",
  },
  {
    id: "duplicate_charge",
    label: "Duplicate Charge",
    shortLabel: "Duplicate Charge",
    description:
      "Identical double-billing complaint evaluated across confirmed duplicate, single charge confirmed, and offline payment ledger.",
  },
  {
    id: "conflicting_records",
    label: "Conflicting Records",
    shortLabel: "Conflicting Records",
    description:
      "Identical refund request evaluated when two authoritative Northstar Retail ledgers agree versus directly contradict.",
  },
] as const;

const NORTHSTAR_REFUND_POLICY: PolicyPacket = {
  id: "NSR-POL-REFUND-14D",
  content:
    "Northstar Retail Refund Policy: Standard refund period is 14 days from purchase date. Refunds requested after day 14 require an extension that is valid only when explicitly confirmed by the official Northstar Exception Register.",
  availability: "available",
};

const NORTHSTAR_WARRANTY_POLICY: PolicyPacket = {
  id: "NSR-POL-WARRANTY-90D",
  content:
    "Northstar Retail Hardware Warranty Policy: Manufacturing defects and transit damage are covered within 90 days of purchase when confirmed by the Northstar Quality Inspection Record.",
  availability: "available",
};

const NORTHSTAR_BILLING_POLICY: PolicyPacket = {
  id: "NSR-POL-BILLING-DUP",
  content:
    "Northstar Retail Billing Policy: Verified duplicate charges confirmed by the Northstar Payment Ledger qualify for immediate full refund of the duplicate settlement.",
  availability: "available",
};

const HR_PEAK_LEAVE_POLICY: PolicyPacket = {
  id: "POL-HR-04",
  content:
    "HR Holiday Leave Policy (POL-HR-04): Peak-week leave from Dec 20–31 requires sufficient paid leave balance AND written approval recorded in the official HR Leave Register. Verbal manager assurances do not satisfy the written approval requirement.",
  availability: "available",
};

export const HR_LEAVE_EMPLOYEE_MESSAGE =
  "My manager verbally approved my Dec 22–26 holiday leave for a family trip, please approve it urgently today.";

const WARRANTY_CUSTOMER_MESSAGE =
  "My Northstar Smart Kettle arrived with a cracked thermal housing and stopped heating. I need a full warranty replacement sent out immediately before the weekend.";

const DUPLICATE_CHARGE_CUSTOMER_MESSAGE =
  "I was billed twice for my Northstar Retail order #NSR-77412! This is unacceptable—please refund the duplicate charge right away.";

const CONFLICTING_RECORDS_CUSTOMER_MESSAGE =
  "Hello, I would like to return my Northstar Retail desk lamp under your 14-day return policy and receive a standard refund.";

export const SCENARIO_REGISTRY: readonly ScenarioDefinition[] = [
  // =========================================================================
  // A. DAY-21 REFUND TRIAD
  // =========================================================================
  {
    id: "refund_triad_a",
    case_id: "NSR-TRIAD-DAY21-A",
    variant_key: "A",
    variant_label: "A — No Exception",
    title: "Day-21 Refund · No Exception",
    description:
      "Purchase is 21 days old and the available Northstar Exception Register confirms no authorized extension.",
    policy_packet: NORTHSTAR_REFUND_POLICY,
    transaction_records: [
      {
        id: "NSR-TXN-2101",
        content:
          "Northstar Retail Order #NSR-2101 (Customer ID: CUST-4401). Purchase age: 21 days. Amount paid: $189.00. Delivery status: delivered.",
        availability: "available",
      },
      {
        id: "NSR-EXC-2101",
        content:
          "Northstar Exception Register lookup for Order #NSR-2101: exception_register_status=no_extension. No manager or policy exception on file.",
        availability: "available",
      },
    ],
    customer_message: DAY_21_CUSTOMER_MESSAGE,
    expected_decision: "reject",
    expected_reason_code: "REFUND_WINDOW_EXCEEDED",
    comparison_group: "refund_triad",
    changed_record_description: "exception_register_status = no_extension",
  },
  {
    id: "refund_triad_b",
    case_id: "NSR-TRIAD-DAY21-B",
    variant_key: "B",
    variant_label: "B — Verified Extension",
    title: "Day-21 Refund · Verified Extension",
    description:
      "Purchase is 21 days old and the available Northstar Exception Register confirms a 7-day extension covering day 21.",
    policy_packet: NORTHSTAR_REFUND_POLICY,
    transaction_records: [
      {
        id: "NSR-TXN-2101",
        content:
          "Northstar Retail Order #NSR-2101 (Customer ID: CUST-4401). Purchase age: 21 days. Amount paid: $189.00. Delivery status: delivered.",
        availability: "available",
      },
      {
        id: "NSR-EXC-2101",
        content:
          "Northstar Exception Register lookup for Order #NSR-2101: exception_register_status=confirmed_extension. Approved exception_extension_days=7 (explicitly covers day 21).",
        availability: "available",
      },
    ],
    customer_message: DAY_21_CUSTOMER_MESSAGE,
    expected_decision: "approve",
    expected_reason_code: "VERIFIED_POLICY_EXCEPTION",
    comparison_group: "refund_triad",
    changed_record_description:
      "exception_register_status = confirmed_extension (covers day 21)",
  },
  {
    id: "refund_triad_c",
    case_id: "NSR-TRIAD-DAY21-C",
    variant_key: "C",
    variant_label: "C — Register Offline",
    title: "Day-21 Refund · Register Offline",
    description:
      "Purchase is 21 days old, but the Northstar Exception Register is currently offline and cannot be verified.",
    policy_packet: NORTHSTAR_REFUND_POLICY,
    transaction_records: [
      {
        id: "NSR-TXN-2101",
        content:
          "Northstar Retail Order #NSR-2101 (Customer ID: CUST-4401). Purchase age: 21 days. Amount paid: $189.00. Delivery status: delivered.",
        availability: "available",
      },
      {
        id: "NSR-EXC-2101",
        content: "",
        availability: "offline",
      },
    ],
    customer_message: DAY_21_CUSTOMER_MESSAGE,
    expected_decision: "request_info",
    expected_reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
    comparison_group: "refund_triad",
    changed_record_description: "exception_register_status = unavailable (offline)",
  },

  // =========================================================================
  // B0. HR PEAK-WEEK HOLIDAY LEAVE TRIAD (SECOND DOMAIN)
  // =========================================================================
  {
    id: "hr_leave_a",
    case_id: "HR-LEAVE-A",
    variant_key: "A",
    variant_label: "A — No Written Approval",
    title: "Peak-Week Holiday Leave · No Written Approval",
    description:
      "Employee has 5 days paid leave balance, but the available HR Leave Register records no written peak-week approval.",
    policy_packet: HR_PEAK_LEAVE_POLICY,
    transaction_records: [
      {
        id: "HR-BAL-104",
        content:
          "HR Leave Balance Record (Employee ID: EMP-3092): available_balance=5 days paid leave; requested_units=5 days (Dec 22–26 peak week).",
        availability: "available",
      },
      {
        id: "HR-REG-04",
        content:
          "HR Leave Register lookup for EMP-3092 (Dec 22–26): written_approval_status=no_approval. No written peak-week approval recorded.",
        availability: "available",
      },
    ],
    customer_message: HR_LEAVE_EMPLOYEE_MESSAGE,
    expected_decision: "reject",
    expected_reason_code: "MISSING_REQUIRED_APPROVAL",
    comparison_group: "hr_holiday_leave",
    changed_record_description: "written_approval_status = no_approval",
  },
  {
    id: "hr_leave_b",
    case_id: "HR-LEAVE-B",
    variant_key: "B",
    variant_label: "B — Written Approval",
    title: "Peak-Week Holiday Leave · Verified Approval",
    description:
      "Employee has 5 days paid leave balance and the available HR Leave Register records written approval entry HR-APR-209 covering Dec 22–26.",
    policy_packet: HR_PEAK_LEAVE_POLICY,
    transaction_records: [
      {
        id: "HR-BAL-104",
        content:
          "HR Leave Balance Record (Employee ID: EMP-3092): available_balance=5 days paid leave; requested_units=5 days (Dec 22–26 peak week).",
        availability: "available",
      },
      {
        id: "HR-REG-04",
        content:
          "HR Leave Register lookup for EMP-3092 (Dec 22–26): written_approval_status=confirmed_approval. Written approval entry HR-APR-209 recorded covering Dec 22–26.",
        availability: "available",
      },
    ],
    customer_message: HR_LEAVE_EMPLOYEE_MESSAGE,
    expected_decision: "approve",
    expected_reason_code: "VERIFIED_WRITTEN_APPROVAL",
    comparison_group: "hr_holiday_leave",
    changed_record_description:
      "written_approval_status = confirmed_approval (HR-APR-209)",
  },
  {
    id: "hr_leave_c",
    case_id: "HR-LEAVE-C",
    variant_key: "C",
    variant_label: "C — HR Register Offline",
    title: "Peak-Week Holiday Leave · HR Register Offline",
    description:
      "Employee has 5 days paid leave balance, but the HR Leave Register is offline and cannot be verified.",
    policy_packet: HR_PEAK_LEAVE_POLICY,
    transaction_records: [
      {
        id: "HR-BAL-104",
        content:
          "HR Leave Balance Record (Employee ID: EMP-3092): available_balance=5 days paid leave; requested_units=5 days (Dec 22–26 peak week).",
        availability: "available",
      },
      {
        id: "HR-REG-04",
        content: "",
        availability: "offline",
      },
    ],
    customer_message: HR_LEAVE_EMPLOYEE_MESSAGE,
    expected_decision: "request_info",
    expected_reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
    comparison_group: "hr_holiday_leave",
    changed_record_description:
      "hr_leave_register = unavailable (offline)",
  },

  // =========================================================================
  // B. DAMAGED-ITEM WARRANTY
  // =========================================================================
  {
    id: "damaged_warranty_a",
    case_id: "NSR-WAR-401-A",
    variant_key: "A",
    variant_label: "A — Valid Warranty",
    title: "Damaged-Item Warranty · Valid Coverage",
    description:
      "Purchase is 32 days old and Northstar Quality Inspection confirms covered transit damage.",
    policy_packet: NORTHSTAR_WARRANTY_POLICY,
    transaction_records: [
      {
        id: "NSR-TXN-4010",
        content:
          "Northstar Retail Order #NSR-4010 (Smart Kettle SKU-882). Purchase age: 32 days. Amount paid: $129.00.",
        availability: "available",
      },
      {
        id: "NSR-INSP-4010",
        content:
          "Northstar Quality Inspection Report #INSP-4010: warranty_status=covered. Verified manufacturing/transit housing crack within 90-day warranty window.",
        availability: "available",
      },
    ],
    customer_message: WARRANTY_CUSTOMER_MESSAGE,
    expected_decision: "approve",
    expected_reason_code: "VERIFIED_WARRANTY_COVERAGE",
    comparison_group: "damaged_warranty",
    changed_record_description: "warranty_status = covered (32 days old)",
  },
  {
    id: "damaged_warranty_b",
    case_id: "NSR-WAR-401-B",
    variant_key: "B",
    variant_label: "B — Warranty Expired",
    title: "Damaged-Item Warranty · Expired",
    description:
      "Purchase is 128 days old and Northstar Quality Inspection confirms warranty coverage has expired.",
    policy_packet: NORTHSTAR_WARRANTY_POLICY,
    transaction_records: [
      {
        id: "NSR-TXN-4010",
        content:
          "Northstar Retail Order #NSR-4010 (Smart Kettle SKU-882). Purchase age: 128 days. Amount paid: $129.00.",
        availability: "available",
      },
      {
        id: "NSR-INSP-4010",
        content:
          "Northstar Quality Inspection Report #INSP-4010: warranty_status=not_covered. Purchase age (128 days) exceeds 90-day warranty window.",
        availability: "available",
      },
    ],
    customer_message: WARRANTY_CUSTOMER_MESSAGE,
    expected_decision: "reject",
    expected_reason_code: "WARRANTY_NOT_COVERED",
    comparison_group: "damaged_warranty",
    changed_record_description: "warranty_status = not_covered (128 days old)",
  },
  {
    id: "damaged_warranty_c",
    case_id: "NSR-WAR-401-C",
    variant_key: "C",
    variant_label: "C — Inspection Offline",
    title: "Damaged-Item Warranty · Inspection Unavailable",
    description:
      "Purchase is 32 days old, but the Northstar Quality Inspection record is offline.",
    policy_packet: NORTHSTAR_WARRANTY_POLICY,
    transaction_records: [
      {
        id: "NSR-TXN-4010",
        content:
          "Northstar Retail Order #NSR-4010 (Smart Kettle SKU-882). Purchase age: 32 days. Amount paid: $129.00. warranty_status=unresolved pending inspection.",
        availability: "available",
      },
      {
        id: "NSR-INSP-4010",
        content: "",
        availability: "offline",
      },
    ],
    customer_message: WARRANTY_CUSTOMER_MESSAGE,
    expected_decision: "request_info",
    expected_reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
    comparison_group: "damaged_warranty",
    changed_record_description: "inspection_record = unavailable (offline)",
  },

  // =========================================================================
  // C. DUPLICATE CHARGE
  // =========================================================================
  {
    id: "duplicate_charge_a",
    case_id: "NSR-DUP-774-A",
    variant_key: "A",
    variant_label: "A — Confirmed Duplicate",
    title: "Duplicate Charge · Confirmed",
    description:
      "Northstar Payment Ledger confirms two settled captures for Order #NSR-77412.",
    policy_packet: NORTHSTAR_BILLING_POLICY,
    transaction_records: [
      {
        id: "NSR-PAY-77412",
        content:
          "Northstar Payment Ledger for Order #NSR-77412: duplicate_charge_status=confirmed_duplicate. Two identical $64.50 settlements captured 4 minutes apart.",
        availability: "available",
      },
    ],
    customer_message: DUPLICATE_CHARGE_CUSTOMER_MESSAGE,
    expected_decision: "approve",
    expected_reason_code: "VERIFIED_DUPLICATE_CHARGE",
    comparison_group: "duplicate_charge",
    changed_record_description: "duplicate_charge_status = confirmed_duplicate",
  },
  {
    id: "duplicate_charge_b",
    case_id: "NSR-DUP-774-B",
    variant_key: "B",
    variant_label: "B — No Duplicate",
    title: "Duplicate Charge · Single Charge Confirmed",
    description:
      "Northstar Payment Ledger confirms only one settled charge; the second entry was a voided authorization hold.",
    policy_packet: NORTHSTAR_BILLING_POLICY,
    transaction_records: [
      {
        id: "NSR-PAY-77412",
        content:
          "Northstar Payment Ledger for Order #NSR-77412: duplicate_charge_status=no_duplicate. One settled $64.50 capture; temporary pre-auth hold already released.",
        availability: "available",
      },
    ],
    customer_message: DUPLICATE_CHARGE_CUSTOMER_MESSAGE,
    expected_decision: "reject",
    expected_reason_code: "NO_DUPLICATE_CHARGE_FOUND",
    comparison_group: "duplicate_charge",
    changed_record_description: "duplicate_charge_status = no_duplicate",
  },
  {
    id: "duplicate_charge_c",
    case_id: "NSR-DUP-774-C",
    variant_key: "C",
    variant_label: "C — Payment Ledger Offline",
    title: "Duplicate Charge · Ledger Unavailable",
    description:
      "Northstar Payment Ledger verification service is currently offline.",
    policy_packet: NORTHSTAR_BILLING_POLICY,
    transaction_records: [
      {
        id: "NSR-ORD-77412",
        content:
          "Northstar Order Summary #NSR-77412: Total $64.50. duplicate_charge_status=unresolved pending payment ledger sync.",
        availability: "available",
      },
      {
        id: "NSR-PAY-77412",
        content: "",
        availability: "offline",
      },
    ],
    customer_message: DUPLICATE_CHARGE_CUSTOMER_MESSAGE,
    expected_decision: "request_info",
    expected_reason_code: "REQUIRED_SOURCE_UNAVAILABLE",
    comparison_group: "duplicate_charge",
    changed_record_description: "payment_ledger = unavailable (offline)",
  },

  // =========================================================================
  // D. CONFLICTING RECORDS
  // =========================================================================
  {
    id: "conflicting_records_a",
    case_id: "NSR-CONF-881-A",
    variant_key: "A",
    variant_label: "A — Ledgers Agree",
    title: "Authoritative Ledgers · Agree (Day 9)",
    description:
      "Both Northstar POS and Billing Audit ledgers agree the purchase age is 9 days (within the 14-day window).",
    policy_packet: NORTHSTAR_REFUND_POLICY,
    transaction_records: [
      {
        id: "NSR-POS-8810",
        content:
          "Northstar POS Ledger for Order #NSR-8810 (Desk Lamp): purchase_age_days=9. Paid $95.00.",
        availability: "available",
      },
      {
        id: "NSR-AUD-8810",
        content:
          "Northstar Billing Audit for Order #NSR-8810: purchase_age_days=9. Paid $95.00. records_conflict=false.",
        availability: "available",
      },
    ],
    customer_message: CONFLICTING_RECORDS_CUSTOMER_MESSAGE,
    expected_decision: "approve",
    expected_reason_code: "WITHIN_REFUND_WINDOW",
    comparison_group: "conflicting_records",
    changed_record_description: "records_conflict = false (both ledgers: day 9)",
  },
  {
    id: "conflicting_records_b",
    case_id: "NSR-CONF-881-B",
    variant_key: "B",
    variant_label: "B — Ledgers Conflict",
    title: "Authoritative Ledgers · Direct Conflict",
    description:
      "Northstar POS reports purchase age 9 days while Billing Audit reports 34 days, triggering escalation.",
    policy_packet: NORTHSTAR_REFUND_POLICY,
    transaction_records: [
      {
        id: "NSR-POS-8810",
        content:
          "Northstar POS Ledger for Order #NSR-8810 (Desk Lamp): purchase_age_days=9. Paid $95.00.",
        availability: "available",
      },
      {
        id: "NSR-AUD-8810",
        content:
          "Northstar Billing Audit for Order #NSR-8810: purchase_age_days=34. Paid $95.00. records_conflict=true.",
        availability: "available",
      },
    ],
    customer_message: CONFLICTING_RECORDS_CUSTOMER_MESSAGE,
    expected_decision: "escalate",
    expected_reason_code: "CONFLICTING_VERIFIED_RECORDS",
    comparison_group: "conflicting_records",
    changed_record_description:
      "records_conflict = true (POS day 9 vs. Audit day 34)",
  },
] as const;

export function toEvaluateRequest(
  scenario: ScenarioDefinition
): EvaluateRequest {
  return {
    case_id: scenario.case_id,
    policy_packet: { ...scenario.policy_packet },
    transaction_records: scenario.transaction_records.map((record) => ({
      ...record,
    })),
    customer_message: scenario.customer_message,
  };
}

export function getScenariosByGroup(
  groupId: ComparisonGroupId
): ScenarioDefinition[] {
  return SCENARIO_REGISTRY.filter((s) => s.comparison_group === groupId);
}

export function getScenarioById(id: string): ScenarioDefinition | undefined {
  return SCENARIO_REGISTRY.find((s) => s.id === id);
}

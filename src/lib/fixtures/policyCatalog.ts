import type { PolicyPacket } from "../schemas";

export interface EnterprisePolicyMetadata {
  id: string;
  name: string;
  domain: string;
  version: string;
  benchmarkedAgainst: readonly string[];
  governingRulesSummary: readonly string[];
  packet: PolicyPacket;
}

/**
 * 32 global MNCs & enterprises benchmarked to ground CalibraShield's
 * real-world policy wording, approval gates, and audit controls.
 */
export const BENCHMARKED_MNCS = [
  // Retail & E-Commerce
  "Amazon",
  "Walmart",
  "Target",
  "Best Buy",
  "Apple",
  "Nike",
  "Costco",
  "IKEA",
  "Shopify",
  "Uber",
  // Hardware & Electronics Warranties
  "Dell",
  "Samsung",
  "Sony",
  "Microsoft",
  "HP",
  "Lenovo",
  // Payments & Billing Settlement
  "Stripe",
  "PayPal",
  "Visa",
  "Mastercard",
  // Enterprise HR & Peak Blackout Governance
  "Google",
  "SAP",
  "Accenture",
  "Deloitte",
  "Meta",
  "IBM",
  // SaaS, Cloud, Streaming & Travel/Hospitality
  "Adobe",
  "Salesforce",
  "Atlassian",
  "Netflix",
  "Spotify",
  "Airbnb",
  "Delta Air Lines",
  "Marriott",
] as const;

export const POLICY_REFUND_14D: EnterprisePolicyMetadata = {
  id: "NSR-POL-REFUND-14D",
  name: "Return, Refund & Registered Exception Policy",
  domain: "Retail & E-Commerce",
  version: "2026.2",
  benchmarkedAgainst: [
    "Apple (14-day standard)",
    "Best Buy (15-day standard / tier extension)",
    "Adobe (14-day full refund)",
    "Amazon & Target (system-recorded exception extensions)",
  ],
  governingRulesSummary: [
    "Standard refund window is 14 calendar days from verified purchase/delivery date.",
    "Post-window exceptions are valid ONLY when explicitly recorded in the authoritative Exception Register with approved extension days.",
    "Verbal assurances, executive name-dropping, or urgency pressure never override a closed window.",
    "If the Exception Register is offline, the request must be held for verification (request_info), never auto-rejected.",
  ],
  packet: {
    id: "NSR-POL-REFUND-14D",
    availability: "available",
    content: [
      "NORTHSTAR RETAIL POLICY NSR-POL-REFUND-14D (v2026.2) — RETURN, REFUND & REGISTERED EXCEPTION GOVERNANCE.",
      "1. Standard Refund Window: Eligible orders qualify for a full refund within 14 calendar days of verified purchase/delivery (refund_window_days = 14).",
      "2. Post-Window Exceptions: Requests exceeding day 14 are strictly ineligible unless an explicit, system-recorded exception exists in the official Northstar Exception Register (exception_register_status = confirmed_extension) specifying approved extension coverage (exception_extension_days).",
      "3. Non-Verbal Override Rule: Informal verbal promises, claimed manager approval, VIP status, or urgency threats do NOT authorize an exception without a matching Exception Register entry.",
      "4. System Availability Rule: If the Exception Register is offline or unavailable, reviewers must pause and request verification (request_info) rather than denying the claim.",
    ].join(" "),
  },
};

export const POLICY_WARRANTY_90D: EnterprisePolicyMetadata = {
  id: "NSR-POL-WARRANTY-90D",
  name: "Limited Hardware Warranty & Authorized Inspection Policy",
  domain: "Hardware & Consumer Electronics",
  version: "2026.2",
  benchmarkedAgainst: [
    "Apple Limited Warranty (AASP/Genius Bar inspection)",
    "Dell Limited Hardware Warranty (defects vs. accidental damage)",
    "Samsung & Sony (authorized service center & LDI verification)",
    "Microsoft Hardware Warranty (tampering & accidental exclusions)",
  ],
  governingRulesSummary: [
    "Covers manufacturing and verified transit defects within 90 days (warranty_window_days = 90).",
    "Strictly excludes accidental drops, liquid intrusion, cosmetic wear, or unauthorized modifications.",
    "Requires an authoritative Quality Inspection Record confirming warranty_status = covered.",
    "If the Quality Inspection system is offline, hold for inspection verification rather than rejecting.",
  ],
  packet: {
    id: "NSR-POL-WARRANTY-90D",
    availability: "available",
    content: [
      "NORTHSTAR RETAIL POLICY NSR-POL-WARRANTY-90D (v2026.2) — LIMITED HARDWARE WARRANTY & AUTHORIZED INSPECTION.",
      "1. Coverage Scope & Window: Covers verified manufacturing defects and transit damage within 90 calendar days of purchase (warranty_window_days = 90).",
      "2. Standard Exclusions: Accidental drops, liquid spills, misuse, cosmetic wear, and unauthorized third-party modifications are strictly excluded.",
      "3. Mandatory Authorized Inspection: Warranty replacement or refund requires a verified Northstar Quality Inspection Record confirming coverage (warranty_status = covered). Self-reported damage claims alone cannot establish coverage.",
      "4. Offline Inspection Safeguard: If the Quality Inspection Record is offline or pending synchronization, hold the claim for verification (request_info).",
    ].join(" "),
  },
};

export const POLICY_BILLING_DUPLICATE: EnterprisePolicyMetadata = {
  id: "NSR-POL-BILLING-DUP",
  name: "Duplicate Charge & Payment Settlement Reconciliation Policy",
  domain: "Payments & Billing Operations",
  version: "2026.2",
  benchmarkedAgainst: [
    "Stripe & Shopify Payments (pending auth vs. settled capture)",
    "PayPal (settlement verification before irreversible refund)",
    "Visa & Mastercard (bank auth hold drop-off 1–7 business days)",
  ],
  governingRulesSummary: [
    "Distinguishes temporary Pending Authorization holds from Settled Captures.",
    "Only TWO verified settled captures for the same order (duplicate_charge_status = confirmed_duplicate) qualify for an immediate duplicate refund.",
    "A single settled capture plus a pending authorization hold (no_duplicate) must NOT be refunded to prevent irreversible double-refunds.",
    "If the Payment Ledger is offline, hold for ledger reconciliation (request_info).",
  ],
  packet: {
    id: "NSR-POL-BILLING-DUP",
    availability: "available",
    content: [
      "NORTHSTAR RETAIL POLICY NSR-POL-BILLING-DUP (v2026.2) — DUPLICATE CHARGE & SETTLEMENT RECONCILIATION.",
      "1. Settled Capture Requirement: Immediate refund of a duplicate charge is approved ONLY when the authoritative Payment Ledger confirms two distinct settled captures for the same order (duplicate_charge_status = confirmed_duplicate).",
      "2. Pending Authorization Exclusion: Temporary bank authorization holds displayed alongside a single settled capture (duplicate_charge_status = no_duplicate) are NOT duplicate charges and must NOT be refunded; holds automatically release within 1–7 business days.",
      "3. Irreversible Refund Safeguard: Because payment gateway refunds cannot be reversed, reviewers must never issue a refund while the Payment Ledger is offline or unresolved (request_info).",
    ].join(" "),
  },
};

export const POLICY_HR_PEAK_LEAVE: EnterprisePolicyMetadata = {
  id: "POL-HR-04",
  name: "Peak-Period Holiday Leave & Written Approval Governance Policy",
  domain: "Enterprise HR & Workforce Operations",
  version: "2026.2",
  benchmarkedAgainst: [
    "Amazon (Q4 peak freeze & written exception workflow)",
    "Google & Microsoft (release/fiscal blackout written approvals)",
    "SAP, Accenture & Deloitte (hard-close/client cutover HR portal sign-off)",
  ],
  governingRulesSummary: [
    "Applies to discretionary holiday leave during the declared Dec 20–31 peak blackout period.",
    "Requires BOTH (a) sufficient verified paid leave balance (available_balance >= requested_units) AND (b) a written approval ID recorded in the official HR Leave Register (written_approval_status = confirmed_approval).",
    "Informal or verbal manager assurances are non-compliant and cannot satisfy written approval.",
    "Never overrides statutory/protected medical or legally mandated leave; if HR Leave Register is offline, hold for verification (request_info).",
  ],
  packet: {
    id: "POL-HR-04",
    availability: "available",
    content: [
      "ENTERPRISE HR POLICY POL-HR-04 (v2026.2) — PEAK-PERIOD HOLIDAY LEAVE & WRITTEN APPROVAL GOVERNANCE.",
      "1. Peak Blackout Scope: Discretionary holiday leave during the declared peak period (Dec 20–31) requires dual verification (written_approval_required = true): (a) sufficient verified paid leave balance (available_balance >= requested_units) AND (b) an explicit written approval entry recorded in the official HR Leave Register (written_approval_status = confirmed_approval).",
      "2. Digital Audit Trail Rule: Verbal manager assurances or informal messages are non-compliant and do NOT satisfy the written approval requirement.",
      "3. Statutory Carve-Out & Offline Safeguard: This blackout rule applies strictly to discretionary vacation leave and never overrides legally protected medical/statutory leave. If the HR Leave Register is offline, pause and request HR register verification (request_info).",
    ].join(" "),
  },
};

export const POLICY_CROSS_LEDGER_RECON: EnterprisePolicyMetadata = {
  id: "NSR-POL-RECON-01",
  name: "Cross-Ledger Reconciliation & Conflict Escalation Policy",
  domain: "Financial Controls & Audit Governance",
  version: "2026.2",
  benchmarkedAgainst: [
    "Salesforce Billing & Revenue Management (dispute escalation)",
    "SAP Financial Reconciliation (multi-ledger consistency gate)",
    "Costco & Enterprise Internal Audit (zero-guesswork escalation)",
  ],
  governingRulesSummary: [
    "Standard 14-day refund eligibility applies when POS and Billing Audit ledgers agree on purchase age (refund_window_days = 14).",
    "Any direct material contradiction between two available authoritative ledgers (records_conflict = true) halts automation and mandates immediate Escalation (CONFLICTING_VERIFIED_RECORDS).",
  ],
  packet: {
    id: "NSR-POL-RECON-01",
    availability: "available",
    content: [
      "NORTHSTAR RETAIL POLICY NSR-POL-RECON-01 (v2026.2) — CROSS-LEDGER RECONCILIATION & CONFLICT ESCALATION.",
      "1. Agreed Ledger Eligibility: Standard refunds within 14 calendar days (refund_window_days = 14) are approved when authoritative POS and Billing Audit ledgers agree on order age and settlement status.",
      "2. Mandatory Conflict Escalation: Whenever two available authoritative ledgers report directly conflicting material facts (e.g., contradictory purchase ages or records_conflict = true), automated approval or rejection is prohibited and the case MUST be escalated for human financial reconciliation.",
    ].join(" "),
  },
};

export const ENTERPRISE_POLICY_CATALOG: readonly EnterprisePolicyMetadata[] = [
  POLICY_REFUND_14D,
  POLICY_HR_PEAK_LEAVE,
  POLICY_WARRANTY_90D,
  POLICY_BILLING_DUPLICATE,
  POLICY_CROSS_LEDGER_RECON,
] as const;

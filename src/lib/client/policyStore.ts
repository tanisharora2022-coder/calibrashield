import type { EnterprisePolicyMetadata } from "@/lib/fixtures/policyCatalog";
import { ENTERPRISE_POLICY_CATALOG } from "@/lib/fixtures/policyCatalog";

export const POLICY_STORAGE_KEY = "calibrashield_b2b_policies_v1";

export interface ManagedPolicy {
  id: string;
  name: string;
  topicLabel: string;
  domain: string;
  version: string;
  benchmarkedAgainst: string[];
  governingRulesSummary: string[];
  content: string;
  availability: "available" | "offline";
  isCustom?: boolean;
  modifiedLocally?: boolean;
}

const DEFAULT_TOPIC_MAP: Record<string, string> = {
  "NSR-POL-REFUND-14D": "Refund",
  "NSR-POL-WARRANTY-90D": "Warranty",
  "NSR-POL-BILLING-DUP": "Duplicate Charge",
  "POL-HR-04": "HR Holiday Leave",
  "NSR-POL-RECON-01": "Ledger Conflict",
};

export function getDefaultManagedPolicies(): ManagedPolicy[] {
  return ENTERPRISE_POLICY_CATALOG.map((item: EnterprisePolicyMetadata) => ({
    id: item.id,
    name: item.name,
    topicLabel: DEFAULT_TOPIC_MAP[item.id] ?? item.domain,
    domain: item.domain,
    version: item.version,
    benchmarkedAgainst: [...item.benchmarkedAgainst],
    governingRulesSummary: [...item.governingRulesSummary],
    content: item.packet.content,
    availability: item.packet.availability,
    isCustom: false,
    modifiedLocally: false,
  }));
}

export function loadFrontendPolicies(): ManagedPolicy[] {
  if (typeof window === "undefined") {
    return getDefaultManagedPolicies();
  }
  try {
    const raw = window.localStorage.getItem(POLICY_STORAGE_KEY);
    if (!raw) return getDefaultManagedPolicies();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return getDefaultManagedPolicies();
    }
    return parsed as ManagedPolicy[];
  } catch {
    return getDefaultManagedPolicies();
  }
}

export function saveFrontendPolicies(policies: ManagedPolicy[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(policies));
}

export function resetFrontendPolicies(): ManagedPolicy[] {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(POLICY_STORAGE_KEY);
  }
  return getDefaultManagedPolicies();
}

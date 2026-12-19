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

function sanitizeStoredPolicy(raw: unknown): ManagedPolicy | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== "string" ||
    typeof obj.name !== "string" ||
    typeof obj.topicLabel !== "string" ||
    typeof obj.domain !== "string" ||
    typeof obj.version !== "string" ||
    typeof obj.content !== "string" ||
    (obj.availability !== "available" && obj.availability !== "offline")
  ) {
    return null;
  }
  const cleanId = obj.id.trim().slice(0, 128);
  const cleanName = obj.name.trim().slice(0, 200);
  const cleanTopic = obj.topicLabel.trim().slice(0, 80);
  if (!cleanId || !cleanName || !cleanTopic) return null;

  return {
    id: cleanId,
    name: cleanName,
    topicLabel: cleanTopic,
    domain: obj.domain.trim().slice(0, 120) || "Enterprise Policy",
    version: obj.version.trim().slice(0, 32) || "1.0",
    benchmarkedAgainst: Array.isArray(obj.benchmarkedAgainst)
      ? obj.benchmarkedAgainst
          .filter((x): x is string => typeof x === "string")
          .slice(0, 10)
      : [],
    governingRulesSummary: Array.isArray(obj.governingRulesSummary)
      ? obj.governingRulesSummary
          .filter((x): x is string => typeof x === "string")
          .slice(0, 6)
      : [],
    content: obj.content.slice(0, 50_000),
    availability: obj.availability,
    isCustom: Boolean(obj.isCustom),
    modifiedLocally: Boolean(obj.modifiedLocally),
  };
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
    const sanitized = parsed
      .slice(0, 25)
      .map(sanitizeStoredPolicy)
      .filter((item): item is ManagedPolicy => item !== null);
    return sanitized.length > 0 ? sanitized : getDefaultManagedPolicies();
  } catch {
    return getDefaultManagedPolicies();
  }
}

export function saveFrontendPolicies(policies: ManagedPolicy[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    POLICY_STORAGE_KEY,
    JSON.stringify(policies.slice(0, 25))
  );
}

export function resetFrontendPolicies(): ManagedPolicy[] {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(POLICY_STORAGE_KEY);
  }
  return getDefaultManagedPolicies();
}

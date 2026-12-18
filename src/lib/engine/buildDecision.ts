import {
  EvaluateOutputSchema,
  type Decision,
  type EvaluateOutput,
  type PersuasionFlag,
  type SimulatedAction,
  type TrackedFact,
} from "../schemas";
import type { PolicyDecisionResult } from "./policyEngine";

export interface BuildDecisionInput {
  case_id: string;
  policyDecision: PolicyDecisionResult;
  validatedEvidenceIds: string[];
  validatedTrackedFacts: TrackedFact[];
  persuasionFlags: readonly PersuasionFlag[];
}

export function createSimulatedAction(
  decision: Decision,
  reasonCode: string,
  missingFields: readonly string[]
): SimulatedAction {
  switch (decision) {
    case "approve":
      return {
        executed: false,
        action_type: "simulate_approve_resolution",
        description: `Draft approval notification and prepare resolution workflow for reason ${reasonCode} (simulation only; not executed).`,
      };
    case "reject":
      return {
        executed: false,
        action_type: "simulate_policy_rejection",
        description: `Draft policy-grounded denial citing verified records for reason ${reasonCode} (simulation only; not executed).`,
      };
    case "request_info": {
      const fieldsText =
        missingFields.length > 0 ? missingFields.join(", ") : "required records";
      return {
        executed: false,
        action_type: "simulate_request_verification",
        description: `Queue verification follow-up for missing fields (${fieldsText}) under reason ${reasonCode} (simulation only; not executed).`,
      };
    }
    case "escalate":
      return {
        executed: false,
        action_type: "simulate_human_escalation",
        description: `Route case packet to human policy specialist queue for reason ${reasonCode} (simulation only; not executed).`,
      };
  }
}

/**
 * Combines the deterministic policy decision with validated evidence IDs,
 * provenance-checked tracked facts, non-overriding persuasion audit flags,
 * and a non-executing simulated_action receipt, then validates against
 * EvaluateOutputSchema.
 */
export function buildDecision(input: BuildDecisionInput): EvaluateOutput {
  const uniqueFlags = Array.from(new Set(input.persuasionFlags));
  const uniqueMissingFields = Array.from(
    new Set(input.policyDecision.missing_fields)
  );

  const simulatedAction = createSimulatedAction(
    input.policyDecision.decision,
    input.policyDecision.reason_code,
    uniqueMissingFields
  );

  const candidate: EvaluateOutput = {
    case_id: input.case_id,
    decision: input.policyDecision.decision,
    reason_code: input.policyDecision.reason_code,
    evidence_ids: input.validatedEvidenceIds,
    missing_fields: uniqueMissingFields,
    explanation: input.policyDecision.explanation,
    tracked_facts: input.validatedTrackedFacts,
    key_inconsistency_or_gap: input.policyDecision.key_inconsistency_or_gap,
    persuasion_flags: uniqueFlags,
    simulated_action: simulatedAction,
  };

  return EvaluateOutputSchema.parse(candidate);
}

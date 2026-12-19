import type { AnalyzeCaseResult, ProofAnalysisResult } from "../ai";
import {
  EvaluateOutputSchema,
  type EvaluateOutput,
  type EvaluateRequest,
} from "../schemas";
import { buildDecision } from "./buildDecision";
import { validateDecisionEvidence } from "./evidenceValidator";
import { evaluatePolicy, type DecisionTrace } from "./policyEngine";

export interface CalibrationRouterInput {
  request: EvaluateRequest;
  analysis: AnalyzeCaseResult;
  proofAnalysis?: ProofAnalysisResult;
  proofAnalyses?: ProofAnalysisResult[];
  expectedProofCount?: number;
}

export interface CalibrationRouterResult {
  output: EvaluateOutput;
  decision_trace?: DecisionTrace;
}

/**
 * Produces a safe, schema-valid escalation output when upstream AI extraction
 * fails. Never invents evidence IDs and never fabricates an approval or rejection.
 */
export function buildAnalysisUnavailableFallback(
  caseId: string,
  errorCode?: string
): EvaluateOutput {
  const gapDetail = errorCode
    ? `Automated structured extraction failed with error code ${errorCode}.`
    : "Automated structured extraction was unavailable.";

  return EvaluateOutputSchema.parse({
    case_id: caseId,
    decision: "escalate",
    reason_code: "AI_ANALYSIS_UNAVAILABLE",
    evidence_ids: [],
    missing_fields: ["structured_case_extraction"],
    explanation:
      "Automated structured extraction could not be completed because upstream AI analysis was unavailable. The case has been escalated for manual human review without issuing an automated approval or rejection.",
    tracked_facts: [],
    key_inconsistency_or_gap: gapDetail,
    persuasion_flags: [],
    simulated_action: {
      executed: false,
      action_type: "simulate_human_escalation",
      description:
        "Route case packet to human reviewer because AI structured extraction was unavailable (simulation only; not executed).",
    },
  });
}

/**
 * Calibration router:
 * 1. Handles upstream AI extraction failure with a safe schema-valid escalate fallback.
 * 2. Executes the pure deterministic policy engine.
 * 3. Strictly validates all evidence IDs and tracked fact provenance against the request.
 * 4. Assembles and validates the final EvaluateOutput contract.
 */
export function routeCalibration(
  input: CalibrationRouterInput
): EvaluateOutput {
  return routeCalibrationWithTrace(input).output;
}

export function routeCalibrationWithTrace(
  input: CalibrationRouterInput
): CalibrationRouterResult {
  if (!input.analysis.ok) {
    return {
      output: buildAnalysisUnavailableFallback(
        input.request.case_id,
        input.analysis.error.code
      ),
    };
  }

  // Never allow a verdict to pass when the user uploaded proof file(s) whose
  // multimodal authenticity/forensic verification failed to complete.
  const expectedProofs = input.expectedProofCount ?? 0;
  const completedProofs =
    input.proofAnalyses?.length ?? (input.proofAnalysis ? 1 : 0);
  if (expectedProofs > 0 && completedProofs < expectedProofs) {
    const failedProofOutput = EvaluateOutputSchema.parse({
      case_id: input.request.case_id,
      decision: "escalate",
      reason_code: "PROOF_VERIFICATION_UNAVAILABLE",
      evidence_ids: [],
      missing_fields: ["proof_forensic_verification"],
      explanation:
        "One or more uploaded proof files could not be verified by the multimodal authenticity and patch-detection engine. No automated approval or rejection is permitted before proof verification completes, so this request has been escalated for review.",
      tracked_facts: [],
      key_inconsistency_or_gap: `Uploaded proof verification incomplete (${completedProofs}/${expectedProofs} verified).`,
      persuasion_flags: input.analysis.extraction.persuasion_flags,
      simulated_action: {
        executed: false,
        action_type: "simulate_human_escalation",
        description:
          "Hold request and route uploaded proof for manual verification because automated proof inspection did not complete (simulation only; not executed).",
      },
    });
    return { output: failedProofOutput };
  }

  const extraction = input.analysis.extraction;

  const policyDecision = evaluatePolicy({
    policy_packet: input.request.policy_packet,
    transaction_records: input.request.transaction_records,
    customer_message: input.request.customer_message,
    extraction,
    proof_analysis: input.proofAnalysis,
    proof_analyses: input.proofAnalyses,
  });

  const validatedEvidence = validateDecisionEvidence({
    policy_packet: input.request.policy_packet,
    transaction_records: input.request.transaction_records,
    proof_attachment_id: input.request.proof_attachment?.id,
    proof_attachment_ids: input.request.proof_attachments?.map((p) => p.id),
    candidate_evidence_ids: policyDecision.evidence_ids,
    tracked_facts: extraction.tracked_facts,
  });

  // Consistency check: request_info must specify at least one missing field
  const normalizedPolicyDecision =
    policyDecision.decision === "request_info" &&
    policyDecision.missing_fields.length === 0
      ? {
          ...policyDecision,
          missing_fields: ["required_verification_record"],
        }
      : policyDecision;

  return {
    output: buildDecision({
      case_id: input.request.case_id,
      policyDecision: normalizedPolicyDecision,
      validatedEvidenceIds: validatedEvidence.evidence_ids,
      validatedTrackedFacts: validatedEvidence.tracked_facts,
      persuasionFlags: extraction.persuasion_flags,
    }),
    decision_trace: policyDecision.decision_trace,
  };
}

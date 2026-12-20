export {
  evaluateGenericUnseenDomain,
  extractGenericKeyValueFacts,
  type GenericEvaluationOutcome,
} from "./genericRuleEvaluator";

export {
  filterSupersededEntries,
  resolveEffectivePolicyContent,
  resolveRecordPrecedence,
  type AuthoritativeRecordPrecedence,
} from "./recordPrecedence";

export {
  compileCustomPolicyRules,
  type CompiledCustomPolicyRules,
} from "./policyCompiler";

export {
  crossCheckProofsAgainstRecords,
  type ReceiptCrossCheckItem,
  type ReceiptCrossCheckSummary,
} from "./receiptCrossCheck";

export {
  validateDecisionEvidence,
  verifyFactValueAgainstSource,
  type EvidenceValidationInput,
  type ValidatedEvidenceResult,
} from "./evidenceValidator";

export {
  evaluatePolicy,
  type DecisionTrace,
  type PolicyDecisionResult,
  type PolicyEngineInput,
  type RuleCheckTraceItem,
} from "./policyEngine";

export {
  extractAuthoritativeStructuredFacts,
  resolvePolicyBinding,
  type DeterministicExtractedFact,
  type PolicyBinding,
  type PolicyFamily,
} from "./policyBinding";

export {
  buildDecision,
  createSimulatedAction,
  type BuildDecisionInput,
} from "./buildDecision";

export {
  buildAnalysisUnavailableFallback,
  routeCalibration,
  routeCalibrationWithTrace,
  type CalibrationRouterInput,
  type CalibrationRouterResult,
} from "./calibrationRouter";

export {
  executeEvaluatePipeline,
  type EvaluatePipelineOptions,
  type EvaluatePipelineResponse,
  type StageTimingsMs,
} from "./evaluatePipeline";

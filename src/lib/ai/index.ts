export {
  AIExtractionError,
  DEFAULT_AI_TIMEOUT_MS,
  MAX_ALLOWED_RETRIES,
  executeStructuredWithFallback,
  normalizeProviderError,
  parseAndValidateStructuredJson,
  type AIErrorCode,
  type AIProvider,
  type AIProviderName,
  type AIValidationIssueSummary,
  type ProviderExecutionResult,
  type SerializedAIError,
  type StructuredGenerationRequest,
} from "./provider";

export { GeminiProvider, createGeminiProvider } from "./gemini";
export { GroqProvider, createGroqProvider } from "./groq";

export {
  EXTRACTOR_SYSTEM_INSTRUCTION,
  buildSeparatedCasePrompt,
  enforceStrictProvenance,
  escapeXml,
  extractCaseData,
  resolveDefaultProviders,
  type AIChannelOptions,
  type ExtractorInput,
} from "./extractor";

export {
  DECEPTION_RADAR_SYSTEM_INSTRUCTION,
  DeceptionRadarResultSchema,
  analyzePersuasion,
  type DeceptionRadarResult,
} from "./deceptionRadar";

export {
  analyzeCase,
  type AnalyzeCaseMetadata,
  type AnalyzeCaseOptions,
  type AnalyzeCaseResult,
} from "./analyzeCase";

export {
  computeExactPurchaseAgeDays,
  parseCurrencyAmount,
  verifyReceiptArithmetic,
  type ArithmeticCheckResult,
  type DateCheckResult,
} from "./receiptMath";

export {
  ProofAnalysisResultSchema,
  ProofAuthenticityStatusSchema,
  ProofDocumentTypeSchema,
  ProofExtractedFieldsSchema,
  analyzeProofAttachments,
  analyzeProofImage,
  inspectProofBinaryForensics,
  type ProofAnalysisOutcome,
  type ProofAnalysisResult,
  type ProofAuthenticityStatus,
  type ProofVisionAdapter,
} from "./proofAnalyzer";

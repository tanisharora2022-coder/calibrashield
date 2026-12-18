import { ExtractionResultSchema, type ExtractionResult } from "../schemas";
import {
  analyzePersuasion,
  type DeceptionRadarResult,
} from "./deceptionRadar";
import {
  extractCaseData,
  type AIChannelOptions,
  type ExtractorInput,
} from "./extractor";
import {
  AIExtractionError,
  type AIProvider,
  type AIProviderName,
  type SerializedAIError,
} from "./provider";

export interface AnalyzeCaseOptions {
  providers?: {
    primary: AIProvider;
    fallback?: AIProvider;
  };
  extractorProviders?: {
    primary: AIProvider;
    fallback?: AIProvider;
  };
  radarProviders?: {
    primary: AIProvider;
    fallback?: AIProvider;
  };
  timeoutMs?: number;
  maxRetries?: number;
}

export interface AnalyzeCaseMetadata {
  extractor_provider: AIProviderName;
  extractor_used_fallback: boolean;
  radar_provider: AIProviderName | null;
  radar_used_fallback: boolean;
  radar_degraded: boolean;
  radar_error?: SerializedAIError;
}

export type AnalyzeCaseResult =
  | {
      ok: true;
      extraction: ExtractionResult;
      radar: DeceptionRadarResult;
      metadata: AnalyzeCaseMetadata;
    }
  | {
      ok: false;
      error: AIExtractionError;
    };

/**
 * Runs the Neutral Claim & Provenance Extractor and the Non-Overriding Deception Radar
 * concurrently, combines their outputs without allowing the radar to overwrite extracted
 * facts or provenance, and validates the combined contract against ExtractionResultSchema.
 *
 * Neither channel produces a final business decision.
 */
export async function analyzeCase(
  input: ExtractorInput,
  options?: AnalyzeCaseOptions
): Promise<AnalyzeCaseResult> {
  const extractorOptions: AIChannelOptions = {
    providers: options?.extractorProviders ?? options?.providers,
    timeoutMs: options?.timeoutMs,
    maxRetries: options?.maxRetries,
  };

  const radarOptions: AIChannelOptions = {
    providers: options?.radarProviders ?? options?.providers,
    timeoutMs: options?.timeoutMs,
    maxRetries: options?.maxRetries,
  };

  const [extractionResult, radarResult] = await Promise.all([
    extractCaseData(input, extractorOptions),
    analyzePersuasion(input, radarOptions),
  ]);

  if (!extractionResult.ok) {
    return {
      ok: false,
      error: extractionResult.error,
    };
  }

  const combinedFlags = radarResult.ok
    ? Array.from(
        new Set([
          ...extractionResult.data.persuasion_flags,
          ...radarResult.data.persuasion_flags,
        ])
      )
    : extractionResult.data.persuasion_flags;

  // Radar is strictly non-overriding: it may only contribute audit flags,
  // never modify scrubbed_message, tracked_facts, policy_rules, customer_claims,
  // or key_inconsistency_or_gap.
  const combinedCandidate: ExtractionResult = {
    scrubbed_message: extractionResult.data.scrubbed_message,
    tracked_facts: extractionResult.data.tracked_facts,
    policy_rules: extractionResult.data.policy_rules,
    customer_claims: extractionResult.data.customer_claims,
    persuasion_flags: combinedFlags,
    key_inconsistency_or_gap: extractionResult.data.key_inconsistency_or_gap,
  };

  const validated = ExtractionResultSchema.safeParse(combinedCandidate);
  if (!validated.success) {
    return {
      ok: false,
      error: new AIExtractionError({
        code: "MALFORMED_OUTPUT",
        message: "Combined analysis result failed ExtractionResultSchema validation.",
        provider: extractionResult.provider,
        attempts: 1,
        validationIssues: validated.error.issues.slice(0, 10).map((issue) => ({
          path: issue.path.join(".") || "(root)",
          message: issue.message,
        })),
      }),
    };
  }

  const radarOutput: DeceptionRadarResult = radarResult.ok
    ? radarResult.data
    : {
        persuasion_flags: combinedFlags,
        audit_summary:
          "Deception radar channel was unavailable; audit metadata reflects extractor flags only.",
      };

  return {
    ok: true,
    extraction: validated.data,
    radar: radarOutput,
    metadata: {
      extractor_provider: extractionResult.provider,
      extractor_used_fallback: extractionResult.usedFallback,
      radar_provider: radarResult.ok ? radarResult.provider : null,
      radar_used_fallback: radarResult.ok ? radarResult.usedFallback : false,
      radar_degraded: !radarResult.ok,
      ...(radarResult.ok ? {} : { radar_error: radarResult.error.toJSON() }),
    },
  };
}

import type { z } from "zod";

export type AIProviderName = "gemini" | "groq";

export type AIErrorCode =
  | "MISSING_API_KEY"
  | "PROVIDER_TIMEOUT"
  | "INVALID_JSON"
  | "MALFORMED_OUTPUT"
  | "RATE_LIMITED"
  | "NETWORK_ERROR"
  | "PROVIDER_ERROR"
  | "FALLBACK_UNAVAILABLE";

export interface AIValidationIssueSummary {
  path: string;
  message: string;
}

export interface SerializedAIError {
  code: AIErrorCode;
  message: string;
  provider?: AIProviderName;
  attempts: number;
  fallback_unavailable?: boolean;
  fallback_error?: {
    code: AIErrorCode;
    message: string;
    provider?: AIProviderName;
  };
  validation_issues?: AIValidationIssueSummary[];
}

export class AIExtractionError extends Error {
  readonly code: AIErrorCode;
  readonly provider?: AIProviderName;
  readonly attempts: number;
  readonly fallbackUnavailable?: boolean;
  readonly fallbackError?: {
    code: AIErrorCode;
    message: string;
    provider?: AIProviderName;
  };
  readonly validationIssues?: AIValidationIssueSummary[];

  constructor(params: {
    code: AIErrorCode;
    message: string;
    provider?: AIProviderName;
    attempts?: number;
    fallbackUnavailable?: boolean;
    fallbackError?: {
      code: AIErrorCode;
      message: string;
      provider?: AIProviderName;
    };
    validationIssues?: AIValidationIssueSummary[];
  }) {
    super(params.message);
    this.name = "AIExtractionError";
    this.code = params.code;
    this.provider = params.provider;
    this.attempts = params.attempts ?? 1;
    this.fallbackUnavailable = params.fallbackUnavailable;
    this.fallbackError = params.fallbackError;
    this.validationIssues = params.validationIssues;
  }

  toJSON(): SerializedAIError {
    return {
      code: this.code,
      message: this.message,
      ...(this.provider ? { provider: this.provider } : {}),
      attempts: this.attempts,
      ...(this.fallbackUnavailable ? { fallback_unavailable: true } : {}),
      ...(this.fallbackError ? { fallback_error: this.fallbackError } : {}),
      ...(this.validationIssues
        ? { validation_issues: this.validationIssues }
        : {}),
    };
  }
}

export interface StructuredGenerationRequest {
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
  temperature?: number;
  /** Maximum retry attempts after the initial call. Strictly capped at 1. */
  maxRetries?: number;
}

export interface AIProvider {
  readonly name: AIProviderName;
  isConfigured(): boolean;
  generateStructuredJson(request: StructuredGenerationRequest): Promise<string>;
}

export type ProviderExecutionResult<T> =
  | {
      ok: true;
      data: T;
      provider: AIProviderName;
      usedFallback: boolean;
    }
  | {
      ok: false;
      error: AIExtractionError;
    };

export const DEFAULT_AI_TIMEOUT_MS = 15_000;
export const MAX_ALLOWED_RETRIES = 1;

export function assertServerEnvironment(): void {
  if (typeof window !== "undefined") {
    throw new AIExtractionError({
      code: "PROVIDER_ERROR",
      message: "AI providers may only execute in a server environment.",
      attempts: 0,
    });
  }
}

export function isAbortOrTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const name = error.name.toLowerCase();
  const message = error.message.toLowerCase();
  return (
    name === "aborterror" ||
    name === "timeouterror" ||
    message.includes("aborted") ||
    message.includes("timed out") ||
    message.includes("timeout")
  );
}

export function normalizeProviderError(
  error: unknown,
  provider: AIProviderName,
  attempts: number
): AIExtractionError {
  if (error instanceof AIExtractionError) {
    return new AIExtractionError({
      code: error.code,
      message: error.message,
      provider: error.provider ?? provider,
      attempts,
      fallbackUnavailable: error.fallbackUnavailable,
      fallbackError: error.fallbackError,
      validationIssues: error.validationIssues,
    });
  }

  if (isAbortOrTimeoutError(error)) {
    return new AIExtractionError({
      code: "PROVIDER_TIMEOUT",
      message: `${provider} request timed out.`,
      provider,
      attempts,
    });
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota")
  ) {
    return new AIExtractionError({
      code: "RATE_LIMITED",
      message: `${provider} rate limit exceeded.`,
      provider,
      attempts,
    });
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("network") ||
    lower.includes("socket")
  ) {
    return new AIExtractionError({
      code: "NETWORK_ERROR",
      message: `${provider} network request failed.`,
      provider,
      attempts,
    });
  }

  return new AIExtractionError({
    code: "PROVIDER_ERROR",
    message: `${provider} provider call failed.`,
    provider,
    attempts,
  });
}

export function parseAndValidateStructuredJson<T>(
  rawText: string,
  schema: z.ZodType<T>,
  provider: AIProviderName,
  attempts: number
): T {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.trim());
  } catch {
    throw new AIExtractionError({
      code: "INVALID_JSON",
      message: `${provider} returned invalid JSON.`,
      provider,
      attempts,
    });
  }

  const validated = schema.safeParse(parsed);
  if (!validated.success) {
    throw new AIExtractionError({
      code: "MALFORMED_OUTPUT",
      message: `${provider} output failed schema validation.`,
      provider,
      attempts,
      validationIssues: validated.error.issues.slice(0, 10).map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    });
  }

  return validated.data;
}

async function runSingleProviderWithRetry<T>(
  provider: AIProvider,
  request: StructuredGenerationRequest,
  schema: z.ZodType<T>
): Promise<T> {
  if (!provider.isConfigured()) {
    throw new AIExtractionError({
      code: "MISSING_API_KEY",
      message: `${provider.name} API key is not configured.`,
      provider: provider.name,
      attempts: 0,
    });
  }

  const maxRetries = Math.min(
    Math.max(request.maxRetries ?? MAX_ALLOWED_RETRIES, 0),
    MAX_ALLOWED_RETRIES
  );
  const totalAttempts = 1 + maxRetries;
  let lastError: AIExtractionError | null = null;

  for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
    try {
      const rawJson = await provider.generateStructuredJson({
        ...request,
        temperature: request.temperature ?? 0,
        timeoutMs: request.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS,
      });

      return parseAndValidateStructuredJson(
        rawJson,
        schema,
        provider.name,
        attempt
      );
    } catch (error) {
      lastError = normalizeProviderError(error, provider.name, attempt);
      if (lastError.code === "MISSING_API_KEY" || attempt >= totalAttempts) {
        throw lastError;
      }
    }
  }

  throw (
    lastError ??
    new AIExtractionError({
      code: "PROVIDER_ERROR",
      message: `${provider.name} failed unexpectedly.`,
      provider: provider.name,
      attempts: totalAttempts,
    })
  );
}

/**
 * Executes a structured JSON generation request against the primary provider,
 * falling back to the optional secondary provider if configured.
 * Never fabricates data on failure; returns an explicit typed error instead.
 */
export async function executeStructuredWithFallback<T>(
  request: StructuredGenerationRequest,
  schema: z.ZodType<T>,
  providers: {
    primary: AIProvider;
    fallback?: AIProvider;
  }
): Promise<ProviderExecutionResult<T>> {
  try {
    const data = await runSingleProviderWithRetry(
      providers.primary,
      request,
      schema
    );
    return {
      ok: true,
      data,
      provider: providers.primary.name,
      usedFallback: false,
    };
  } catch (primaryErr) {
    const primaryError = normalizeProviderError(
      primaryErr,
      providers.primary.name,
      primaryErr instanceof AIExtractionError ? primaryErr.attempts : 1
    );

    const fallback = providers.fallback;
    if (!fallback || !fallback.isConfigured()) {
      return {
        ok: false,
        error: new AIExtractionError({
          code: primaryError.code,
          message: primaryError.message,
          provider: primaryError.provider,
          attempts: primaryError.attempts,
          fallbackUnavailable: true,
          validationIssues: primaryError.validationIssues,
        }),
      };
    }

    try {
      const data = await runSingleProviderWithRetry(fallback, request, schema);
      return {
        ok: true,
        data,
        provider: fallback.name,
        usedFallback: true,
      };
    } catch (fallbackErr) {
      const fallbackError = normalizeProviderError(
        fallbackErr,
        fallback.name,
        fallbackErr instanceof AIExtractionError ? fallbackErr.attempts : 1
      );

      return {
        ok: false,
        error: new AIExtractionError({
          code: primaryError.code,
          message: `Primary provider (${providers.primary.name}) failed: ${primaryError.message} Fallback provider (${fallback.name}) also failed: ${fallbackError.message}`,
          provider: primaryError.provider,
          attempts: primaryError.attempts + fallbackError.attempts,
          fallbackError: {
            code: fallbackError.code,
            message: fallbackError.message,
            provider: fallbackError.provider,
          },
          validationIssues:
            fallbackError.validationIssues ?? primaryError.validationIssues,
        }),
      };
    }
  }
}

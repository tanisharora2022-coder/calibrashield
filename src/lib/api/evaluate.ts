import type {
  DecisionTrace,
  StageTimingsMs,
} from "../engine";
import {
  EvaluateOutputSchema,
  ProofAnalysisResultSchema,
  type EvaluateOutput,
  type EvaluateRequest,
  type ProofAnalysisResult,
} from "../schemas";

export interface DecisionTracePayload extends DecisionTrace {
  stage_timings_ms?: StageTimingsMs;
}

export interface EvaluateApiError {
  kind:
    | "http_error"
    | "validation_error"
    | "malformed_response"
    | "timeout"
    | "network_error";
  status?: number;
  title: string;
  message: string;
  details?: Array<{ path: string; message: string }>;
}

export type EvaluateApiResult =
  | {
      ok: true;
      data: EvaluateOutput;
      scrubbedMessage: string | null;
      proofAnalysis: ProofAnalysisResult | null;
      proofAnalyses: ProofAnalysisResult[];
      decisionTrace: DecisionTracePayload | null;
    }
  | {
      ok: false;
      error: EvaluateApiError;
    };

export const DEFAULT_EVALUATE_TIMEOUT_MS = 35_000;

/**
 * Browser-safe API client for POST /api/evaluate.
 * Never accesses Gemini or Groq API keys.
 * Strictly validates every successful response against EvaluateOutputSchema.
 */
export async function evaluateCaseApi(
  requestPayload: EvaluateRequest,
  options?: {
    timeoutMs?: number;
    signal?: AbortSignal;
  }
): Promise<EvaluateApiResult> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_EVALUATE_TIMEOUT_MS;
  const controller = new AbortController();

  const onExternalAbort = () => controller.abort();
  if (options?.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch("/api/evaluate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestPayload),
      signal: controller.signal,
    });

    let jsonBody: unknown;
    try {
      jsonBody = await response.json();
    } catch {
      return {
        ok: false,
        error: {
          kind: "malformed_response",
          status: response.status,
          title: "Invalid Server Response",
          message: `The server returned HTTP ${response.status} with non-JSON content.`,
        },
      };
    }

    if (!response.ok) {
      const errBody = jsonBody as {
        error?: string;
        details?: Array<{ path: string; message: string }>;
      };
      return {
        ok: false,
        error: {
          kind: response.status === 400 ? "validation_error" : "http_error",
          status: response.status,
          title:
            response.status === 400
              ? "Request Validation Rejected (HTTP 400)"
              : `Evaluation API Error (HTTP ${response.status})`,
          message:
            errBody.error ??
            "The evaluation endpoint could not process this request.",
          details: errBody.details,
        },
      };
    }

    const validated = EvaluateOutputSchema.safeParse(jsonBody);
    if (!validated.success) {
      return {
        ok: false,
        error: {
          kind: "malformed_response",
          status: response.status,
          title: "Output Schema Validation Failed",
          message:
            "The API response did not conform to the strict EvaluateOutputSchema contract.",
          details: validated.error.issues.map((issue) => ({
            path: issue.path.join(".") || "(root)",
            message: issue.message,
          })),
        },
      };
    }

    const rawHeader = response.headers.get("X-CalibraShield-Scrubbed");
    let scrubbedMessage: string | null = null;
    if (rawHeader) {
      try {
        scrubbedMessage = decodeURIComponent(rawHeader);
      } catch {
        scrubbedMessage = null;
      }
    }

    const rawProofHeader = response.headers.get(
      "X-CalibraShield-Proof-Analysis"
    );
    let proofAnalyses: ProofAnalysisResult[] = [];
    if (rawProofHeader) {
      try {
        const parsedProof: unknown = JSON.parse(
          decodeURIComponent(rawProofHeader)
        );
        if (Array.isArray(parsedProof)) {
          proofAnalyses = parsedProof
            .map((item) => ProofAnalysisResultSchema.safeParse(item))
            .filter((r) => r.success)
            .map((r) => r.data);
        } else {
          const validatedProof = ProofAnalysisResultSchema.safeParse(parsedProof);
          if (validatedProof.success) {
            proofAnalyses = [validatedProof.data];
          }
        }
      } catch {
        proofAnalyses = [];
      }
    }

    const rawTraceHeader = response.headers.get("X-CalibraShield-Trace");
    let decisionTrace: DecisionTracePayload | null = null;
    if (rawTraceHeader) {
      try {
        decisionTrace = JSON.parse(
          decodeURIComponent(rawTraceHeader)
        ) as DecisionTracePayload;
      } catch {
        decisionTrace = null;
      }
    }

    return {
      ok: true,
      data: validated.data,
      scrubbedMessage,
      proofAnalysis: proofAnalyses[0] ?? null,
      proofAnalyses,
      decisionTrace,
    };
  } catch {
    if (timedOut) {
      return {
        ok: false,
        error: {
          kind: "timeout",
          title: "Evaluation Request Timed Out",
          message: `The request exceeded the ${Math.round(timeoutMs / 1000)}s timeout waiting for /api/evaluate.`,
        },
      };
    }

    return {
      ok: false,
      error: {
        kind: "network_error",
        title: "Network Failure",
        message:
          "Unable to reach /api/evaluate. Verify the server is running and try again.",
      },
    };
  } finally {
    clearTimeout(timer);
    if (options?.signal) {
      options.signal.removeEventListener("abort", onExternalAbort);
    }
  }
}

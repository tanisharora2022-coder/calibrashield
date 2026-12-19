import {
  analyzeCase,
  analyzeProofAttachments,
  type AnalyzeCaseOptions,
  type ProofAnalysisResult,
  type ProofVisionAdapter,
} from "../ai";
import {
  EvaluateOutputSchema,
  EvaluateRequestSchema,
  type EvaluateOutput,
} from "../schemas";
import { detectDuplicateIds } from "../utils/ids";
import { routeCalibrationWithTrace } from "./calibrationRouter";
import type { DecisionTrace } from "./policyEngine";

export interface StageTimingsMs {
  validation_ms: number;
  extraction_ms: number;
  policy_ms: number;
  total_ms: number;
}

export type EvaluatePipelineResponse =
  | {
      status: 200;
      body: EvaluateOutput;
      scrubbed_message?: string;
      proof_analysis?: ProofAnalysisResult;
      proof_analyses?: ProofAnalysisResult[];
      decision_trace?: DecisionTrace;
      stage_timings_ms?: StageTimingsMs;
    }
  | {
      status: 400;
      body: {
        error: string;
        details?: Array<{ path: string; message: string }>;
      };
    }
  | {
      status: 500;
      body: {
        error: string;
      };
    };

export interface EvaluatePipelineOptions extends AnalyzeCaseOptions {
  proofAdapter?: ProofVisionAdapter;
}

/**
 * Full end-to-end CalibraShield evaluation pipeline:
 * 1. Validate EvaluateRequestSchema
 * 2. Explicit duplicate evidence ID check
 * 3. Concurrent AI extraction + deception radar (+ optional multimodal proof forensics)
 * 4. Deterministic policy engine + evidence validation + calibration router
 * 5. Final strict EvaluateOutputSchema validation
 */
export async function executeEvaluatePipeline(
  rawPayload: unknown,
  aiOptions?: EvaluatePipelineOptions
): Promise<EvaluatePipelineResponse> {
  const startTotal = performance.now();
  const startValidation = performance.now();
  const parsed = EvaluateRequestSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: "Request validation failed",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join(".") || "(root)",
          message: issue.message,
        })),
      },
    };
  }

  const requestData = parsed.data;
  const allProofs = [
    ...(requestData.proof_attachment ? [requestData.proof_attachment] : []),
    ...(requestData.proof_attachments ?? []),
  ];
  const duplicates = detectDuplicateIds([
    requestData.policy_packet.id,
    ...requestData.transaction_records.map((r) => r.id),
    ...allProofs.map((p) => p.id),
  ]);
  if (duplicates.length > 0) {
    return {
      status: 400,
      body: {
        error: `Duplicate evidence IDs are not allowed: ${duplicates.join(", ")}`,
      },
    };
  }
  const validationMs = Math.round(performance.now() - startValidation);

  try {
    const startExtraction = performance.now();
    const [analysis, proofAnalyses] = await Promise.all([
      analyzeCase(requestData, aiOptions),
      allProofs.length > 0
        ? analyzeProofAttachments(allProofs, {
            adapter: aiOptions?.proofAdapter,
            timeoutMs: aiOptions?.timeoutMs,
            caseId: requestData.case_id,
          })
        : Promise.resolve([] as ProofAnalysisResult[]),
    ]);
    const extractionMs = Math.round(performance.now() - startExtraction);

    const proofAnalysis = proofAnalyses[0];

    const startPolicy = performance.now();
    const calibrated = routeCalibrationWithTrace({
      request: requestData,
      analysis,
      proofAnalysis,
      proofAnalyses,
      expectedProofCount: allProofs.length,
    });
    const validatedOutput = EvaluateOutputSchema.parse(calibrated.output);
    const policyMs = Math.round(performance.now() - startPolicy);
    const totalMs = Math.round(performance.now() - startTotal);

    return {
      status: 200,
      body: validatedOutput,
      ...(analysis.ok
        ? { scrubbed_message: analysis.extraction.scrubbed_message }
        : {}),
      ...(proofAnalysis ? { proof_analysis: proofAnalysis } : {}),
      ...(proofAnalyses.length > 0 ? { proof_analyses: proofAnalyses } : {}),
      ...(calibrated.decision_trace
        ? { decision_trace: calibrated.decision_trace }
        : {}),
      stage_timings_ms: {
        validation_ms: validationMs,
        extraction_ms: extractionMs,
        policy_ms: policyMs,
        total_ms: totalMs,
      },
    };
  } catch {
    return {
      status: 500,
      body: {
        error: "Internal evaluation error",
      },
    };
  }
}

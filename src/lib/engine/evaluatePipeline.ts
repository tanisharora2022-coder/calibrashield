import {
  analyzeCase,
  analyzeProofImage,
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
import { routeCalibration } from "./calibrationRouter";

export type EvaluatePipelineResponse =
  | {
      status: 200;
      body: EvaluateOutput;
      scrubbed_message?: string;
      proof_analysis?: ProofAnalysisResult;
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
  const duplicates = detectDuplicateIds([
    requestData.policy_packet.id,
    ...requestData.transaction_records.map((r) => r.id),
    ...(requestData.proof_attachment ? [requestData.proof_attachment.id] : []),
  ]);
  if (duplicates.length > 0) {
    return {
      status: 400,
      body: {
        error: `Duplicate evidence IDs are not allowed: ${duplicates.join(", ")}`,
      },
    };
  }

  try {
    const [analysis, proofOutcome] = await Promise.all([
      analyzeCase(requestData, aiOptions),
      requestData.proof_attachment
        ? analyzeProofImage(requestData.proof_attachment, {
            adapter: aiOptions?.proofAdapter,
            timeoutMs: aiOptions?.timeoutMs,
          })
        : Promise.resolve(null),
    ]);

    const proofAnalysis =
      proofOutcome && proofOutcome.ok ? proofOutcome.data : undefined;

    const calibrated = routeCalibration({
      request: requestData,
      analysis,
      proofAnalysis,
    });
    const validatedOutput = EvaluateOutputSchema.parse(calibrated);

    return {
      status: 200,
      body: validatedOutput,
      ...(analysis.ok
        ? { scrubbed_message: analysis.extraction.scrubbed_message }
        : {}),
      ...(proofAnalysis ? { proof_analysis: proofAnalysis } : {}),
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

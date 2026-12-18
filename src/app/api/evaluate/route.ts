import { NextResponse } from "next/server";
import { executeEvaluatePipeline } from "@/lib/engine/evaluatePipeline";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const result = await executeEvaluatePipeline(payload);

  const headers: Record<string, string> = { ...SECURITY_HEADERS };
  if (result.status === 200 && result.scrubbed_message) {
    headers["X-CalibraShield-Scrubbed"] = encodeURIComponent(
      result.scrubbed_message.slice(0, 2_500)
    );
  }
  if (result.status === 200 && result.proof_analysis) {
    const compactProof = {
      ...result.proof_analysis,
      extracted_summary: result.proof_analysis.extracted_summary.slice(0, 500),
      forensic_signals: result.proof_analysis.forensic_signals
        .slice(0, 5)
        .map((s) => s.slice(0, 160)),
    };
    headers["X-CalibraShield-Proof-Analysis"] = encodeURIComponent(
      JSON.stringify(compactProof)
    );
  }
  if (result.status === 200 && result.decision_trace) {
    const compactTrace = {
      ...result.decision_trace,
      recommended_next_action:
        result.decision_trace.recommended_next_action.slice(0, 240),
      rule_checks: result.decision_trace.rule_checks.slice(0, 8).map((rc) => ({
        ...rc,
        detail: rc.detail.slice(0, 200),
      })),
      stage_timings_ms: result.stage_timings_ms,
    };
    headers["X-CalibraShield-Trace"] = encodeURIComponent(
      JSON.stringify(compactTrace)
    );
  }

  return NextResponse.json(result.body, {
    status: result.status,
    headers,
  });
}

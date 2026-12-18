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
      result.scrubbed_message.slice(0, 3_000)
    );
  }
  if (result.status === 200 && result.proof_analysis) {
    headers["X-CalibraShield-Proof-Analysis"] = encodeURIComponent(
      JSON.stringify(result.proof_analysis).slice(0, 4_000)
    );
  }
  if (result.status === 200 && result.decision_trace) {
    headers["X-CalibraShield-Trace"] = encodeURIComponent(
      JSON.stringify({
        ...result.decision_trace,
        stage_timings_ms: result.stage_timings_ms,
      }).slice(0, 4_000)
    );
  }

  return NextResponse.json(result.body, {
    status: result.status,
    headers,
  });
}

import { NextResponse } from "next/server";
import { executeEvaluatePipeline } from "@/lib/engine/evaluatePipeline";
import {
  checkContentLengthLimit,
  checkRateLimit,
  extractClientIp,
} from "@/lib/security/rateLimit";

const MAX_EVALUATE_BODY_BYTES = 18 * 1024 * 1024; // Supports up to 3x4MB base64 proof attachments + JSON

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
} as const;

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const rate = checkRateLimit(clientIp, {
    bucket: "api_evaluate",
    maxRequests: 30,
    windowMs: 60_000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many evaluation requests. Please wait and try again." },
      {
        status: 429,
        headers: {
          ...SECURITY_HEADERS,
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  if (!checkContentLengthLimit(request, MAX_EVALUATE_BODY_BYTES)) {
    return NextResponse.json(
      { error: "Request payload exceeds maximum allowed size." },
      { status: 413, headers: SECURITY_HEADERS }
    );
  }

  let payload: unknown;
  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_EVALUATE_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request payload exceeds maximum allowed size." },
        { status: 413, headers: SECURITY_HEADERS }
      );
    }
    payload = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const result = await executeEvaluatePipeline(payload);

  const headers: Record<string, string> = {
    ...SECURITY_HEADERS,
    "X-RateLimit-Remaining": String(rate.remaining),
  };

  if (result.status === 200 && result.scrubbed_message) {
    headers["X-CalibraShield-Scrubbed"] = encodeURIComponent(
      result.scrubbed_message.slice(0, 2_000)
    );
  }
  if (
    result.status === 200 &&
    result.proof_analyses &&
    result.proof_analyses.length > 0
  ) {
    const compactList = result.proof_analyses.slice(0, 3).map((pa) => ({
      ...pa,
      extracted_summary: pa.extracted_summary.slice(0, 240),
      forensic_signals: pa.forensic_signals
        .slice(0, 4)
        .map((s) => s.slice(0, 120)),
      ...(pa.citations
        ? {
            citations: pa.citations.slice(0, 4).map((c) => ({
              field: c.field.slice(0, 40),
              quote: c.quote.slice(0, 80),
              ...(c.region ? { region: c.region.slice(0, 40) } : {}),
            })),
          }
        : {}),
    }));
    headers["X-CalibraShield-Proof-Analysis"] = encodeURIComponent(
      JSON.stringify(compactList)
    );
  }
  if (result.status === 200 && result.decision_trace) {
    const compactTrace = {
      ...result.decision_trace,
      recommended_next_action:
        result.decision_trace.recommended_next_action.slice(0, 220),
      rule_checks: result.decision_trace.rule_checks.slice(0, 8).map((rc) => ({
        ...rc,
        detail: rc.detail.slice(0, 180),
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

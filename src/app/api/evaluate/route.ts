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

  return NextResponse.json(result.body, {
    status: result.status,
    headers: SECURITY_HEADERS,
  });
}

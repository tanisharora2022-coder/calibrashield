import { NextResponse } from "next/server";
import { EvaluateRequestSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "Invalid JSON payload",
      },
      { status: 400 }
    );
  }

  const parsed = EvaluateRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Request validation failed",
        details: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      error:
        "Decision engine not implemented yet (Phase 1 foundation only). Request schema validated successfully.",
      case_id: parsed.data.case_id,
    },
    { status: 501 }
  );
}

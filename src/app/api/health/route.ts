import { NextResponse } from "next/server";

const SERVICE_VERSION = "0.1.0";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "CalibraShield",
      version: SERVICE_VERSION,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}

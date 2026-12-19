import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

const ManagedPolicySyncItemSchema = z
  .object({
    id: z.string().min(1).max(128),
    name: z.string().min(1).max(200),
    topicLabel: z.string().min(1).max(80),
    domain: z.string().min(1).max(120),
    version: z.string().min(1).max(32),
    content: z.string().min(1).max(50_000),
    availability: z.enum(["available", "offline"]),
  })
  .strict();

const SyncRequestSchema = z
  .object({
    owner_key: z.string().min(1, "Owner backend key is required"),
    policies: z.array(ManagedPolicySyncItemSchema).min(1).max(25),
  })
  .strict();

// Server-side in-memory store for owner-authorized backend policy overrides
let backendAuthorizedPolicies: z.infer<typeof ManagedPolicySyncItemSchema>[] | null =
  null;
let lastSyncedAt: string | null = null;

function safeCompareKeys(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

export async function GET() {
  const keyConfigured = Boolean(process.env.ADMIN_POLICY_KEY?.trim());
  return NextResponse.json(
    {
      backend_sync_enabled: keyConfigured,
      synced_count: backendAuthorizedPolicies?.length ?? 0,
      last_synced_at: lastSyncedAt,
      policies: backendAuthorizedPolicies,
    },
    { status: 200, headers: HEADERS }
  );
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: HEADERS }
    );
  }

  const parsed = SyncRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid policy sync payload.",
        details: parsed.error.issues.map((i) => ({
          path: i.path.join(".") || "(root)",
          message: i.message,
        })),
      },
      { status: 400, headers: HEADERS }
    );
  }

  const expectedKey = process.env.ADMIN_POLICY_KEY?.trim();
  if (!expectedKey) {
    return NextResponse.json(
      {
        error:
          "Backend policy publishing is locked. Set ADMIN_POLICY_KEY on the server (Render / .env.local) to enable owner-authorized backend sync. Your changes remain active in frontend preview mode.",
        code: "OWNER_KEY_NOT_CONFIGURED",
      },
      { status: 403, headers: HEADERS }
    );
  }

  if (!safeCompareKeys(parsed.data.owner_key.trim(), expectedKey)) {
    return NextResponse.json(
      {
        error:
          "Invalid Owner Backend Key. Backend policies were NOT modified; your edits remain in local frontend preview only.",
        code: "INVALID_OWNER_KEY",
      },
      { status: 401, headers: HEADERS }
    );
  }

  backendAuthorizedPolicies = parsed.data.policies;
  lastSyncedAt = new Date().toISOString();

  return NextResponse.json(
    {
      ok: true,
      synced_count: backendAuthorizedPolicies.length,
      last_synced_at: lastSyncedAt,
      message: `Authorized! Published ${backendAuthorizedPolicies.length} policies to the CalibraShield backend.`,
    },
    { status: 200, headers: HEADERS }
  );
}

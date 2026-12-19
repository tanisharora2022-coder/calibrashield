import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkContentLengthLimit,
  checkRateLimit,
  extractClientIp,
} from "@/lib/security/rateLimit";
import { detectDuplicateIds } from "@/lib/utils/ids";

const MAX_SYNC_BODY_BYTES = 512 * 1024; // 512 KB cap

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
    owner_key: z.string().min(1, "Owner backend key is required").max(256),
    policies: z.array(ManagedPolicySyncItemSchema).min(1).max(25),
  })
  .strict();

// Server-side in-memory store for owner-authorized backend policy overrides
let backendAuthorizedPolicies: z.infer<typeof ManagedPolicySyncItemSchema>[] | null =
  null;
let lastSyncedAt: string | null = null;

/**
 * Constant-time SHA-256 digest comparison (prevents both content & length timing leaks).
 */
function safeCompareKeys(provided: string, expected: string): boolean {
  const hashA = createHash("sha256").update(provided, "utf8").digest();
  const hashB = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
} as const;

export async function GET() {
  const keyConfigured = Boolean(process.env.ADMIN_POLICY_KEY?.trim());
  // Return status metadata only — never expose internal backend policy content unauthenticated
  return NextResponse.json(
    {
      backend_sync_enabled: keyConfigured,
      synced_count: backendAuthorizedPolicies?.length ?? 0,
      last_synced_at: lastSyncedAt,
    },
    { status: 200, headers: HEADERS }
  );
}

export async function POST(request: Request) {
  // Strict brute-force protection on Owner Backend Key attempts
  const clientIp = extractClientIp(request);
  const rate = checkRateLimit(clientIp, {
    bucket: "api_policies_sync",
    maxRequests: 5,
    windowMs: 5 * 60_000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Too many authorization attempts. Please wait before trying again.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: {
          ...HEADERS,
          "Retry-After": String(rate.retryAfterSeconds),
        },
      }
    );
  }

  if (!checkContentLengthLimit(request, MAX_SYNC_BODY_BYTES)) {
    return NextResponse.json(
      { error: "Policy sync payload exceeds 512 KB limit." },
      { status: 413, headers: HEADERS }
    );
  }

  let payload: unknown;
  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_SYNC_BODY_BYTES) {
      return NextResponse.json(
        { error: "Policy sync payload exceeds 512 KB limit." },
        { status: 413, headers: HEADERS }
      );
    }
    payload = JSON.parse(rawText);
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

  const duplicates = detectDuplicateIds(parsed.data.policies.map((p) => p.id));
  if (duplicates.length > 0) {
    return NextResponse.json(
      {
        error: `Duplicate policy IDs are not allowed: ${duplicates.join(", ")}`,
      },
      { status: 400, headers: HEADERS }
    );
  }

  const expectedKey = process.env.ADMIN_POLICY_KEY?.trim();
  if (!expectedKey) {
    return NextResponse.json(
      {
        error:
          "Backend policy publishing is locked. Set ADMIN_POLICY_KEY on the server to enable owner-authorized backend sync.",
        code: "OWNER_KEY_NOT_CONFIGURED",
      },
      { status: 403, headers: HEADERS }
    );
  }

  if (!safeCompareKeys(parsed.data.owner_key.trim(), expectedKey)) {
    return NextResponse.json(
      {
        error:
          "Invalid Owner Backend Key. Backend policies were NOT modified.",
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

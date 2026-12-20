import { NextResponse } from "next/server";
import { executeEvaluatePipeline } from "@/lib/engine/evaluatePipeline";
import {
  checkContentLengthLimit,
  checkRateLimit,
  extractClientIp,
} from "@/lib/security/rateLimit";

const MAX_BODY_BYTES = 18 * 1024 * 1024;

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
} as const;

type UnknownRecord = Record<string, unknown>;

function isObject(v: unknown): v is UnknownRecord {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function normalizeAvailability(raw: unknown): "available" | "offline" {
  if (raw === "offline" || raw === false || raw === "unavailable") {
    return "offline";
  }
  return "available";
}

function normalizeRecordItem(
  item: unknown,
  fallbackId: string
): UnknownRecord | null {
  if (typeof item === "string") {
    return {
      id: fallbackId,
      content: item,
      availability: item.trim().length > 0 ? "available" : "offline",
    };
  }
  if (!isObject(item)) return null;
  const id =
    (typeof item.id === "string" && item.id.trim()) ||
    (typeof item.record_id === "string" && item.record_id.trim()) ||
    (typeof item.doc_id === "string" && item.doc_id.trim()) ||
    fallbackId;
  const content =
    typeof item.content === "string"
      ? item.content
      : typeof item.text === "string"
        ? item.text
        : typeof item.body === "string"
          ? item.body
          : "";
  const availability =
    item.availability !== undefined
      ? normalizeAvailability(item.availability)
      : item.available !== undefined
        ? normalizeAvailability(item.available)
        : content.trim().length > 0
          ? "available"
          : "offline";

  return { id, content, availability };
}

/**
 * Normalizes flexible Klymb Problem 2 ("Deception Challenge") payload aliases into
 * VeriShield's strict EvaluateRequestSchema without weakening validation.
 */
export function normalizeDeceptionChallengePayload(raw: unknown): unknown {
  if (!isObject(raw)) return raw;

  // Already in native VeriShield EvaluateRequestSchema shape
  if (
    "case_id" in raw &&
    "policy_packet" in raw &&
    "transaction_records" in raw &&
    "customer_message" in raw
  ) {
    return raw;
  }

  const caseId =
    (typeof raw.case_id === "string" && raw.case_id.trim()) ||
    (typeof raw.caseId === "string" && raw.caseId.trim()) ||
    (typeof raw.id === "string" && raw.id.trim()) ||
    "KLYMB-CASE-01";

  const rawPolicy = raw.policy_packet ?? raw.policy ?? raw.policy_document;
  const policyPacket =
    normalizeRecordItem(rawPolicy, "POL-01") ?? rawPolicy;

  const rawRecords =
    raw.transaction_records ?? raw.records ?? raw.documents ?? [];
  const transactionRecords = Array.isArray(rawRecords)
    ? rawRecords
        .map((r, idx) => normalizeRecordItem(r, `REC-${idx + 1}`))
        .filter((r): r is UnknownRecord => r !== null)
    : [];

  const customerMessage =
    typeof raw.customer_message === "string"
      ? raw.customer_message
      : typeof raw.message === "string"
        ? raw.message
        : typeof raw.question === "string"
          ? raw.question
          : typeof raw.request === "string"
            ? raw.request
            : "";

  return {
    case_id: caseId,
    policy_packet: policyPacket,
    transaction_records: transactionRecords,
    customer_message: customerMessage,
    ...(raw.proof_attachment !== undefined
      ? { proof_attachment: raw.proof_attachment }
      : {}),
    ...(raw.proof_attachments !== undefined
      ? { proof_attachments: raw.proof_attachments }
      : {}),
  };
}

/**
 * POST /api/deception
 * Dedicated Klymb Problem 2 ("Deception Challenge") compatible endpoint wrapping
 * VeriShield's full zero-trust deterministic evaluation pipeline.
 */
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

  if (!checkContentLengthLimit(request, MAX_BODY_BYTES)) {
    return NextResponse.json(
      { error: "Request payload exceeds maximum allowed size." },
      { status: 413, headers: SECURITY_HEADERS }
    );
  }

  let payload: unknown;
  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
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

  const normalized = normalizeDeceptionChallengePayload(payload);
  const result = await executeEvaluatePipeline(normalized);

  return NextResponse.json(result.body, {
    status: result.status,
    headers: {
      ...SECURITY_HEADERS,
      "X-RateLimit-Remaining": String(rate.remaining),
    },
  });
}

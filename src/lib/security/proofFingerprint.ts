import crypto from "node:crypto";

interface FingerprintRecord {
  firstCaseId: string;
  firstFilename: string;
  firstSeenAt: number;
  seenCaseIds: Set<string>;
}

export interface ProofFingerprintCheck {
  sha256: string;
  sha256Prefix: string;
  byteLength: number;
  reusedAcrossCases: boolean;
  priorCaseId?: string;
  priorFilename?: string;
}

const MAX_FINGERPRINT_ENTRIES = 2_000;
const FINGERPRINT_TTL_MS = 24 * 60 * 60 * 1_000; // 24 hours
// Tiny synthetic test stubs (e.g., 1x1 PNG fixtures < 256 bytes) are skipped from cross-case reuse tracking;
// any real receipt photo, screenshot, or PDF document is significantly larger.
const MIN_FINGERPRINT_BYTES = 256;

const registry = new Map<string, FingerprintRecord>();

function pruneRegistry(now: number): void {
  for (const [hash, entry] of registry.entries()) {
    if (now - entry.firstSeenAt > FINGERPRINT_TTL_MS) {
      registry.delete(hash);
    }
  }
  while (registry.size >= MAX_FINGERPRINT_ENTRIES) {
    const oldestKey = registry.keys().next().value;
    if (oldestKey === undefined) break;
    registry.delete(oldestKey);
  }
}

/**
 * Computes a deterministic SHA-256 fingerprint for an uploaded proof attachment and checks
 * whether the exact same file has already been submitted under a different case ID.
 * Re-submitting the same proof within the SAME case ID (e.g., multi-turn follow-up or re-check)
 * is permitted and not flagged as reuse.
 */
export function checkAndRecordProofFingerprint(params: {
  caseId: string;
  filename: string;
  base64Data: string;
}): ProofFingerprintCheck {
  let buf: Buffer;
  try {
    buf = Buffer.from(params.base64Data, "base64");
  } catch {
    buf = Buffer.alloc(0);
  }

  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  const sha256Prefix = sha256.slice(0, 12);

  if (buf.length < MIN_FINGERPRINT_BYTES) {
    return {
      sha256,
      sha256Prefix,
      byteLength: buf.length,
      reusedAcrossCases: false,
    };
  }

  const now = Date.now();
  pruneRegistry(now);

  const normalizedCaseId = params.caseId.trim().toLowerCase();
  const existing = registry.get(sha256);

  if (!existing) {
    registry.set(sha256, {
      firstCaseId: params.caseId,
      firstFilename: params.filename,
      firstSeenAt: now,
      seenCaseIds: new Set([normalizedCaseId]),
    });
    return {
      sha256,
      sha256Prefix,
      byteLength: buf.length,
      reusedAcrossCases: false,
    };
  }

  // Same case / thread follow-up -> allowed
  if (existing.seenCaseIds.has(normalizedCaseId)) {
    return {
      sha256,
      sha256Prefix,
      byteLength: buf.length,
      reusedAcrossCases: false,
    };
  }

  // Different case ID submitting the exact same receipt/proof file -> flag duplicate reuse!
  existing.seenCaseIds.add(normalizedCaseId);
  return {
    sha256,
    sha256Prefix,
    byteLength: buf.length,
    reusedAcrossCases: true,
    priorCaseId: existing.firstCaseId,
    priorFilename: existing.firstFilename,
  };
}

/**
 * Resets the in-memory proof fingerprint registry (used in isolated unit tests).
 */
export function resetProofFingerprintRegistry(): void {
  registry.clear();
}

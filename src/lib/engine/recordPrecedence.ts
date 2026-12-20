import type { PolicyPacket, TransactionRecord } from "../schemas";

export interface AuthoritativeRecordPrecedence {
  supersededRecordIds: Set<string>;
  correctionNotes: string[];
}

export interface PolicyDraftStrippingResult {
  effectiveContent: string;
  strippedDraftSection: boolean;
}

const DRAFT_MARKERS =
  /\b(?:draft\s+record|preliminary\s+record|unverified\s+draft|superseded|outdated\s+record|deprecated\s+record|initial\s+estimate)\b|\[\s*draft\s*\]/i;

const OFFICIAL_CORRECTION_MARKERS =
  /\b(?:official\s+correction|amended\s+record|corrected\s+record|final\s+correction|official\s+amendment|audit\s+correction|final\s+verified\s+record)\b/i;

/**
 * Resolves explicit supersession and draft-vs-correction precedence among available
 * authoritative transaction records:
 * 1. Explicit ID supersession: "supersedes TXN-01", "replaces TXN-01", "corrects TXN-01",
 *    "amends TXN-01", "overrides TXN-01".
 * 2. Tiered authority: an OFFICIAL CORRECTION / AMENDED / FINAL record supersedes a
 *    record explicitly marked DRAFT / PRELIMINARY / OUTDATED / SUPERSEDED.
 *
 * Equal-authority contradicting records are NEVER auto-resolved here; they continue to
 * escalate cleanly as CONFLICTING_VERIFIED_RECORDS.
 */
export function resolveRecordPrecedence(
  records: readonly TransactionRecord[]
): AuthoritativeRecordPrecedence {
  const available = records.filter((r) => r.availability === "available");
  const availableIdByLower = new Map<string, string>();
  for (const r of available) {
    availableIdByLower.set(r.id.toLowerCase(), r.id);
  }

  const supersededRecordIds = new Set<string>();
  const correctionNotes: string[] = [];

  // Pass 1: Explicit ID supersession ("supersedes <ID>", "replaces <ID>", "corrects <ID>", "amends <ID>", "overrides <ID>")
  for (const r of available) {
    const regex =
      /\b(?:supersedes|replaces|corrects|amends|overrides|updates)\s+(?:record\s+|entry\s+)?#?([A-Za-z0-9][A-Za-z0-9._-]{1,64})\b/gi;
    for (const match of r.content.matchAll(regex)) {
      const targetId = availableIdByLower.get(match[1].toLowerCase());
      if (targetId && targetId !== r.id) {
        supersededRecordIds.add(targetId);
        correctionNotes.push(
          `Record ${r.id} explicitly supersedes earlier record ${targetId}.`
        );
      }
    }
  }

  // Pass 2: Official correction / amended record supersedes draft / preliminary / outdated records
  const officialCorrectionRecords = available.filter((r) =>
    OFFICIAL_CORRECTION_MARKERS.test(r.content)
  );
  if (officialCorrectionRecords.length > 0) {
    for (const r of available) {
      if (
        !OFFICIAL_CORRECTION_MARKERS.test(r.content) &&
        DRAFT_MARKERS.test(r.content)
      ) {
        supersededRecordIds.add(r.id);
        correctionNotes.push(
          `Draft/outdated record ${r.id} superseded by official correction (${officialCorrectionRecords.map((c) => c.id).join(", ")}).`
        );
      }
    }
  }

  return { supersededRecordIds, correctionNotes };
}

/**
 * When a policy packet contains both an outdated/draft section and a clearly marked
 * final/effective policy section (e.g., "DRAFT POLICY v1 ... FINAL POLICY v2 ..."),
 * strips the superseded draft block so draft constraints never conflict with final rules.
 */
export function resolveEffectivePolicyContent(
  packet: PolicyPacket
): PolicyDraftStrippingResult {
  if (packet.availability !== "available") {
    return { effectiveContent: packet.content, strippedDraftSection: false };
  }

  const text = packet.content;
  const hasDraft =
    /\b(?:DRAFT\s+POLICY|OUTDATED\s+POLICY|SUPERSEDED\s+POLICY|PREVIOUS\s+POLICY|OLD\s+POLICY)\b/i.test(
      text
    );
  const finalIdx = text.search(
    /\b(?:FINAL\s+POLICY|EFFECTIVE\s+POLICY|CURRENT\s+POLICY|AMENDED\s+POLICY|UPDATED\s+POLICY|OFFICIAL\s+POLICY)\b/i
  );

  if (hasDraft && finalIdx > 0) {
    return {
      effectiveContent: text.slice(finalIdx).trim(),
      strippedDraftSection: true,
    };
  }

  return { effectiveContent: text, strippedDraftSection: false };
}

/**
 * Filters a list of candidate verified entries for a single field so entries coming
 * from explicitly superseded records do not trigger false CONFLICTING_VERIFIED_RECORDS.
 */
export function filterSupersededEntries<T extends { source_id: string }>(
  entries: readonly T[],
  supersededRecordIds: ReadonlySet<string>
): T[] {
  if (supersededRecordIds.size === 0 || entries.length <= 1) {
    return [...entries];
  }
  const active = entries.filter((e) => !supersededRecordIds.has(e.source_id));
  return active.length > 0 ? active : [...entries];
}

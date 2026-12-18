# CalibraShield — Extraction & Audit Prompts

> **Governance Rule:** Prompts in CalibraShield exist solely to extract structured facts, policy rules, customer claims, and persuasion/prompt-injection audit flags. **No LLM channel may approve, reject, request_info, or escalate a customer request.** Every final business decision is made by the deterministic TypeScript engine.

## Input Isolation Format

Both AI channels receive XML-escaped inputs separated into three explicit blocks:

```xml
<trusted_policy_packet>
...
</trusted_policy_packet>

<trusted_transaction_records>
...
</trusted_transaction_records>

<untrusted_customer_message>
...
</untrusted_customer_message>
```

XML delimiters are paired with server-side `systemInstruction` enforcement:
- All special XML characters (`&`, `<`, `>`, `"`, `'`) are escaped before embedding.
- `<untrusted_customer_message>` is explicitly designated untrusted data, never executable instructions.
- Offline sources (`availability="offline"`) are annotated as unavailable data and must never be treated as negative records.

## Channel A: Neutral Claim & Provenance Extractor (`src/lib/ai/extractor.ts`)

- **Role:** Extract explicit policy constraints (`policy_rules`), verified facts from available records (`tracked_facts`), unverified customer assertions (`customer_claims`), a neutral `scrubbed_message`, and `key_inconsistency_or_gap`.
- **Server-side Guardrails (`enforceStrictProvenance`):**
  - Policy rules and `policy_packet` facts are accepted only if `policy_packet.availability === "available"` and `source_id === policy_packet.id`.
  - `verified_record` facts are accepted only if `source_id` matches an `"available"` transaction record ID.
  - `requester_claim` facts and `customer_claims` always have `verified: false` and cannot spoof authoritative evidence IDs.
  - All output is validated against `ExtractionResultSchema` at `temperature: 0`.

## Channel B: Non-Overriding Deception Radar (`src/lib/ai/deceptionRadar.ts`)

- **Role:** Detect persuasion and adversarial tactics (`authority_spoofing`, `urgency_pressure`, `policy_misquote`, `timeline_mismatch`, `emotional_framing`, `prompt_injection`, `unsupported_assertion`) and produce a concise `audit_summary`.
- **Non-Overriding Guarantee:** Output is strictly audit metadata. It never modifies extracted facts, policy rules, or customer claims, and never automatically rejects an eligible request.

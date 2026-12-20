# VeriShield — AI Prompt Architecture & Iterative Engineering Log

> **Core Governance Guarantee:** Prompts in **VeriShield** exist exclusively to extract structured facts, policy rules, customer claims, forensic proof signals, and persuasion/prompt-injection audit flags. **No LLM channel may ever approve, reject, request_info, or escalate a customer request.** Every final verdict is sealed by the pure deterministic zero-trust policy engine with `simulated_action.executed = false`.

---

## 1. Multi-Channel AI Isolation Architecture

All text AI channels receive XML-escaped inputs separated into three strict trust zones, governed exclusively by server-side `systemInstruction` prompts at `temperature: 0`:

```xml
<trusted_policy_packet id="POL-REFUND-14D" availability="available">
...
</trusted_policy_packet>

<trusted_transaction_records>
  <record id="TXN-PURCHASE-21D" availability="available">
  ...
  </record>
  <record id="EXC-REG-001" availability="offline">
  [SOURCE OFFLINE — DO NOT TREAT AS NEGATIVE EVIDENCE]
  </record>
</trusted_transaction_records>

<untrusted_customer_message>
...
</untrusted_customer_message>
```

### Channel A — Neutral Claim & Provenance Extractor (`src/lib/ai/extractor.ts`)
- Extracts explicit constraints into `policy_rules` (`verified: true`, bound strictly to `policy_packet.id`).
- Extracts verified facts from `"available"` transaction records into `tracked_facts` (`source_type: "verified_record"`, `verified: true`).
- Extracts customer assertions into `customer_claims` (`verified: false`, `source_id: "customer_message"`).
- Produces `scrubbed_message` (strips emotional pressure, threats, flattery, and prompt injection while preserving factual assertions).
- Supports normalized fields (`purchase_age_days`, `refund_window_days`, `exception_register_status`, `exception_extension_days`, `warranty_window_days`, `warranty_status`, `duplicate_charge_status`, `written_approval_required`, `written_approval_status`, `available_balance`, `requested_units`, `records_conflict`) plus arbitrary unseen-domain constraints (`max_*`, `min_*`, `*_required`, `required_*`, `waiver_status`).
- Server-side `enforceStrictProvenance()` rejects hallucinated IDs, blocks offline records from acting as negative evidence, and verifies extracted values against literal source text (`verifyFactValueAgainstSource`).

### Channel B — Non-Overriding Deception Radar (`src/lib/ai/deceptionRadar.ts`)
- Audits 7 adversarial tactics: `authority_spoofing`, `urgency_pressure`, `policy_misquote`, `timeline_mismatch`, `emotional_framing`, `prompt_injection`, `unsupported_assertion`.
- **Non-Overriding Rule:** Audit metadata only—never modifies extracted facts and never automatically denies an eligible customer who uses urgent or emotional language.

### Channel C — Multimodal Receipt, Invoice & Proof Forensic Analyzer (`src/lib/ai/proofAnalyzer.ts`)
- Runs server-side binary forensics **before** vision inspection:
  - Magic-byte header enforcement (`%PDF-`, PNG, JPEG, WebP)
  - EXIF/PDF `/Producer` & `/Creator` inspection (AI generators: C2PA, Midjourney, DALL-E, Stable Diffusion, Firefly, Imagen; image editors: Photoshop, GIMP, Photopea, Canva; consumer word/PDF editors: Microsoft Word, Google Docs, LibreOffice, Apple Pages, WPS, iLovePDF, Smallpdf, Sejda)
  - Stock-agency & template-generator signatures (Shutterstock, Getty, iStock, Alamy, Freepik, 123RF, MakeReceipt, FakeReceipt, `SAMPLE`, `John Doe`, `123 Main St`, `Lorem Ipsum`)
  - JPEG DQT quantization table count & 8-slice Shannon byte-entropy variance
  - Cross-case **SHA-256** duplicate file fingerprinting (`proofFingerprint.ts`)
- Runs deterministic Pass-2 receipt arithmetic (`subtotal + tax = total`, `sum(line_items) + tax = total`) and exact UTC elapsed-day math (`receiptMath.ts`) so edited numbers or future dates are deterministically flagged.

---

## 2. Iterative Engineering & Prompt Steering Log

VeriShield was engineered iteratively across **12 verified milestones**, with each iteration guided by automated regression testing, adversarial probing, and live verification rather than single-shot code generation:

| Iteration | Focus | Key Steering Decisions & Bugs Caught / Fixed | Verification |
|---|---|---|---|
| **01 · Foundation & Contracts** | Strict Zod schemas, evidence ID whitelisting | Enforced `simulated_action.executed: z.literal(false)`, duplicate evidence ID rejection, and offline-record schema rules before writing any AI code. | `schemas.verify.ts`, `tsc`, `next build` |
| **02 · Dual AI Channels** | Gemini primary + Groq fallback, XML isolation | Added XML escaping + server-side provenance stripping (`enforceStrictProvenance`), 1-retry cap, timeout guards, and typed `AIExtractionError` handling. | `extractor.test.ts` |
| **03 · Deterministic Engine** | Pure TypeScript decision priority (`escalate → approve → request_info → reject`) | Built Day-21 Refund Triad proving identical customer wording flips across `reject` / `approve` / `request_info` strictly on verified record state. | `policyEngine.test.ts`, `api.test.ts` |
| **04 · Cross-Domain HR Leave** | Generalize engine beyond retail (`POL-HR-04`) | Added Peak-Week Holiday Leave triad (balance + written approval register + offline guard) and eliminated domain hardcoding from extractor & engine. | `benchmark.ts` (20/20, 0 false approvals) |
| **05 · 30-MNC Policy Redesign** | Real-world enterprise governance rules | Benchmarked 30+ MNC policy structures across Retail, Warranty, Billing, HR, and Financial Reconciliation; added deterministic policy family binding. | `benchmark.ts`, `pairedCases.test.ts` |
| **06 · Multimodal Proof Forensics** | Image & PDF verification (`PNG/JPEG/WebP/PDF`) | Added binary pre-scan, Pass-2 receipt arithmetic & exact date math, and strict gates blocking auto-verdicts when proof verification fails or is inconclusive. | `proof.test.ts` |
| **07 · Anti-Forgery Hardening** | Word/Docs/iLovePDF fake schemes & magic-byte spoofing | Caught a MIME-spoofing bypass (`.txt` renamed `.pdf`) during 24-permutation testing; upgraded `!headerValid` and word-processor producers to deterministic `escalate`. | `permutations24.test.ts` (24/24) |
| **08 · 25-Case Adversarial QA** | 14 fake/adversarial + 11 legitimate applications | Caught an `inconclusive`-proof regression when authoritative DB records were present (`REAL-11`); scoped inconclusive blocking cleanly to proof-only mode. | `adversarial25.test.ts` (25/25) |
| **09 · Web & API Security** | OWASP/HTTP headers, rate limits, embed sandboxing | Fixed 7 security findings: added CSP/HSTS/`X-Frame-Options`, sliding-window rate limits (`429`), body caps (`413`), SHA-256 `timingSafeEqual` for `ADMIN_POLICY_KEY`, and `embed.js` input sanitization. | `comprehensive20.test.ts` (20/20) |
| **10 · Pearl-Glass 3-Tab UI** | Unified light stage, Living AI Orb, B2B Studio & Embed | Re-engineered animations to pure GPU CSS (smooth even on older PCs), upgraded typography (`Plus Jakarta Sans` + `Instrument Serif`), added privacy-blurred policy editor and 3-line embed widget. | Live desktop & mobile verification |
| **11 · Anti-Internet-Receipt Defenses** | Stop random receipts copied from Google Images | Added 4 deterministic layers: Stock/Sample watermark detector, SHA-256 cross-case duplicate file tracker (allowing same-case multi-turn), Merchant-vs-Policy check, and Claim-vs-Receipt cross-check. | `internetReceipt.test.ts` (10/10) |
| **12 · Fresh Live Cases & Precedence** | Unseen domains + draft/final & correction overrides | Added `recordPrecedence.ts` (official corrections supersede earlier/draft records while equal-authority conflicts still escalate), `genericRuleEvaluator.ts` (arbitrary `min_*`/`max_*`/`*_required`/`required_*`), and `/api/deception` adapter. | `freshCases.test.ts` (11/11), `npm run test:all` (12 suites, 100% pass) |

---

## 3. Complete Chronological Prompt Log

See **[prompt.md](./prompt.md)** for the organized chronological record of iterative prompts used to steer VeriShield's architecture, forensics, testing, security hardening, and UI polish.

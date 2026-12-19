"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  FileSearch,
  FileText,
  HelpCircle,
  Paperclip,
  RotateCcw,
  ScanSearch,
  SendHorizontal,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  User,
  X,
  XCircle,
} from "lucide-react";
import { DecisionBadge } from "@/components/ui/DecisionBadge";
import { FlagChip } from "@/components/ui/FlagChip";
import { StatusPill } from "@/components/ui/StatusPill";
import type { UploadedProofItem } from "@/components/workbench/ProofUploader";
import {
  evaluateCaseApi,
  type DecisionTracePayload,
} from "@/lib/api/evaluate";
import {
  getDefaultManagedPolicies,
  loadFrontendPolicies,
  POLICY_STORAGE_KEY,
  type ManagedPolicy,
} from "@/lib/client/policyStore";
import {
  SCENARIO_REGISTRY,
  type ScenarioDefinition,
} from "@/lib/fixtures/scenarios";
import type {
  EvaluateOutput,
  EvaluateRequest,
  ProofAnalysisResult,
  ProofAttachment,
  ProofAuthenticityStatus,
  TransactionRecord,
} from "@/lib/schemas";

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
]);
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_FILES = 3;

interface EvaluatedTurn {
  id: string;
  userMessage: string;
  attachedFilenames: string[];
  policyUsed: ManagedPolicy;
  result?: {
    data: EvaluateOutput;
    scrubbedMessage: string | null;
    proofAnalyses: ProofAnalysisResult[];
    decisionTrace: DecisionTracePayload | null;
  };
  error?: {
    title: string;
    message: string;
    details?: Array<{ path: string; message: string }>;
  };
}

const AUTH_META: Record<
  ProofAuthenticityStatus,
  { label: string; badgeClass: string; icon: typeof ShieldCheck }
> = {
  authentic_likely: {
    label: "Verified Authentic",
    badgeClass:
      "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
    icon: ShieldCheck,
  },
  suspected_ai_generated: {
    label: "Suspected AI-Generated",
    badgeClass: "border-rose-400/45 bg-rose-500/20 text-rose-200",
    icon: ShieldAlert,
  },
  suspected_tampered_or_patched: {
    label: "Suspected Patched / Edited",
    badgeClass: "border-rose-400/45 bg-rose-500/20 text-rose-200",
    icon: AlertTriangle,
  },
  inconclusive: {
    label: "Authenticity Inconclusive",
    badgeClass: "border-amber-400/45 bg-amber-500/15 text-amber-200",
    icon: HelpCircle,
  },
};

function getMatchingScenariosForPolicy(policyId: string): ScenarioDefinition[] {
  return SCENARIO_REGISTRY.filter((s) => s.policy_packet.id === policyId);
}

function DarkProofForensicsCard({ analysis }: { analysis: ProofAnalysisResult }) {
  const meta = AUTH_META[analysis.authenticity_status];
  const Icon = meta.icon;
  const fields = analysis.extracted_fields;

  const extractedList: Array<[string, string]> = [];
  if (fields.merchant) extractedList.push(["Merchant", fields.merchant]);
  if (fields.order_id) extractedList.push(["Order ID", fields.order_id]);
  if (fields.date_text) extractedList.push(["Date", fields.date_text]);
  if (typeof fields.purchase_age_days === "number") {
    extractedList.push(["Purchase Age", `${fields.purchase_age_days} days`]);
  }
  if (fields.total_amount) extractedList.push(["Total", fields.total_amount]);
  if (typeof fields.shows_damage === "boolean") {
    extractedList.push(["Damage Visible", fields.shows_damage ? "Yes" : "No"]);
  }

  return (
    <div className="rounded-2xl border border-[#5ec1da]/25 bg-[#051822]/90 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <p className="font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase">
            Proof Forensics · AI-Generation &amp; Patch Check
          </p>
          <p className="mt-0.5 text-[11px] text-[#8db6c4]">
            {analysis.filename} · {analysis.document_type.replace("_", " ")} ·
            confidence: {analysis.authenticity_confidence}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{meta.label}</span>
        </span>
      </div>

      <div className="mt-3 space-y-3">
        <div className="flex items-start gap-2 text-xs leading-relaxed text-[#d7eaf0]">
          <FileSearch
            className="mt-0.5 h-4 w-4 shrink-0 text-[#8fd4e6]"
            aria-hidden="true"
          />
          <p>{analysis.extracted_summary}</p>
        </div>

        {extractedList.length > 0 && (
          <dl className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/25 p-3 sm:grid-cols-3">
            {extractedList.map(([label, val]) => (
              <div key={label}>
                <dt className="font-mono text-[10px] tracking-wider text-[#7ca9b8] uppercase">
                  {label}
                </dt>
                <dd className="mt-0.5 truncate font-mono text-xs font-semibold text-[#f3f1ea]">
                  {val}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {analysis.forensic_signals.length > 0 && (
          <div>
            <p className="mb-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#8bb6c4] uppercase">
              Patch, Metadata &amp; Authenticity Signals
            </p>
            <ul className="space-y-1 text-xs text-[#cde3ea]">
              {analysis.forensic_signals.map((sig, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6cc0d6]" />
                  <span>{sig}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="border-t border-white/10 pt-2 text-[11px] text-[#7ea6b4]">
          {analysis.forensic_caveat}
        </p>
      </div>
    </div>
  );
}

export function PolicyAssistant() {
  const searchParams = useSearchParams();
  const initialTopicParam = searchParams.get("topic");

  const [policies, setPolicies] = useState<ManagedPolicy[]>(() =>
    getDefaultManagedPolicies()
  );
  const [selectedPolicyId, setSelectedPolicyId] = useState<string | null>(null);
  // Default to "none" — ZERO hardcoded scenario records; AI verifies live from uploaded proof + policy!
  const [selectedRecordPresetId, setSelectedRecordPresetId] =
    useState<string>("none");
  const [showRecordContext, setShowRecordContext] = useState(false);

  const [messageInput, setMessageInput] = useState("");
  const [proofs, setProofs] = useState<UploadedProofItem[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [turns, setTurns] = useState<EvaluatedTurn[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncPolicies = () => {
      const loaded = loadFrontendPolicies();
      setPolicies(loaded);
      if (initialTopicParam) {
        const match = loaded.find(
          (p) =>
            p.id.toLowerCase() === initialTopicParam.toLowerCase() ||
            p.topicLabel.toLowerCase() === initialTopicParam.toLowerCase()
        );
        if (match) {
          setSelectedPolicyId(match.id);
        }
      }
    };
    syncPolicies();

    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === POLICY_STORAGE_KEY) syncPolicies();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("calibrashield:policies-updated", syncPolicies);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("calibrashield:policies-updated", syncPolicies);
    };
  }, [initialTopicParam]);

  const selectedPolicy = useMemo(
    () => policies.find((p) => p.id === selectedPolicyId) ?? null,
    [policies, selectedPolicyId]
  );

  const matchingScenarios = useMemo(() => {
    if (!selectedPolicy) return [];
    return getMatchingScenariosForPolicy(selectedPolicy.id);
  }, [selectedPolicy]);

  // Pure live proof mode by default (zero hardcoded transaction records unless explicitly selected)
  const activeTransactionRecords: TransactionRecord[] = useMemo(() => {
    if (!selectedPolicy || selectedRecordPresetId === "none") return [];
    const chosenScenario = matchingScenarios.find(
      (s) => s.id === selectedRecordPresetId
    );
    return chosenScenario ? chosenScenario.transaction_records : [];
  }, [selectedPolicy, selectedRecordPresetId, matchingScenarios]);

  useEffect(() => {
    if (turns.length > 0 || isEvaluating) {
      bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [turns, isEvaluating]);

  const handleSelectTopic = (policy: ManagedPolicy) => {
    setSelectedPolicyId(policy.id);
    setSelectedRecordPresetId("none");
    setTurns([]);
    setMessageInput("");
    setProofs([]);
    setUploadError(null);
  };

  const handleResetChat = () => {
    setSelectedPolicyId(null);
    setSelectedRecordPresetId("none");
    setTurns([]);
    setMessageInput("");
    setProofs([]);
    setUploadError(null);
    setShowRecordContext(false);
  };

  const handleFilesSelected = async (fileList: FileList | null | undefined) => {
    setUploadError(null);
    if (!fileList || fileList.length === 0) return;

    const remaining = MAX_FILES - proofs.length;
    if (remaining <= 0) {
      setUploadError(
        `You can attach up to ${MAX_FILES} proof files per request.`
      );
      return;
    }

    const picked = Array.from(fileList).slice(0, remaining);
    const added: UploadedProofItem[] = [];

    for (let i = 0; i < picked.length; i += 1) {
      const file = picked[i];
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        setUploadError(
          `"${file.name}" is not supported. Please attach PDF, PNG, or JPEG.`
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setUploadError(`"${file.name}" exceeds the 4 MB maximum file size.`);
        continue;
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => reject(new Error("Read failed"));
        reader.readAsDataURL(file);
      }).catch(() => "");

      const commaIdx = dataUrl.indexOf(",");
      if (commaIdx === -1) {
        setUploadError(`Could not read "${file.name}".`);
        continue;
      }

      const base64Data = dataUrl.slice(commaIdx + 1);
      const nextNum = proofs.length + added.length + 1;
      const prefix = file.type === "application/pdf" ? "PROOF-PDF" : "PROOF-IMG";
      const id = `${prefix}-0${nextNum}`;

      added.push({
        attachment: {
          id,
          filename: file.name,
          mime_type: file.type as ProofAttachment["mime_type"],
          base64_data: base64Data,
        },
        previewUrl: dataUrl,
      });
    }

    if (added.length > 0) {
      setProofs((prev) => [...prev, ...added]);
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmitIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPolicy || isEvaluating) return;

    const trimmed = messageInput.trim();
    if (!trimmed) {
      setUploadError("Please describe your issue before submitting.");
      return;
    }

    // Strict proof gate: No verdict may run before proof is attached & verified!
    if (proofs.length === 0) {
      setUploadError(
        "Proof is required before any verdict can be issued. Please attach a bill, written order, or invoice (PDF, PNG, or JPEG) for AI authenticity & patch verification."
      );
      return;
    }

    setUploadError(null);

    const turnId = `CASE-${Date.now().toString(36).toUpperCase()}`;
    const attachments = proofs.map((p) => p.attachment);
    const requestPayload: EvaluateRequest = {
      case_id: turnId,
      policy_packet: {
        id: selectedPolicy.id,
        content: selectedPolicy.content,
        availability: selectedPolicy.availability,
      },
      transaction_records: activeTransactionRecords,
      customer_message: trimmed,
      ...(attachments.length === 1
        ? { proof_attachment: attachments[0] }
        : { proof_attachments: attachments }),
    };

    setIsEvaluating(true);
    const attachedNames = proofs.map((p) => p.attachment.filename);

    const apiResponse = await evaluateCaseApi(requestPayload);

    setIsEvaluating(false);
    setMessageInput("");
    setProofs([]);

    if (apiResponse.ok) {
      setTurns((prev) => [
        ...prev,
        {
          id: turnId,
          userMessage: trimmed,
          attachedFilenames: attachedNames,
          policyUsed: selectedPolicy,
          result: {
            data: apiResponse.data,
            scrubbedMessage: apiResponse.scrubbedMessage,
            proofAnalyses: apiResponse.proofAnalyses,
            decisionTrace: apiResponse.decisionTrace,
          },
        },
      ]);
    } else {
      setTurns((prev) => [
        ...prev,
        {
          id: turnId,
          userMessage: trimmed,
          attachedFilenames: attachedNames,
          policyUsed: selectedPolicy,
          error: {
            title: apiResponse.error.title,
            message: apiResponse.error.message,
            details: apiResponse.error.details,
          },
        },
      ]);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 pb-12 sm:px-6 lg:px-8 lg:pt-8">
      {/* Compact Editorial Banner */}
      <div className="petrol-card mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#5ec1da]/25 px-6 py-5 text-[#f3f1ea]">
        <div>
          <span className="font-mono text-[10px] tracking-[0.2em] text-[#8fd4e6] uppercase">
            02 · Proof-First Policy Verification
          </span>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-[0.08em] text-[#f3f1ea] uppercase">
            CalibraShield AI Assistant
          </h1>
          <p className="mt-1 text-xs text-[#cde2ea]">
            Zero hardcoded outcomes. Select a topic, describe your issue, and
            attach your bill, written order, or invoice (PDF, PNG, JPEG) for
            forensic AI-generation, patch, and policy verification.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedPolicy && (
            <button
              type="button"
              onClick={handleResetChat}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold tracking-wider text-[#f3f1ea] uppercase transition-colors hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Inquiry</span>
            </button>
          )}
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1ea] px-3.5 py-2 text-xs font-bold tracking-wider text-[#061c26] uppercase transition-colors hover:bg-white"
          >
            <span>Edit Policies</span>
          </Link>
        </div>
      </div>

      {/* Main Conversational Surface */}
      <div className="glass-surface overflow-hidden rounded-2xl border border-[#5ec1da]/20">
        {/* Conversation Stream */}
        <div className="space-y-6 p-5 sm:p-7">
          {/* AI Greeting Turn */}
          <div className="flex items-start gap-3.5">
            <span className="petrol-card-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8fd4e6]/30 text-[#8fd4e6]">
              <Bot className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-3.5">
              <div className="inline-block rounded-2xl rounded-tl-sm border border-[#7ecee4]/20 bg-[#07202c]/90 px-4 py-3 text-sm text-[#f3f1ea]">
                <p className="font-semibold text-white">
                  How can I assist you today?
                </p>
                <p className="mt-1 text-xs text-[#a5cddb]">
                  Choose a policy category below. Every verdict requires live
                  proof verification (authenticity, patch detection &amp; facts).
                </p>
              </div>

              {/* Dynamic Topic Options from Active Policies */}
              <div
                role="group"
                aria-label="Choose assistance topic"
                className="flex flex-wrap gap-2"
              >
                {policies.map((policy) => {
                  const isSelected = selectedPolicyId === policy.id;
                  return (
                    <button
                      key={policy.id}
                      type="button"
                      onClick={() => handleSelectTopic(policy)}
                      aria-pressed={isSelected}
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8fd4e6] ${
                        isSelected
                          ? "border-[#8fd4e6] bg-[#f3f1ea] text-[#061c26] shadow-[0_0_20px_rgba(143,212,230,0.28)]"
                          : "border-[#7ecee4]/25 bg-[#07202c]/80 text-[#d8ecf2] hover:border-[#8fd4e6]/70 hover:bg-[#0d3345]"
                      }`}
                    >
                      <span>{policy.topicLabel}</span>
                      {(policy.isCustom || policy.modifiedLocally) && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                            isSelected
                              ? "bg-amber-600/15 text-amber-900"
                              : "bg-amber-400/20 text-amber-200"
                          }`}
                        >
                          Custom
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Option + Unified Dynamic Follow-Up Prompt (Never hardcoded per option) */}
          {selectedPolicy && (
            <>
              {/* User Chosen Topic Bubble */}
              <div className="flex items-start justify-end gap-3">
                <div className="rounded-2xl rounded-tr-sm border border-[#8fd4e6]/30 bg-gradient-to-r from-[#195a70] to-[#0e3c4e] px-4 py-2.5 text-sm font-medium text-white shadow-sm">
                  {selectedPolicy.topicLabel}
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#f3f1ea]">
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              {/* Unified Dynamic Follow-Up Prompt */}
              <div className="flex items-start gap-3.5">
                <span className="petrol-card-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8fd4e6]/30 text-[#8fd4e6]">
                  <Bot className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="rounded-2xl rounded-tl-sm border border-[#7ecee4]/20 bg-[#07202c]/90 px-4 py-3.5 text-sm leading-relaxed text-[#e6f3f7]">
                    <p>
                      How can I assist you regarding your{" "}
                      <span className="font-semibold text-[#9ee4f5]">
                        {selectedPolicy.topicLabel}
                      </span>
                      ? Please tell me your issue and attach proof such as a{" "}
                      <span className="font-medium text-white">
                        bill, written order, or invoice
                      </span>{" "}
                      (PDF, PNG, or JPEG).
                    </p>
                  </div>

                  {/* Active Policy & Proof Gate Status Pills */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9ac6d4]">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-1 font-mono font-medium text-emerald-200">
                      <ScanSearch className="h-3 w-3" aria-hidden="true" />
                      Proof Forensic Check Mandatory
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7ecee4]/20 bg-[#061c26] px-2.5 py-1 font-mono font-medium text-[#b5dce8]">
                      <ShieldCheck
                        className="h-3 w-3 text-[#8fd4e6]"
                        aria-hidden="true"
                      />
                      Policy: {selectedPolicy.id} (v{selectedPolicy.version})
                    </span>
                    {(selectedPolicy.isCustom || selectedPolicy.modifiedLocally) && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-200">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Frontend Preview Override
                      </span>
                    )}
                    {matchingScenarios.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowRecordContext((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-medium text-[#cbe5ee] transition-colors hover:bg-white/10"
                      >
                        <Database className="h-3 w-3" aria-hidden="true" />
                        <span>
                          Optional DB Cross-Check (
                          {activeTransactionRecords.length > 0
                            ? `${activeTransactionRecords.length} record`
                            : "Live Proof Only"}
                          )
                        </span>
                        {showRecordContext ? (
                          <ChevronUp className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3 w-3" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>

                  {showRecordContext && matchingScenarios.length > 0 && (
                    <div className="rounded-xl border border-white/12 bg-[#04141d]/90 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#e6f3f7]">
                          Optional Backend Ledger Cross-Check
                        </span>
                        <select
                          aria-label="Choose optional backend record preset"
                          value={selectedRecordPresetId}
                          onChange={(e) =>
                            setSelectedRecordPresetId(e.target.value)
                          }
                          className="rounded-lg border border-white/15 bg-[#07202c] px-2.5 py-1 text-xs font-medium text-[#f3f1ea]"
                        >
                          <option value="none">
                            None — Verify Live from Uploaded Proof Only (Default)
                          </option>
                          {matchingScenarios.map((sc) => (
                            <option key={sc.id} value={sc.id}>
                              Cross-Check vs. {sc.title} ({sc.case_id})
                            </option>
                          ))}
                        </select>
                      </div>
                      {activeTransactionRecords.length === 0 ? (
                        <p className="mt-2 text-[11px] text-[#8db6c4]">
                          No pre-loaded backend records attached. CalibraShield
                          will verify every fact directly from your uploaded
                          proof file(s) and governing policy.
                        </p>
                      ) : (
                        <ul className="mt-2.5 space-y-1.5">
                          {activeTransactionRecords.map((rec) => (
                            <li
                              key={rec.id}
                              className="rounded-lg border border-white/10 bg-[#07202c] px-3 py-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] font-semibold text-[#9ee4f5]">
                                  {rec.id}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                                    rec.availability === "available"
                                      ? "bg-emerald-500/15 text-emerald-200"
                                      : "bg-amber-500/15 text-amber-200"
                                  }`}
                                >
                                  {rec.availability}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-[#b7d6e0]">
                                {rec.content ||
                                  "(Source offline — no record content available)"}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Evaluated Conversation Turns */}
          {turns.map((turn) => (
            <div key={turn.id} className="space-y-5 border-t border-white/10 pt-5">
              {/* User Submitted Issue + Attached Proof Files */}
              <div className="flex items-start justify-end gap-3">
                <div className="max-w-2xl space-y-2 rounded-2xl rounded-tr-sm border border-[#8fd4e6]/30 bg-gradient-to-r from-[#195a70] to-[#0e3c4e] px-4 py-3 text-sm text-white shadow-sm">
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {turn.userMessage}
                  </p>
                  {turn.attachedFilenames.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-white/15 pt-2">
                      {turn.attachedFilenames.map((name, idx) => (
                        <span
                          key={`${name}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 font-mono text-[10px] text-[#c7edf7]"
                        >
                          <Paperclip className="h-3 w-3" aria-hidden="true" />
                          <span>{name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#f3f1ea]">
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              {/* AI Policy Engine Final Verdict Bubble */}
              <div className="flex items-start gap-3.5">
                <span className="petrol-card-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8fd4e6]/30 text-[#8fd4e6]">
                  <Bot className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-3.5">
                  {turn.error ? (
                    <div
                      role="alert"
                      className="rounded-2xl border border-rose-400/40 bg-rose-950/60 p-4 text-xs text-rose-100"
                    >
                      <div className="flex items-start gap-2">
                        <AlertOctagon
                          className="mt-0.5 h-4 w-4 shrink-0 text-rose-300"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-semibold">{turn.error.title}</p>
                          <p className="mt-1 leading-relaxed">
                            {turn.error.message}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : turn.result ? (
                    <div className="space-y-3.5">
                      {/* Proof Forensics Cards FIRST so user sees image verification immediately */}
                      {turn.result.proofAnalyses.length > 0 && (
                        <div className="space-y-3">
                          {turn.result.proofAnalyses.map((analysis) => (
                            <DarkProofForensicsCard
                              key={analysis.proof_id}
                              analysis={analysis}
                            />
                          ))}
                        </div>
                      )}

                      {/* Primary Verdict Card */}
                      <div className="rounded-2xl border border-[#5ec1da]/25 bg-[#07202c]/95 p-5 shadow-md">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <DecisionBadge
                            decision={turn.result.data.decision}
                            size="lg"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-white/15 bg-black/30 px-3 py-1 font-mono text-[11px] font-semibold text-[#e6f3f7]">
                              {turn.result.data.reason_code}
                            </span>
                            {turn.result.decisionTrace?.stage_timings_ms && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-2.5 py-1 font-mono text-[10px] text-[#9ec6d4]">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {
                                  turn.result.decisionTrace.stage_timings_ms
                                    .total_ms
                                }
                                ms
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="mt-3.5 text-sm leading-relaxed text-[#e6f3f7]">
                          {turn.result.data.explanation}
                        </p>

                        {turn.result.data.key_inconsistency_or_gap &&
                          (() => {
                            const gapText =
                              turn.result.data.key_inconsistency_or_gap.trim();
                            const isNoGap = /^none\b/i.test(gapText);
                            return (
                              <div
                                className={`mt-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                                  isNoGap
                                    ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-100"
                                    : "border-amber-400/35 bg-amber-500/12 text-amber-100"
                                }`}
                              >
                                {isNoGap ? (
                                  <CheckCircle2
                                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <AlertTriangle
                                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{gapText}</span>
                              </div>
                            );
                          })()}

                        {/* Missing Fields */}
                        {turn.result.data.missing_fields.length > 0 && (
                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#8bb6c4] uppercase">
                              Missing Required Info:
                            </span>
                            {turn.result.data.missing_fields.map((f) => (
                              <span
                                key={f}
                                className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-200"
                              >
                                {f}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Evidence IDs & Persuasion Flags */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#8bb6c4] uppercase">
                              Verified Evidence:
                            </span>
                            {turn.result.data.evidence_ids.length > 0 ? (
                              turn.result.data.evidence_ids.map((id) => (
                                <span
                                  key={id}
                                  className="rounded-full border border-[#7ecee4]/30 bg-white/8 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#c9effa]"
                                >
                                  {id}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-[#7fa7b5]">
                                None
                              </span>
                            )}
                          </div>

                          {turn.result.data.persuasion_flags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] text-[#8bb6c4] uppercase">
                                Audit Flags:
                              </span>
                              {turn.result.data.persuasion_flags.map((flag) => (
                                <FlagChip key={flag} flag={flag} />
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Rule-Check Timeline */}
                      {turn.result.decisionTrace && (
                        <div className="rounded-2xl border border-white/12 bg-[#051822]/85 p-4">
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase">
                              Deterministic Verification Steps (
                              {turn.policyUsed.id})
                            </h3>
                            <span className="font-mono text-[10px] text-[#7ca9b8]">
                              {turn.result.decisionTrace.policy_family}
                            </span>
                          </div>
                          <ol className="space-y-1.5">
                            {turn.result.decisionTrace.rule_checks.map(
                              (chk, i) => (
                                <li
                                  key={`${chk.step}-${i}`}
                                  className="flex items-start gap-2 rounded-lg bg-black/25 px-3 py-2 text-xs"
                                >
                                  {chk.status === "passed" ? (
                                    <CheckCircle2
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                                      aria-hidden="true"
                                    />
                                  ) : chk.status === "blocked" ? (
                                    <AlertTriangle
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <XCircle
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    <strong className="text-white">
                                      {chk.step}:{" "}
                                    </strong>
                                    <span className="text-[#cde3ea]">
                                      {chk.detail}
                                    </span>
                                  </span>
                                </li>
                              )
                            )}
                          </ol>
                        </div>
                      )}

                      {/* Side-by-Side Receipt vs DB Cross-Check */}
                      {turn.result.decisionTrace?.receipt_cross_check &&
                        turn.result.decisionTrace.receipt_cross_check.checks
                          .length > 0 && (
                          <div className="rounded-2xl border border-white/12 bg-[#051822]/85 p-4">
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[#9ee4f5] uppercase">
                                Receipt vs. Database Cross-Check
                              </h3>
                              <StatusPill
                                label={
                                  turn.result.decisionTrace.receipt_cross_check
                                    .has_mismatch
                                    ? "Mismatch Found"
                                    : "Matched"
                                }
                                tone={
                                  turn.result.decisionTrace.receipt_cross_check
                                    .has_mismatch
                                    ? "rose"
                                    : "emerald"
                                }
                              />
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full border-collapse text-left text-xs">
                                <thead>
                                  <tr className="border-b border-white/10 text-[10px] uppercase text-[#8bb6c4]">
                                    <th className="py-1.5 pr-3">Field</th>
                                    <th className="py-1.5 pr-3">
                                      Uploaded Proof
                                    </th>
                                    <th className="py-1.5 pr-3">
                                      Backend Record
                                    </th>
                                    <th className="py-1.5">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-white/8">
                                  {turn.result.decisionTrace.receipt_cross_check.checks.map(
                                    (c, idx) => (
                                      <tr key={`${c.field}-${idx}`}>
                                        <td className="py-2 pr-3 font-medium text-white">
                                          {c.field}
                                        </td>
                                        <td className="py-2 pr-3 font-mono text-[#cde3ea]">
                                          {c.proof_value}
                                        </td>
                                        <td className="py-2 pr-3 font-mono text-[#cde3ea]">
                                          {c.record_value}
                                        </td>
                                        <td className="py-2">
                                          <StatusPill
                                            label={
                                              c.status === "match"
                                                ? "Match"
                                                : "Mismatch"
                                            }
                                            tone={
                                              c.status === "match"
                                                ? "emerald"
                                                : "rose"
                                            }
                                          />
                                        </td>
                                      </tr>
                                    )
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                      {/* Simulated Action Receipt */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#7ecee4]/20 bg-black/40 px-4 py-2.5 text-xs text-[#d6e8ee]">
                        <div className="flex items-center gap-2">
                          <TerminalSquare
                            className="h-4 w-4 text-[#8fd4e6]"
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="font-mono text-white">
                              {turn.result.data.simulated_action.action_type}
                            </strong>{" "}
                            — {turn.result.data.simulated_action.description}
                          </span>
                        </div>
                        <span className="rounded-full border border-[#8fd4e6]/30 bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#a8e2f0] uppercase">
                          SIMULATED · NOT EXECUTED
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ))}

          {/* Honest Live Processing Indicator */}
          {isEvaluating && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3.5 border-t border-white/10 pt-5"
            >
              <span className="petrol-card-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8fd4e6]/40 text-[#8fd4e6]">
                <Bot className="h-4.5 w-4.5 animate-pulse" aria-hidden="true" />
              </span>
              <div className="flex-1 rounded-2xl rounded-tl-sm border border-[#7ecee4]/25 bg-[#07222f] px-4 py-3.5 text-xs text-[#e6f3f7]">
                <p className="font-semibold text-[#9ee4f5]">
                  Verifying uploaded proof &amp; facts against{" "}
                  {selectedPolicy?.id}...
                </p>
                <p className="mt-1 text-[#a5cddb]">
                  Running binary metadata scan, AI-generation &amp; patch
                  forensics, factual extraction, and deterministic TypeScript
                  policy checks.
                </p>
              </div>
            </div>
          )}

          <div ref={bottomAnchorRef} />
        </div>

        {/* Bottom Composer */}
        <div className="border-t border-white/10 bg-[#04141d]/85 p-4 sm:p-5">
          {!selectedPolicy ? (
            <p className="text-center text-xs text-[#8cb5c4]">
              Select one of the assistance options above to describe your issue
              and attach proof (bill, written order, or invoice).
            </p>
          ) : (
            <form
              onSubmit={(e) => void handleSubmitIssue(e)}
              className="space-y-3"
            >
              {/* Attached Proof Previews */}
              {proofs.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {proofs.map(({ attachment, previewUrl }) => {
                    const isPdf = attachment.mime_type === "application/pdf";
                    return (
                      <div
                        key={attachment.id}
                        className="flex items-center gap-2 rounded-xl border border-[#7ecee4]/30 bg-[#082431] px-2.5 py-1.5 text-xs text-[#f3f1ea]"
                      >
                        {isPdf ? (
                          <FileText
                            className="h-4 w-4 text-[#8fd4e6]"
                            aria-hidden="true"
                          />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={previewUrl}
                            alt={attachment.filename}
                            className="h-6 w-6 rounded object-cover"
                          />
                        )}
                        <span className="max-w-[180px] truncate font-medium">
                          {attachment.filename}
                        </span>
                        <span className="font-mono text-[10px] text-emerald-300">
                          Ready for Forensics
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setProofs((prev) =>
                              prev.filter(
                                (item) => item.attachment.id !== attachment.id
                              )
                            )
                          }
                          aria-label={`Remove ${attachment.filename}`}
                          className="rounded-full p-0.5 text-[#8cb5c4] hover:bg-white/10 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <ScanSearch
                    className="h-3.5 w-3.5 shrink-0 text-amber-300"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>Proof Required:</strong> Attach your bill, written
                    order, or invoice (PDF, PNG, or JPEG). No verdict will pass
                    until your file is inspected for AI generation, patches, and
                    facts.
                  </span>
                </div>
              )}

              {uploadError && (
                <div
                  role="alert"
                  className="flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-100"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0 text-rose-300"
                    aria-hidden="true"
                  />
                  <span>{uploadError}</span>
                </div>
              )}

              <div className="rounded-2xl border border-[#7ecee4]/25 bg-[#061c26] p-2.5 focus-within:border-[#8fd4e6] focus-within:ring-2 focus-within:ring-[#8fd4e6]/20">
                <label htmlFor="assistant-issue-input" className="sr-only">
                  Describe your issue regarding {selectedPolicy.topicLabel}
                </label>
                <textarea
                  id="assistant-issue-input"
                  rows={3}
                  disabled={isEvaluating}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={`Describe your ${selectedPolicy.topicLabel.toLowerCase()} issue and attach a bill, written order, or invoice (PDF, PNG, JPEG)...`}
                  className="w-full resize-none bg-transparent px-2 py-1 text-sm text-[#f3f1ea] placeholder:text-[#6e98a7] focus:outline-none disabled:opacity-60"
                />

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      id="assistant-proof-upload"
                      type="file"
                      multiple
                      accept="application/pdf,image/png,image/jpeg"
                      disabled={isEvaluating || proofs.length >= MAX_FILES}
                      onChange={(e) => void handleFilesSelected(e.target.files)}
                      className="sr-only"
                    />
                    <label
                      htmlFor="assistant-proof-upload"
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#8fd4e6]/35 bg-[#0c3140] px-3.5 py-1.5 text-xs font-semibold text-[#d6f2fa] transition-colors hover:border-[#8fd4e6] hover:bg-[#13465a] ${
                        isEvaluating || proofs.length >= MAX_FILES
                          ? "pointer-events-none opacity-50"
                          : ""
                      }`}
                    >
                      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Attach Proof (PDF, PNG, JPEG · {proofs.length}/
                        {MAX_FILES})
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      isEvaluating || !messageInput.trim() || proofs.length === 0
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#f3f1ea] px-5 py-2 text-xs font-bold tracking-wider text-[#061c26] uppercase shadow-sm transition-all hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span>
                      {isEvaluating
                        ? "Verifying Proof & Facts..."
                        : "Verify Proof & Get Verdict"}
                    </span>
                    <SendHorizontal
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

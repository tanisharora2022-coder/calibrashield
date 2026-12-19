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
  FileText,
  Paperclip,
  RotateCcw,
  SendHorizontal,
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
import { ProofAnalysisCard } from "@/components/workbench/ProofAnalysisCard";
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

function getMatchingScenariosForPolicy(policyId: string): ScenarioDefinition[] {
  return SCENARIO_REGISTRY.filter((s) => s.policy_packet.id === policyId);
}

function buildFallbackRecords(policy: ManagedPolicy): TransactionRecord[] {
  return [
    {
      id: `REC-${policy.id.replace(/[^A-Za-z0-9]/g, "").slice(0, 12)}-01`,
      content: `Automated intake ledger linked to policy ${policy.id} (${policy.name}). No pre-existing exception or conflict recorded prior to proof inspection.`,
      availability: "available",
    },
  ];
}

export function PolicyAssistant() {
  const searchParams = useSearchParams();
  const initialTopicParam = searchParams.get("topic");

  const [policies, setPolicies] = useState<ManagedPolicy[]>(() =>
    getDefaultManagedPolicies()
  );
  const [selectedPolicyId, setSelectedPolicyId] = useState<string | null>(null);
  const [selectedRecordPresetId, setSelectedRecordPresetId] =
    useState<string>("default");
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

  const activeTransactionRecords: TransactionRecord[] = useMemo(() => {
    if (!selectedPolicy) return [];
    if (selectedRecordPresetId === "proof_only") {
      return buildFallbackRecords(selectedPolicy);
    }
    const chosenScenario =
      matchingScenarios.find((s) => s.id === selectedRecordPresetId) ??
      matchingScenarios[0];
    if (chosenScenario) {
      return chosenScenario.transaction_records;
    }
    return buildFallbackRecords(selectedPolicy);
  }, [selectedPolicy, selectedRecordPresetId, matchingScenarios]);

  useEffect(() => {
    if (turns.length > 0 || isEvaluating) {
      bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [turns, isEvaluating]);

  const handleSelectTopic = (policy: ManagedPolicy) => {
    setSelectedPolicyId(policy.id);
    const matching = getMatchingScenariosForPolicy(policy.id);
    setSelectedRecordPresetId(matching[0]?.id ?? "proof_only");
    setTurns([]);
    setMessageInput("");
    setProofs([]);
    setUploadError(null);
  };

  const handleResetChat = () => {
    setSelectedPolicyId(null);
    setSelectedRecordPresetId("default");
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
      setUploadError(`You can attach up to ${MAX_FILES} proof files per request.`);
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
        : attachments.length > 1
          ? { proof_attachments: attachments }
          : {}),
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

  const sampleMessageForTopic = matchingScenarios[0]?.customer_message ?? null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Compact Editorial Banner */}
      <div className="petrol-card mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#4ca3bd]/25 px-6 py-5 text-[#f3f1ea]">
        <div>
          <span className="font-mono text-[10px] tracking-[0.2em] text-[#8fd4e6] uppercase">
            02 · Interactive Policy Verification
          </span>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-[0.08em] text-[#f3f1ea] uppercase">
            CalibraShield AI Assistant
          </h1>
          <p className="mt-1 text-xs text-[#cde2ea]">
            Select your topic, explain your issue, and attach your bill, written
            order, or invoice (PDF, PNG, JPEG) for an instant deterministic verdict.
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
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1ea] px-3.5 py-2 text-xs font-bold tracking-wider text-[#071e28] uppercase transition-colors hover:bg-white"
          >
            <span>Edit Policies</span>
          </Link>
        </div>
      </div>

      {/* Main Conversational Surface */}
      <div className="overflow-hidden rounded-2xl border border-[#0c3140]/15 bg-white/85 shadow-[0_14px_34px_-16px_rgba(7,30,40,0.2)] backdrop-blur-sm">
        {/* Conversation Stream */}
        <div className="space-y-6 p-5 sm:p-7">
          {/* AI Greeting Turn */}
          <div className="flex items-start gap-3.5">
            <span className="petrol-card-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#f3f1ea]">
              <Bot className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-3.5">
              <div className="inline-block rounded-2xl rounded-tl-sm border border-[#0c3140]/12 bg-[#f5f4f0] px-4 py-3 text-sm text-[#071e28]">
                <p className="font-semibold text-[#071e28]">
                  How can I assist you today?
                </p>
                <p className="mt-1 text-xs text-[#365664]">
                  Choose a policy category below to begin your verification.
                </p>
              </div>

              {/* Dynamic Topic Options from Active Policies (built-in + B2B custom) */}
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
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e3a4c] ${
                        isSelected
                          ? "border-[#0a2d3c] bg-[#0a2d3c] text-[#f3f1ea] shadow-sm"
                          : "border-[#0c3140]/20 bg-white text-[#0a2d3c] hover:border-[#0e3a4c] hover:bg-[#edf4f6]"
                      }`}
                    >
                      <span>{policy.topicLabel}</span>
                      {(policy.isCustom || policy.modifiedLocally) && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                            isSelected
                              ? "bg-amber-400/25 text-amber-200"
                              : "bg-amber-100 text-amber-900"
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

          {/* Selected Option + Dynamic AI Prompt (Never hardcoded per option) */}
          {selectedPolicy && (
            <>
              {/* User Chosen Topic Bubble */}
              <div className="flex items-start justify-end gap-3">
                <div className="rounded-2xl rounded-tr-sm bg-[#0a2d3c] px-4 py-2.5 text-sm font-medium text-[#f3f1ea] shadow-xs">
                  {selectedPolicy.topicLabel}
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#0c3140]/15 bg-[#e7e6e2] text-[#071e28]">
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              {/* Unified Dynamic Follow-Up Prompt */}
              <div className="flex items-start gap-3.5">
                <span className="petrol-card-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#f3f1ea]">
                  <Bot className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="rounded-2xl rounded-tl-sm border border-[#0c3140]/12 bg-[#f5f4f0] px-4 py-3.5 text-sm leading-relaxed text-[#071e28]">
                    <p>
                      How can I assist you regarding your{" "}
                      <span className="font-semibold text-[#0d3a4b]">
                        {selectedPolicy.topicLabel}
                      </span>
                      ? Please tell me your issue and attach proof such as a{" "}
                      <span className="font-medium">
                        bill, written order, or invoice
                      </span>{" "}
                      (PDF, PNG, or JPEG).
                    </p>
                  </div>

                  {/* Active Policy Pill & Optional DB Record Context Toggle */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#355664]">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0c3140]/15 bg-[#edf4f6] px-2.5 py-1 font-mono font-medium text-[#0c3140]">
                      <ShieldCheck className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                      Active Policy: {selectedPolicy.id} (v{selectedPolicy.version})
                    </span>
                    {(selectedPolicy.isCustom || selectedPolicy.modifiedLocally) && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-900">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Frontend Preview Override
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowRecordContext((prev) => !prev)}
                      className="inline-flex items-center gap-1 rounded-full border border-[#0c3140]/15 bg-white px-2.5 py-1 font-medium text-[#0e3a4c] transition-colors hover:bg-[#edf4f6]"
                    >
                      <Database className="h-3 w-3" aria-hidden="true" />
                      <span>
                        Verified Record Context ({activeTransactionRecords.length})
                      </span>
                      {showRecordContext ? (
                        <ChevronUp className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3 w-3" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {showRecordContext && (
                    <div className="rounded-xl border border-[#0c3140]/15 bg-[#f8f8f6] p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#071e28]">
                          Simulated Backend Record State
                        </span>
                        {matchingScenarios.length > 0 && (
                          <select
                            aria-label="Choose backend record preset"
                            value={selectedRecordPresetId}
                            onChange={(e) =>
                              setSelectedRecordPresetId(e.target.value)
                            }
                            className="rounded-lg border border-[#0c3140]/20 bg-white px-2.5 py-1 text-xs font-medium text-[#071e28]"
                          >
                            {matchingScenarios.map((sc) => (
                              <option key={sc.id} value={sc.id}>
                                {sc.title} ({sc.case_id})
                              </option>
                            ))}
                            <option value="proof_only">
                              Proof-Only Intake Record (No Pre-Loaded Decision)
                            </option>
                          </select>
                        )}
                      </div>
                      <ul className="mt-2.5 space-y-1.5">
                        {activeTransactionRecords.map((rec) => (
                          <li
                            key={rec.id}
                            className="rounded-lg border border-[#0c3140]/10 bg-white px-3 py-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-semibold text-[#0a2d3c]">
                                {rec.id}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                                  rec.availability === "available"
                                    ? "bg-emerald-50 text-emerald-800"
                                    : "bg-amber-50 text-amber-900"
                                }`}
                              >
                                {rec.availability}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#365664]">
                              {rec.content ||
                                "(Source offline — no record content available)"}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Evaluated Conversation Turns */}
          {turns.map((turn) => (
            <div key={turn.id} className="space-y-5 border-t border-[#0c3140]/10 pt-5">
              {/* User Submitted Issue + Attached Files */}
              <div className="flex items-start justify-end gap-3">
                <div className="max-w-2xl space-y-2 rounded-2xl rounded-tr-sm bg-[#0a2d3c] px-4 py-3 text-sm text-[#f3f1ea] shadow-xs">
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {turn.userMessage}
                  </p>
                  {turn.attachedFilenames.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-white/15 pt-2">
                      {turn.attachedFilenames.map((name, idx) => (
                        <span
                          key={`${name}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[10px] text-[#c7edf7]"
                        >
                          <Paperclip className="h-3 w-3" aria-hidden="true" />
                          <span>{name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#0c3140]/15 bg-[#e7e6e2] text-[#071e28]">
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              {/* AI Policy Engine Final Verdict Bubble */}
              <div className="flex items-start gap-3.5">
                <span className="petrol-card-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#f3f1ea]">
                  <Bot className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-3.5">
                  {turn.error ? (
                    <div
                      role="alert"
                      className="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-xs text-rose-950"
                    >
                      <div className="flex items-start gap-2">
                        <AlertOctagon
                          className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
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
                      {/* Primary Verdict Card */}
                      <div className="rounded-2xl border border-[#0c3140]/15 bg-[#f7f7f4] p-5 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <DecisionBadge
                            decision={turn.result.data.decision}
                            size="lg"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-[#0c3140]/15 bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#071e28]">
                              {turn.result.data.reason_code}
                            </span>
                            {turn.result.decisionTrace?.stage_timings_ms && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#0c3140]/15 bg-white px-2.5 py-1 font-mono text-[10px] text-[#355664]">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {turn.result.decisionTrace.stage_timings_ms.total_ms}ms
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="mt-3.5 text-sm leading-relaxed text-[#0d2834]">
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
                                    ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
                                    : "border-amber-200 bg-amber-50/80 text-amber-950"
                                }`}
                              >
                                {isNoGap ? (
                                  <CheckCircle2
                                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <AlertTriangle
                                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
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
                            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#355664] uppercase">
                              Missing Required Info:
                            </span>
                            {turn.result.data.missing_fields.map((f) => (
                              <span
                                key={f}
                                className="rounded-full border border-amber-300 bg-amber-100/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-950"
                              >
                                {f}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Evidence IDs & Persuasion Flags */}
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#0c3140]/10 pt-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#355664] uppercase">
                              Verified Evidence:
                            </span>
                            {turn.result.data.evidence_ids.length > 0 ? (
                              turn.result.data.evidence_ids.map((id) => (
                                <span
                                  key={id}
                                  className="rounded-full border border-[#0c3140]/20 bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0a2d3c]"
                                >
                                  {id}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-[#54717e]">None</span>
                            )}
                          </div>

                          {turn.result.data.persuasion_flags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] text-[#54717e] uppercase">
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
                        <div className="rounded-2xl border border-[#0c3140]/12 bg-white p-4">
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[#0a2d3c] uppercase">
                              Deterministic Rule Verification ({turn.policyUsed.id})
                            </h3>
                            <span className="font-mono text-[10px] text-[#4a6977]">
                              {turn.result.decisionTrace.policy_family}
                            </span>
                          </div>
                          <ol className="space-y-1.5">
                            {turn.result.decisionTrace.rule_checks.map(
                              (chk, i) => (
                                <li
                                  key={`${chk.step}-${i}`}
                                  className="flex items-start gap-2 rounded-lg bg-[#f6f6f2] px-3 py-2 text-xs"
                                >
                                  {chk.status === "passed" ? (
                                    <CheckCircle2
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                                      aria-hidden="true"
                                    />
                                  ) : chk.status === "blocked" ? (
                                    <AlertTriangle
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <XCircle
                                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    <strong className="text-[#071e28]">
                                      {chk.step}:{" "}
                                    </strong>
                                    <span className="text-[#2f4e5c]">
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
                          <div className="rounded-2xl border border-[#0c3140]/12 bg-white p-4">
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[#0a2d3c] uppercase">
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
                                  <tr className="border-b border-zinc-200 text-[10px] uppercase text-zinc-500">
                                    <th className="py-1.5 pr-3">Field</th>
                                    <th className="py-1.5 pr-3">Uploaded Proof</th>
                                    <th className="py-1.5 pr-3">Backend Record</th>
                                    <th className="py-1.5">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                  {turn.result.decisionTrace.receipt_cross_check.checks.map(
                                    (c, idx) => (
                                      <tr key={`${c.field}-${idx}`}>
                                        <td className="py-2 pr-3 font-medium text-[#071e28]">
                                          {c.field}
                                        </td>
                                        <td className="py-2 pr-3 font-mono text-zinc-700">
                                          {c.proof_value}
                                        </td>
                                        <td className="py-2 pr-3 font-mono text-zinc-700">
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

                      {/* Proof Forensics Cards */}
                      {turn.result.proofAnalyses.length > 0 && (
                        <div className="space-y-3">
                          {turn.result.proofAnalyses.map((analysis) => (
                            <ProofAnalysisCard
                              key={analysis.proof_id}
                              analysis={analysis}
                            />
                          ))}
                        </div>
                      )}

                      {/* Simulated Action Receipt */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0c3140]/15 bg-[#071e28] px-4 py-2.5 text-xs text-[#d6e8ee]">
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
              className="flex items-start gap-3.5 border-t border-[#0c3140]/10 pt-5"
            >
              <span className="petrol-card-soft flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#8fd4e6]">
                <Bot className="h-4.5 w-4.5 animate-pulse" aria-hidden="true" />
              </span>
              <div className="flex-1 rounded-2xl rounded-tl-sm border border-[#0c3140]/15 bg-[#edf4f6] px-4 py-3.5 text-xs text-[#0a2d3c]">
                <p className="font-semibold">
                  Checking your request & proof against {selectedPolicy?.id}...
                </p>
                <p className="mt-1 text-[#355664]">
                  Extracting factual claims, running receipt/PDF forensics, and
                  evaluating deterministic TypeScript policy rules.
                </p>
              </div>
            </div>
          )}

          <div ref={bottomAnchorRef} />
        </div>

        {/* Bottom Composer (Unlocked once user picks a topic) */}
        <div className="border-t border-[#0c3140]/12 bg-[#f3f2ee] p-4 sm:p-5">
          {!selectedPolicy ? (
            <p className="text-center text-xs text-[#42606e]">
              Select one of the assistance options above to describe your issue
              and attach proof.
            </p>
          ) : (
            <form onSubmit={(e) => void handleSubmitIssue(e)} className="space-y-3">
              {/* Attached Proof Previews */}
              {proofs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {proofs.map(({ attachment, previewUrl }) => {
                    const isPdf = attachment.mime_type === "application/pdf";
                    return (
                      <div
                        key={attachment.id}
                        className="flex items-center gap-2 rounded-xl border border-[#0c3140]/15 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                      >
                        {isPdf ? (
                          <FileText
                            className="h-4 w-4 text-[#0e3a4c]"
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
                        <span className="max-w-[160px] truncate font-medium text-[#071e28]">
                          {attachment.filename}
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
                          className="rounded-full p-0.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {uploadError && (
                <div
                  role="alert"
                  className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{uploadError}</span>
                </div>
              )}

              <div className="rounded-2xl border border-[#0c3140]/20 bg-white p-2.5 shadow-xs focus-within:border-[#0e3a4c] focus-within:ring-2 focus-within:ring-[#0e3a4c]/15">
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
                  className="w-full resize-none bg-transparent px-2 py-1 text-sm text-[#071e28] placeholder:text-[#66828f] focus:outline-none disabled:opacity-60"
                />

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#0c3140]/10 pt-2">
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
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#0c3140]/20 bg-[#f6f6f2] px-3 py-1.5 text-xs font-medium text-[#0a2d3c] transition-colors hover:border-[#0a2d3c] hover:bg-[#edf4f6] ${
                        isEvaluating || proofs.length >= MAX_FILES
                          ? "pointer-events-none opacity-50"
                          : ""
                      }`}
                    >
                      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Attach Proof (PDF, PNG, JPEG · {proofs.length}/{MAX_FILES})
                      </span>
                    </label>

                    {sampleMessageForTopic && !messageInput && (
                      <button
                        type="button"
                        disabled={isEvaluating}
                        onClick={() => setMessageInput(sampleMessageForTopic)}
                        className="rounded-full border border-[#0c3140]/15 bg-white px-3 py-1.5 text-[11px] font-medium text-[#355664] transition-colors hover:bg-[#edf4f6] hover:text-[#071e28]"
                      >
                        Try Sample Issue
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isEvaluating || !messageInput.trim()}
                    className="petrol-card-soft inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold tracking-wider text-[#f3f1ea] uppercase transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>
                      {isEvaluating ? "Verifying..." : "Check Policy & Verdict"}
                    </span>
                    <SendHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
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

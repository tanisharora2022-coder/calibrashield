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
  History,
  Paperclip,
  Quote,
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
  mergedPriorProofCount: number;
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
    badgeClass: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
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

function StudioProofForensicsCard({
  analysis,
}: {
  analysis: ProofAnalysisResult;
}) {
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
  if (fields.subtotal_amount) {
    extractedList.push(["Subtotal", fields.subtotal_amount]);
  }
  if (fields.tax_amount) extractedList.push(["Tax", fields.tax_amount]);
  if (fields.total_amount) extractedList.push(["Total", fields.total_amount]);
  if (typeof fields.shows_damage === "boolean") {
    extractedList.push(["Damage Visible", fields.shows_damage ? "Yes" : "No"]);
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#12121a] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
        <div>
          <p className="font-mono text-[11px] font-bold tracking-wider text-[#d4ff00] uppercase">
            Proof Forensics · Pixel, Math &amp; AI-Patch Check
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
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
        <div className="flex items-start gap-2 text-xs leading-relaxed text-zinc-200">
          <FileSearch
            className="mt-0.5 h-4 w-4 shrink-0 text-purple-300"
            aria-hidden="true"
          />
          <p>{analysis.extracted_summary}</p>
        </div>

        {/* Numerical Structural & Deterministic Verification Strip */}
        {analysis.forensic_metrics && (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/8 bg-[#0b0b10] p-2.5 font-mono text-[10px] sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <span className="block text-zinc-500 uppercase">Header</span>
              <span
                className={
                  analysis.forensic_metrics.header_valid
                    ? "font-bold text-emerald-300"
                    : "font-bold text-rose-300"
                }
              >
                {analysis.forensic_metrics.header_valid ? "Valid" : "Mismatch"}
              </span>
            </div>
            <div>
              <span className="block text-zinc-500 uppercase">EXIF/Meta</span>
              <span className="font-bold text-zinc-200">
                {analysis.forensic_metrics.exif_present ? "Present" : "Stripped"}
              </span>
            </div>
            <div>
              <span className="block text-zinc-500 uppercase">JPEG DQT</span>
              <span className="font-bold text-zinc-200">
                {analysis.forensic_metrics.dqt_table_count}
              </span>
            </div>
            <div>
              <span className="block text-zinc-500 uppercase">Entropy Var</span>
              <span className="font-bold text-zinc-200">
                {analysis.forensic_metrics.entropy_variance.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="block text-zinc-500 uppercase">Receipt Math</span>
              <span
                className={
                  analysis.forensic_metrics.math_verified === "mismatch"
                    ? "font-bold text-rose-300"
                    : analysis.forensic_metrics.math_verified === "passed"
                      ? "font-bold text-emerald-300"
                      : "text-zinc-400"
                }
              >
                {analysis.forensic_metrics.math_verified}
              </span>
            </div>
            <div>
              <span className="block text-zinc-500 uppercase">Date Check</span>
              <span
                className={
                  analysis.forensic_metrics.date_verified === "future_date"
                    ? "font-bold text-rose-300"
                    : analysis.forensic_metrics.date_verified === "passed"
                      ? "font-bold text-emerald-300"
                      : "text-zinc-400"
                }
              >
                {analysis.forensic_metrics.date_verified}
              </span>
            </div>
          </div>
        )}

        {extractedList.length > 0 && (
          <dl className="grid grid-cols-2 gap-2 rounded-xl border border-white/8 bg-[#0b0b10] p-3 sm:grid-cols-4">
            {extractedList.map(([label, val]) => (
              <div key={label}>
                <dt className="font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
                  {label}
                </dt>
                <dd className="mt-0.5 truncate font-mono text-xs font-semibold text-white">
                  {val}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {/* Grounded Verbatim Citations & Regions */}
        {analysis.citations && analysis.citations.length > 0 && (
          <div>
            <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-purple-300 uppercase">
              <Quote className="h-3 w-3" aria-hidden="true" />
              <span>Grounded Document Citations</span>
            </p>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {analysis.citations.map((cit, idx) => (
                <li
                  key={`${cit.field}-${idx}`}
                  className="rounded-lg border border-purple-400/20 bg-purple-500/8 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-purple-300 uppercase">
                    <span>{cit.field}</span>
                    {cit.region && (
                      <span className="text-zinc-400">{cit.region}</span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-zinc-200">
                    &ldquo;{cit.quote}&rdquo;
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {analysis.forensic_signals.length > 0 && (
          <div>
            <p className="mb-1.5 font-mono text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
              Forensic Signals
            </p>
            <ul className="space-y-1 text-xs text-zinc-300">
              {analysis.forensic_signals.map((sig, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#d4ff00]" />
                  <span>{sig}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="border-t border-white/8 pt-2 text-[11px] text-zinc-500">
          {analysis.forensic_caveat}
        </p>
      </div>
    </div>
  );
}

export interface PolicyAssistantProps {
  stageMode?: boolean;
  preselectedTopicId?: string | null;
  onOpenSettings?: () => void;
}

export function PolicyAssistant({
  stageMode = false,
  preselectedTopicId = null,
  onOpenSettings,
}: PolicyAssistantProps = {}) {
  const searchParams = useSearchParams();
  const initialTopicParam = preselectedTopicId ?? searchParams.get("topic");

  const [policies, setPolicies] = useState<ManagedPolicy[]>(() =>
    getDefaultManagedPolicies()
  );
  const [selectedPolicyId, setSelectedPolicyId] = useState<string | null>(null);
  const [selectedRecordPresetId, setSelectedRecordPresetId] =
    useState<string>("none");
  const [showRecordContext, setShowRecordContext] = useState(false);

  const [messageInput, setMessageInput] = useState("");
  const [proofs, setProofs] = useState<UploadedProofItem[]>([]);
  // Multi-Turn Follow-Up Memory (#6): preserves previously uploaded proofs across turns
  const [retainedProofs, setRetainedProofs] = useState<UploadedProofItem[]>([]);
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
    setRetainedProofs([]);
    setUploadError(null);
  };

  const handleResetChat = () => {
    setSelectedPolicyId(null);
    setSelectedRecordPresetId("none");
    setTurns([]);
    setMessageInput("");
    setProofs([]);
    setRetainedProofs([]);
    setUploadError(null);
    setShowRecordContext(false);
  };

  const availableUploadSlots = Math.max(
    0,
    MAX_FILES - retainedProofs.length - proofs.length
  );

  const handleFilesSelected = async (fileList: FileList | null | undefined) => {
    setUploadError(null);
    if (!fileList || fileList.length === 0) return;

    if (availableUploadSlots <= 0) {
      setUploadError(
        `Maximum ${MAX_FILES} proof files allowed per thread (including retained follow-up proofs).`
      );
      return;
    }

    const picked = Array.from(fileList).slice(0, availableUploadSlots);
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
      const nextNum =
        retainedProofs.length + proofs.length + added.length + 1;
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

    // Merge retained follow-up proofs + newly attached proofs (normalized with unique IDs)
    const combinedProofItems = [...retainedProofs, ...proofs].slice(
      0,
      MAX_FILES
    );

    if (combinedProofItems.length === 0) {
      setUploadError(
        "Proof is required before any verdict can be issued. Please attach a bill, written order, or invoice (PDF, PNG, or JPEG) for AI authenticity & patch verification."
      );
      return;
    }

    setUploadError(null);

    const normalizedAttachments: ProofAttachment[] = combinedProofItems.map(
      (item, index) => {
        const prefix =
          item.attachment.mime_type === "application/pdf"
            ? "PROOF-PDF"
            : "PROOF-IMG";
        return {
          ...item.attachment,
          id: `${prefix}-0${index + 1}`,
        };
      }
    );

    // Combine prior user context cleanly on follow-up turns
    const priorMessages = turns.map((t) => t.userMessage).slice(-2);
    const fullCustomerMessage =
      priorMessages.length > 0
        ? `Prior context: ${priorMessages.join(" | ")}\nFollow-up update: ${trimmed}`
        : trimmed;

    const turnId = `CASE-${Date.now().toString(36).toUpperCase()}`;
    const requestPayload: EvaluateRequest = {
      case_id: turnId,
      policy_packet: {
        id: selectedPolicy.id,
        content: selectedPolicy.content,
        availability: selectedPolicy.availability,
      },
      transaction_records: activeTransactionRecords,
      customer_message: fullCustomerMessage,
      ...(normalizedAttachments.length === 1
        ? { proof_attachment: normalizedAttachments[0] }
        : { proof_attachments: normalizedAttachments }),
    };

    setIsEvaluating(true);
    const newlyAttachedNames = proofs.map((p) => p.attachment.filename);
    const mergedPriorCount = retainedProofs.length;

    const apiResponse = await evaluateCaseApi(requestPayload);

    setIsEvaluating(false);
    setMessageInput("");
    // Retain proofs in multi-turn session memory for follow-ups
    setRetainedProofs(combinedProofItems);
    setProofs([]);

    if (apiResponse.ok) {
      setTurns((prev) => [
        ...prev,
        {
          id: turnId,
          userMessage: trimmed,
          attachedFilenames: newlyAttachedNames,
          mergedPriorProofCount: mergedPriorCount,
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
          attachedFilenames: newlyAttachedNames,
          mergedPriorProofCount: mergedPriorCount,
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

  const totalProofsReady = retainedProofs.length + proofs.length;

  return (
    <div
      className={
        stageMode
          ? "mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col gap-3"
          : "mx-auto max-w-5xl px-4 pt-10 pb-12 sm:px-6 lg:px-8"
      }
    >
      {/* Compact Studio Header */}
      <div
        className={`cosmic-glass flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 px-4 py-3 sm:px-5 sm:py-3.5 ${
          stageMode ? "" : "mb-5"
        }`}
      >
        <div className="min-w-0">
          <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#ff9b5e] uppercase">
            02 · Proof-First Verification &amp; Multi-Turn Memory
          </span>
          <h1 className="font-display mt-0.5 truncate text-lg font-extrabold tracking-tight text-white uppercase sm:text-2xl">
            CalibraShield AI Assistant
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {selectedPolicy && (
            <button
              type="button"
              onClick={handleResetChat}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-white/6 px-3 py-1.5 text-[11px] font-bold tracking-wider text-white uppercase transition-colors hover:border-violet-400 hover:bg-violet-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New</span>
            </button>
          )}
          {onOpenSettings ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ff7a2f] to-[#a78bfa] px-3.5 py-1.5 text-[11px] font-extrabold tracking-wider text-white uppercase transition-opacity hover:opacity-90"
            >
              <span>Policies</span>
            </button>
          ) : (
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ff7a2f] to-[#a78bfa] px-3.5 py-1.5 text-[11px] font-extrabold tracking-wider text-white uppercase transition-opacity hover:opacity-90"
            >
              <span>Policies</span>
            </Link>
          )}
        </div>
      </div>

      {/* Main Conversational Surface */}
      <div
        className={`cosmic-glass flex flex-col overflow-hidden rounded-3xl border border-white/14 ${
          stageMode ? "min-h-0 flex-1" : ""
        }`}
      >
        <div
          className={`space-y-5 p-4 sm:p-6 ${
            stageMode ? "stage-scroll min-h-0 flex-1 overflow-y-auto" : ""
          }`}
        >
          {/* AI Greeting Turn */}
          <div className="flex items-start gap-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7c3aed] text-white shadow-[0_4px_14px_rgba(124,58,237,0.45)]">
              <Bot className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-3.5">
              <div className="inline-block rounded-2xl rounded-tl-sm border border-white/10 bg-[#1c1c28] px-4 py-3 text-sm text-white">
                <p className="font-bold text-white">
                  How can I assist you today?
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Pick a policy category below. Every verdict verifies proof
                  authenticity, receipt math, and policy clauses first.
                </p>
              </div>

              {/* Dynamic Topic Option Pills */}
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
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4ff00] ${
                        isSelected
                          ? "border-[#d4ff00] bg-[#d4ff00] text-[#0c0c10] shadow-[0_6px_20px_rgba(212,255,0,0.3)]"
                          : "border-white/12 bg-[#12121a] text-zinc-200 hover:border-purple-400/60 hover:bg-[#1c1c2a]"
                      }`}
                    >
                      <span>{policy.topicLabel}</span>
                      {(policy.isCustom || policy.modifiedLocally) && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                            isSelected
                              ? "bg-[#0c0c10]/15 text-[#0c0c10]"
                              : "bg-purple-500/25 text-purple-200"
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
              <div className="flex items-start justify-end gap-3">
                <div className="rounded-2xl rounded-tr-sm bg-[#7c3aed] px-4 py-2.5 text-sm font-semibold text-white shadow-sm">
                  {selectedPolicy.topicLabel}
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/8 text-white">
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div className="flex items-start gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7c3aed] text-white shadow-[0_4px_14px_rgba(124,58,237,0.45)]">
                  <Bot className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="rounded-2xl rounded-tl-sm border border-white/10 bg-[#1c1c28] px-4 py-3.5 text-sm leading-relaxed text-zinc-100">
                    <p>
                      How can I assist you regarding your{" "}
                      <span className="font-bold text-[#d4ff00]">
                        {selectedPolicy.topicLabel}
                      </span>
                      ? Please tell me your issue and attach proof such as a{" "}
                      <span className="font-semibold text-white">
                        bill, written order, or invoice
                      </span>{" "}
                      (PDF, PNG, or JPEG).
                    </p>
                  </div>

                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4ff00]/35 bg-[#d4ff00]/10 px-2.5 py-1 font-mono font-bold text-[#d4ff00]">
                      <ScanSearch className="h-3 w-3" aria-hidden="true" />
                      Pixel + Math + Patch Check Active
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#12121a] px-2.5 py-1 font-mono text-zinc-300">
                      <ShieldCheck
                        className="h-3 w-3 text-purple-300"
                        aria-hidden="true"
                      />
                      Policy: {selectedPolicy.id} (v{selectedPolicy.version})
                    </span>
                    {(selectedPolicy.isCustom || selectedPolicy.modifiedLocally) && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/40 bg-purple-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-purple-200">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Custom Compiler Ready
                      </span>
                    )}
                    {matchingScenarios.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowRecordContext((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/5 px-2.5 py-1 font-medium text-zinc-300 transition-colors hover:border-purple-400/50 hover:text-white"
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
                    <div className="rounded-xl border border-white/10 bg-[#101018] p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          Optional Backend Ledger Cross-Check
                        </span>
                        <select
                          aria-label="Choose optional backend record preset"
                          value={selectedRecordPresetId}
                          onChange={(e) =>
                            setSelectedRecordPresetId(e.target.value)
                          }
                          className="rounded-lg border border-white/15 bg-[#191926] px-2.5 py-1 text-xs font-medium text-white"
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
                        <p className="mt-2 text-[11px] text-zinc-400">
                          No pre-loaded backend records attached. CalibraShield
                          verifies every fact live from your uploaded proof
                          file(s) and governing policy.
                        </p>
                      ) : (
                        <ul className="mt-2.5 space-y-1.5">
                          {activeTransactionRecords.map((rec) => (
                            <li
                              key={rec.id}
                              className="rounded-lg border border-white/8 bg-[#161622] px-3 py-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] font-semibold text-purple-300">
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
                              <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">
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
              {/* User Turn */}
              <div className="flex items-start justify-end gap-3">
                <div className="max-w-2xl space-y-2 rounded-2xl rounded-tr-sm bg-[#7c3aed] px-4 py-3 text-sm text-white shadow-sm">
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {turn.userMessage}
                  </p>
                  {(turn.attachedFilenames.length > 0 ||
                    turn.mergedPriorProofCount > 0) && (
                    <div className="flex flex-wrap gap-1.5 border-t border-white/20 pt-2">
                      {turn.mergedPriorProofCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#d4ff00]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#eaff80]">
                          <History className="h-3 w-3" aria-hidden="true" />
                          <span>
                            +{turn.mergedPriorProofCount} Prior Proof Merged
                          </span>
                        </span>
                      )}
                      {turn.attachedFilenames.map((name, idx) => (
                        <span
                          key={`${name}-${idx}`}
                          className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 font-mono text-[10px] text-purple-100"
                        >
                          <Paperclip className="h-3 w-3" aria-hidden="true" />
                          <span>{name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/8 text-white">
                  <User className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              {/* AI Final Verdict Turn */}
              <div className="flex items-start gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7c3aed] text-white shadow-[0_4px_14px_rgba(124,58,237,0.45)]">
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
                      {/* Proof Forensics Cards FIRST */}
                      {turn.result.proofAnalyses.length > 0 && (
                        <div className="space-y-3">
                          {turn.result.proofAnalyses.map((analysis) => (
                            <StudioProofForensicsCard
                              key={analysis.proof_id}
                              analysis={analysis}
                            />
                          ))}
                        </div>
                      )}

                      {/* Primary Verdict Card */}
                      <div className="rounded-2xl border border-white/12 bg-[#1a1a25] p-5 shadow-md">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <DecisionBadge
                            decision={turn.result.data.decision}
                            size="lg"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-white/12 bg-black/35 px-3 py-1 font-mono text-[11px] font-semibold text-zinc-100">
                              {turn.result.data.reason_code}
                            </span>
                            {turn.result.decisionTrace?.stage_timings_ms && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-black/25 px-2.5 py-1 font-mono text-[10px] text-zinc-400">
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

                        <p className="mt-3.5 text-sm leading-relaxed text-zinc-100">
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

                        {turn.result.data.missing_fields.length > 0 && (
                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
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

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                              Verified Evidence:
                            </span>
                            {turn.result.data.evidence_ids.length > 0 ? (
                              turn.result.data.evidence_ids.map((id) => (
                                <span
                                  key={id}
                                  className="rounded-full border border-purple-400/35 bg-purple-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-purple-200"
                                >
                                  {id}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-zinc-500">None</span>
                            )}
                          </div>

                          {turn.result.data.persuasion_flags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] text-zinc-400 uppercase">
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
                        <div className="rounded-2xl border border-white/10 bg-[#12121a] p-4">
                          <div className="mb-2.5 flex items-center justify-between gap-2">
                            <h3 className="font-mono text-[11px] font-bold tracking-wider text-[#d4ff00] uppercase">
                              Deterministic Verification Steps (
                              {turn.policyUsed.id})
                            </h3>
                            <span className="font-mono text-[10px] text-purple-300">
                              {turn.result.decisionTrace.policy_family}
                            </span>
                          </div>
                          <ol className="space-y-1.5">
                            {turn.result.decisionTrace.rule_checks.map(
                              (chk, i) => (
                                <li
                                  key={`${chk.step}-${i}`}
                                  className="flex items-start gap-2 rounded-lg bg-[#0b0b10] px-3 py-2 text-xs"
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
                                    <span className="text-zinc-300">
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
                          <div className="rounded-2xl border border-white/10 bg-[#12121a] p-4">
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <h3 className="font-mono text-[11px] font-bold tracking-wider text-[#d4ff00] uppercase">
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
                                  <tr className="border-b border-white/10 text-[10px] uppercase text-zinc-400">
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
                                        <td className="py-2 pr-3 font-mono text-zinc-300">
                                          {c.proof_value}
                                        </td>
                                        <td className="py-2 pr-3 font-mono text-zinc-300">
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
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0b10] px-4 py-2.5 text-xs text-zinc-300">
                        <div className="flex items-center gap-2">
                          <TerminalSquare
                            className="h-4 w-4 text-[#d4ff00]"
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="font-mono text-white">
                              {turn.result.data.simulated_action.action_type}
                            </strong>{" "}
                            — {turn.result.data.simulated_action.description}
                          </span>
                        </div>
                        <span className="rounded-full border border-[#d4ff00]/35 bg-[#d4ff00]/12 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#d4ff00] uppercase">
                          SIMULATED · NOT EXECUTED
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ))}

          {/* Honest Processing Indicator */}
          {isEvaluating && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3.5 border-t border-white/10 pt-5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7c3aed] text-white">
                <Bot className="h-4.5 w-4.5 animate-pulse" aria-hidden="true" />
              </span>
              <div className="flex-1 rounded-2xl rounded-tl-sm border border-[#d4ff00]/30 bg-[#1a1a26] px-4 py-3.5 text-xs text-zinc-200">
                <p className="font-bold text-[#d4ff00]">
                  Verifying uploaded proof &amp; facts against{" "}
                  {selectedPolicy?.id}...
                </p>
                <p className="mt-1 text-zinc-400">
                  Running pixel/DQT/entropy pre-scan, deterministic receipt math
                  &amp; date checks, AI-patch inspection, and TypeScript policy
                  rules.
                </p>
              </div>
            </div>
          )}

          <div ref={bottomAnchorRef} />
        </div>

        {/* Bottom Composer with Multi-Turn Proof Memory */}
        <div className="border-t border-white/10 bg-[#101018] p-4 sm:p-5">
          {!selectedPolicy ? (
            <p className="text-center text-xs text-zinc-400">
              Select one of the assistance options above to describe your issue
              and attach proof (bill, written order, or invoice).
            </p>
          ) : (
            <form
              onSubmit={(e) => void handleSubmitIssue(e)}
              className="space-y-3"
            >
              {/* Multi-Turn Retained Memory Banner */}
              {retainedProofs.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-400/35 bg-purple-500/12 px-3 py-2 text-[11px] text-purple-100">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <History
                      className="h-3.5 w-3.5 shrink-0 text-[#d4ff00]"
                      aria-hidden="true"
                    />
                    <span className="font-semibold">
                      Multi-Turn Follow-Up Memory:
                    </span>
                    <span>
                      Keeping {retainedProofs.length} prior proof file(s) (
                      {retainedProofs
                        .map((p) => p.attachment.filename)
                        .join(", ")}
                      ) — attach another file to merge evidence!
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRetainedProofs([])}
                    className="rounded-full border border-white/15 bg-black/25 px-2.5 py-0.5 font-mono text-[10px] font-bold text-zinc-200 hover:border-rose-400 hover:text-rose-200"
                  >
                    Clear Memory
                  </button>
                </div>
              )}

              {/* Newly Attached Proof Previews */}
              {proofs.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {proofs.map(({ attachment, previewUrl }) => {
                    const isPdf = attachment.mime_type === "application/pdf";
                    return (
                      <div
                        key={attachment.id}
                        className="flex items-center gap-2 rounded-xl border border-[#d4ff00]/35 bg-[#191926] px-2.5 py-1.5 text-xs text-white"
                      >
                        {isPdf ? (
                          <FileText
                            className="h-4 w-4 text-[#d4ff00]"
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
                          Forensics Ready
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
                          className="rounded-full p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : retainedProofs.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                  <ScanSearch
                    className="h-3.5 w-3.5 shrink-0 text-[#d4ff00]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>Proof Required:</strong> Attach your bill, written
                    order, or invoice (PDF, PNG, or JPEG). No verdict will pass
                    until your file is inspected for AI generation, patches,
                    receipt math, and facts.
                  </span>
                </div>
              ) : null}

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

              <div className="rounded-2xl border border-white/12 bg-[#161622] p-2.5 focus-within:border-[#d4ff00] focus-within:ring-2 focus-within:ring-[#d4ff00]/15">
                <label htmlFor="assistant-issue-input" className="sr-only">
                  Describe your issue regarding {selectedPolicy.topicLabel}
                </label>
                <textarea
                  id="assistant-issue-input"
                  rows={3}
                  disabled={isEvaluating}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={
                    retainedProofs.length > 0
                      ? "Add follow-up details or attach an additional proof photo/PDF to merge into this verification..."
                      : `Describe your ${selectedPolicy.topicLabel.toLowerCase()} issue and attach a bill, written order, or invoice (PDF, PNG, JPEG)...`
                  }
                  className="w-full resize-none bg-transparent px-2 py-1 text-sm text-white placeholder:text-zinc-500 focus:outline-none disabled:opacity-60"
                />

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      id="assistant-proof-upload"
                      type="file"
                      multiple
                      accept="application/pdf,image/png,image/jpeg"
                      disabled={isEvaluating || availableUploadSlots <= 0}
                      onChange={(e) => void handleFilesSelected(e.target.files)}
                      className="sr-only"
                    />
                    <label
                      htmlFor="assistant-proof-upload"
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#8b5cf6]/50 bg-[#7c3aed]/20 px-3.5 py-1.5 text-xs font-bold text-purple-100 transition-colors hover:border-[#d4ff00] hover:bg-[#7c3aed]/35 ${
                        isEvaluating || availableUploadSlots <= 0
                          ? "pointer-events-none opacity-50"
                          : ""
                      }`}
                    >
                      <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Attach Proof (PDF, PNG, JPEG · {totalProofsReady}/
                        {MAX_FILES})
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      isEvaluating ||
                      !messageInput.trim() ||
                      totalProofsReady === 0
                    }
                    className="inline-flex items-center gap-2 rounded-full bg-[#d4ff00] px-5 py-2 text-xs font-extrabold tracking-wider text-[#0c0c10] uppercase shadow-[0_6px_18px_rgba(212,255,0,0.28)] transition-all hover:bg-[#e1ff4d] disabled:cursor-not-allowed disabled:opacity-40"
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

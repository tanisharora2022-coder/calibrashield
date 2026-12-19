"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  FileWarning,
  Inbox,
  Info,
  KeyRound,
  LayoutDashboard,
  ShieldCheck,
  TerminalSquare,
  XCircle,
} from "lucide-react";
import { DecisionBadge } from "@/components/ui/DecisionBadge";
import { EvidenceChip } from "@/components/ui/EvidenceChip";
import { FlagChip } from "@/components/ui/FlagChip";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatusPill } from "@/components/ui/StatusPill";
import { WorkbenchJsonViewer } from "@/components/workbench/JsonViewer";
import {
  ProcessingSteps,
  type ProcessingStageStates,
} from "@/components/workbench/ProcessingSteps";
import { ProofAnalysisCard } from "@/components/workbench/ProofAnalysisCard";
import type { DecisionTracePayload } from "@/lib/api/evaluate";
import type { EvaluateOutput, ProofAnalysisResult } from "@/lib/schemas";

export interface EvaluationErrorState {
  title: string;
  message: string;
  details?: Array<{ path: string; message: string }>;
}

export interface DecisionPanelProps {
  advancedMode: boolean;
  hasSelectedCase: boolean;
  isEvaluating: boolean;
  stages: ProcessingStageStates;
  error: EvaluationErrorState | null;
  decision: EvaluateOutput | null;
  proofAnalyses: ProofAnalysisResult[];
  decisionTrace: DecisionTracePayload | null;
  rawCustomerMessage: string | null;
  scrubbedMessage: string | null;
  highlightedEvidenceIds: readonly string[];
  missingEvidenceNotice: string | null;
  onEvidenceChipClick: (id: string) => void;
}

type OutputTab = "structured" | "raw_json";

export function DecisionPanel({
  advancedMode,
  hasSelectedCase,
  isEvaluating,
  stages,
  error,
  decision,
  proofAnalyses,
  decisionTrace,
  rawCustomerMessage,
  scrubbedMessage,
  highlightedEvidenceIds,
  missingEvidenceNotice,
  onEvidenceChipClick,
}: DecisionPanelProps) {
  const [outputTab, setOutputTab] = useState<OutputTab>("structured");
  const [auditExpanded, setAuditExpanded] = useState(false);

  if (isEvaluating) {
    return (
      <div className="flex flex-col gap-4">
        <ProcessingSteps stages={stages} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <ProcessingSteps stages={stages} errorMessage={error.message} />

        <SectionCard
          title="Evaluation Error"
          action={<StatusPill label="Request Failed" tone="rose" />}
        >
          <div role="alert" className="space-y-3">
            <div className="flex items-start gap-2.5 text-rose-900">
              <AlertOctagon
                className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold">{error.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-700">
                  {error.message}
                </p>
              </div>
            </div>

            {error.details && error.details.length > 0 && (
              <ul className="space-y-1.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3 font-mono text-xs text-rose-900">
                {error.details.map((item, idx) => (
                  <li key={`${item.path}-${idx}`}>
                    <span className="font-semibold text-rose-700">
                      {item.path}:
                    </span>{" "}
                    {item.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SectionCard>
      </div>
    );
  }

  if (!decision) {
    return (
      <SectionCard
        title="Decision Output"
        subtitle="Deterministic verdict, receipt forensics, and audit trail"
      >
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-500">
            <Inbox className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-semibold text-zinc-950">
            {hasSelectedCase ? "Ready to Evaluate" : "No Case Selected"}
          </h3>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-500">
            {hasSelectedCase
              ? "Click Evaluate Case on the left (optionally attach a receipt or photo proof) to run deterministic policy verification."
              : "Choose a scenario on the left to start."}
          </p>
        </div>
      </SectionCard>
    );
  }

  const isAiUnavailableFallback =
    decision.reason_code === "AI_ANALYSIS_UNAVAILABLE";
  const highlightedSet = new Set(highlightedEvidenceIds);
  const showAuditDetails = advancedMode || auditExpanded;

  return (
    <div className="flex flex-col gap-4">
      {advancedMode && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-500">
            Verified API Response ·{" "}
            <span className="font-mono font-semibold text-zinc-900">
              {decision.case_id}
            </span>
          </span>
          <div
            role="tablist"
            aria-label="Decision output view"
            className="inline-flex rounded-full border border-zinc-200 bg-zinc-100/80 p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={outputTab === "structured"}
              onClick={() => setOutputTab("structured")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                outputTab === "structured"
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Structured</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={outputTab === "raw_json"}
              onClick={() => setOutputTab("raw_json")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                outputTab === "raw_json"
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Raw Output JSON</span>
            </button>
          </div>
        </div>
      )}

      {advancedMode && outputTab === "raw_json" ? (
        <WorkbenchJsonViewer decision={decision} />
      ) : (
        <>
          {isAiUnavailableFallback && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 text-xs text-indigo-950"
            >
              <KeyRound
                className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-indigo-950">
                  AI Extraction Unavailable — Safe Escalation Triggered
                </p>
                <p className="mt-1 leading-relaxed text-indigo-900/90">
                  Check your{" "}
                  <code className="font-mono font-semibold">GEMINI_API_KEY</code>{" "}
                  in <code className="font-mono font-semibold">.env.local</code>.
                  CalibraShield escalated safely without guessing.
                </p>
              </div>
            </div>
          )}

          {/* 1. Primary Verdict Card */}
          <SectionCard
            title="Deterministic Verdict"
            subtitle={`Case ${decision.case_id}`}
            action={
              <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 font-mono text-xs font-semibold text-zinc-900">
                {decision.reason_code}
              </span>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <DecisionBadge decision={decision.decision} size="lg" />
                <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                  <ShieldCheck
                    className="h-4 w-4 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>Deterministic TypeScript rules</span>
                </span>
              </div>

              <p className="text-sm leading-relaxed text-zinc-800">
                {decision.explanation}
              </p>

              {decision.key_inconsistency_or_gap && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-xs text-amber-950">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <span>{decision.key_inconsistency_or_gap}</span>
                </div>
              )}
            </div>
          </SectionCard>

          {/* 2. Compact Rule-Check Timeline, Policy Binding & Stage Timing */}
          {decisionTrace && (
            <SectionCard
              title="Rule-Check Timeline & Next Action"
              subtitle={`Policy ${decisionTrace.policy_id} (v${decisionTrace.policy_version} · ${decisionTrace.policy_family})`}
              action={
                decisionTrace.stage_timings_ms ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[11px] text-zinc-600">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {decisionTrace.stage_timings_ms.total_ms}ms (AI{" "}
                      {decisionTrace.stage_timings_ms.extraction_ms}ms · Engine{" "}
                      {decisionTrace.stage_timings_ms.policy_ms}ms)
                    </span>
                  </span>
                ) : null
              }
            >
              <div className="space-y-3">
                <ol className="space-y-1.5">
                  {decisionTrace.rule_checks.map((check, idx) => (
                    <li
                      key={`${check.step}-${idx}`}
                      className="flex items-start gap-2 rounded-lg border border-zinc-100 bg-zinc-50/70 px-3 py-2 text-xs"
                    >
                      {check.status === "passed" ? (
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                      ) : check.status === "blocked" ? (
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
                      <div>
                        <span className="font-semibold text-zinc-900">
                          {check.step}:{" "}
                        </span>
                        <span className="text-zinc-700">{check.detail}</span>
                      </div>
                    </li>
                  ))}
                </ol>

                <p className="rounded-xl border border-purple-200/70 bg-purple-50/60 px-3 py-2 text-xs text-purple-950">
                  <span className="font-semibold">Next Action: </span>
                  {decisionTrace.recommended_next_action}
                </p>
              </div>
            </SectionCard>
          )}

          {/* 3. Side-by-Side Receipt vs. Database Cross-Check */}
          {decisionTrace?.receipt_cross_check &&
            decisionTrace.receipt_cross_check.checks.length > 0 && (
              <SectionCard
                title="Side-by-Side Receipt Cross-Check"
                subtitle="Uploaded proof values compared directly against authoritative database records"
                action={
                  <StatusPill
                    label={
                      decisionTrace.receipt_cross_check.has_mismatch
                        ? "Mismatch Found"
                        : "All Fields Match"
                    }
                    tone={
                      decisionTrace.receipt_cross_check.has_mismatch
                        ? "rose"
                        : "emerald"
                    }
                  />
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-[11px] uppercase tracking-wider text-zinc-500">
                        <th className="py-2 pr-3 font-medium">Field</th>
                        <th className="py-2 pr-3 font-medium">Uploaded Proof</th>
                        <th className="py-2 pr-3 font-medium">Database Record</th>
                        <th className="py-2 font-medium">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {decisionTrace.receipt_cross_check.checks.map(
                        (chk, idx) => (
                          <tr
                            key={`${chk.field}-${chk.proof_id}-${chk.record_id}-${idx}`}
                          >
                            <td className="py-2 pr-3 font-mono text-zinc-900">
                              {chk.field}
                            </td>
                            <td className="py-2 pr-3 font-mono text-zinc-700">
                              {chk.proof_value}{" "}
                              <span className="text-[10px] text-zinc-400">
                                ({chk.proof_id})
                              </span>
                            </td>
                            <td className="py-2 pr-3 font-mono text-zinc-700">
                              {chk.record_value}{" "}
                              <span className="text-[10px] text-zinc-400">
                                ({chk.record_id})
                              </span>
                            </td>
                            <td className="py-2">
                              <StatusPill
                                label={
                                  chk.status === "match" ? "Match" : "Mismatch"
                                }
                                tone={
                                  chk.status === "match" ? "emerald" : "rose"
                                }
                              />
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            )}

          {/* 4. Uploaded Receipt / PDF Proof Forensics Cards */}
          {proofAnalyses.map((pa) => (
            <ProofAnalysisCard key={pa.proof_id} analysis={pa} />
          ))}

          {/* 3. Evidence IDs & Missing Fields */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SectionCard
              title="Verified Evidence"
              subtitle="Click to highlight source record"
            >
              {decision.evidence_ids.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {decision.evidence_ids.map((id) => (
                      <EvidenceChip
                        key={id}
                        id={id}
                        isHighlighted={highlightedSet.has(id)}
                        onClick={onEvidenceChipClick}
                      />
                    ))}
                  </div>
                  {missingEvidenceNotice && (
                    <p
                      role="status"
                      className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900"
                    >
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{missingEvidenceNotice}</span>
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs italic text-zinc-500">
                  No verified evidence cited.
                </p>
              )}
            </SectionCard>

            <SectionCard
              title="Missing Verification"
              subtitle="Required before final resolution"
            >
              {decision.missing_fields.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {decision.missing_fields.map((field) => (
                    <span
                      key={field}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-xs text-amber-900"
                    >
                      <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                      {field}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  No missing fields required.
                </p>
              )}
            </SectionCard>
          </div>

          {/* 4. Simulated Action Receipt */}
          <SectionCard
            title="Action Receipt"
            action={
              <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-900">
                SIMULATED · NOT EXECUTED
              </span>
            }
          >
            <div className="flex items-start gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5">
              <TerminalSquare
                className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-zinc-900">
                    {decision.simulated_action.action_type}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    executed={String(decision.simulated_action.executed)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-zinc-700">
                  {decision.simulated_action.description}
                </p>
              </div>
            </div>
          </SectionCard>

          {/* 5. Collapsible Audit Details & Raw JSON (clean in Simple mode, open in Advanced mode) */}
          <section className="rounded-2xl border border-purple-200/70 bg-white/95 shadow-[0_2px_14px_rgba(109,40,217,0.05)]">
            <button
              type="button"
              onClick={() => setAuditExpanded((prev) => !prev)}
              aria-expanded={showAuditDetails}
              className="flex w-full items-center justify-between gap-2 px-5 py-3.5 text-left"
            >
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-900">
                  Audit Details, Flags &amp; Raw JSON
                </span>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {decision.persuasion_flags.length} persuasion flag
                  {decision.persuasion_flags.length === 1 ? "" : "s"} ·{" "}
                  {decision.tracked_facts.length} tracked fact
                  {decision.tracked_facts.length === 1 ? "" : "s"}
                </p>
              </div>
              {!advancedMode &&
                (showAuditDetails ? (
                  <ChevronUp className="h-4 w-4 text-zinc-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-zinc-500" />
                ))}
            </button>

            {showAuditDetails && (
              <div className="space-y-5 border-t border-zinc-100 p-5">
                {/* Raw vs Scrubbed */}
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Raw Customer Message
                    </p>
                    <p className="text-xs leading-relaxed text-zinc-700">
                      {rawCustomerMessage || "Not available."}
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-700">
                      Scrubbed Factual Summary
                    </p>
                    <p className="text-xs leading-relaxed text-zinc-800">
                      {scrubbedMessage || "Scrubbed message unavailable."}
                    </p>
                  </div>
                </div>

                {/* Persuasion Flags */}
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Deception Radar Flags (Audit Only)
                  </p>
                  {decision.persuasion_flags.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {decision.persuasion_flags.map((flag) => (
                        <FlagChip key={flag} flag={flag} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">
                      No persuasion tactics flagged.
                    </p>
                  )}
                </div>

                {/* Tracked Facts */}
                {decision.tracked_facts.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-[11px] uppercase tracking-wider text-zinc-500">
                          <th className="py-2 pr-3 font-medium">Field</th>
                          <th className="py-2 pr-3 font-medium">Value</th>
                          <th className="py-2 pr-3 font-medium">Source</th>
                          <th className="py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {decision.tracked_facts.map((fact, idx) => (
                          <tr key={`${fact.field}-${fact.source_id}-${idx}`}>
                            <td className="py-2 pr-3 font-mono text-zinc-900">
                              {fact.field}
                            </td>
                            <td className="py-2 pr-3 font-mono font-medium text-indigo-700">
                              {String(fact.value)}
                            </td>
                            <td className="py-2 pr-3 font-mono text-zinc-600">
                              {fact.source_id}
                            </td>
                            <td className="py-2">
                              <StatusPill
                                label={fact.verified ? "Verified" : "Unverified"}
                                tone={fact.verified ? "emerald" : "amber"}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <WorkbenchJsonViewer decision={decision} />
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

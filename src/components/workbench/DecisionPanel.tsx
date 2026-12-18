"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Code2,
  FileWarning,
  Inbox,
  Info,
  KeyRound,
  LayoutDashboard,
  ShieldCheck,
  TerminalSquare,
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
import type { EvaluateOutput } from "@/lib/schemas";

export interface EvaluationErrorState {
  title: string;
  message: string;
  details?: Array<{ path: string; message: string }>;
}

export interface DecisionPanelProps {
  hasSelectedCase: boolean;
  isEvaluating: boolean;
  stages: ProcessingStageStates;
  error: EvaluationErrorState | null;
  decision: EvaluateOutput | null;
  rawCustomerMessage: string | null;
  scrubbedMessage: string | null;
  highlightedEvidenceIds: readonly string[];
  missingEvidenceNotice: string | null;
  onEvidenceChipClick: (id: string) => void;
}

type OutputTab = "structured" | "raw_json";

export function DecisionPanel({
  hasSelectedCase,
  isEvaluating,
  stages,
  error,
  decision,
  rawCustomerMessage,
  scrubbedMessage,
  highlightedEvidenceIds,
  missingEvidenceNotice,
  onEvidenceChipClick,
}: DecisionPanelProps) {
  const [outputTab, setOutputTab] = useState<OutputTab>("structured");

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

        <WorkbenchJsonViewer decision={null} hasError />
      </div>
    );
  }

  if (!decision) {
    return (
      <div className="flex flex-col gap-4">
        <SectionCard
          title="Decision Output"
          subtitle="Deterministic policy verdict and audit trail"
          action={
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
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                  outputTab === "structured"
                    ? "bg-white text-zinc-950 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                <LayoutDashboard className="h-3 w-3" aria-hidden="true" />
                <span>Overview</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={outputTab === "raw_json"}
                onClick={() => setOutputTab("raw_json")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                  outputTab === "raw_json"
                    ? "bg-white text-zinc-950 shadow-xs"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                <Code2 className="h-3 w-3" aria-hidden="true" />
                <span>Raw Output JSON</span>
              </button>
            </div>
          }
        >
          {outputTab === "raw_json" ? (
            <WorkbenchJsonViewer decision={null} />
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-500">
                <Inbox className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-950">
                {hasSelectedCase
                  ? "No Decision Available Yet"
                  : "No Case Selected"}
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-500">
                {hasSelectedCase
                  ? "Click Evaluate Case in the left panel to run structured extraction and deterministic policy evaluation against the attached records."
                  : "Choose a scenario group or paste a valid JSON payload to begin a policy review."}
              </p>
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  const isAiUnavailableFallback =
    decision.reason_code === "AI_ANALYSIS_UNAVAILABLE";
  const highlightedSet = new Set(highlightedEvidenceIds);

  return (
    <div className="flex flex-col gap-4">
      {/* Output View Switcher */}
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
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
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
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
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

      {outputTab === "raw_json" ? (
        <WorkbenchJsonViewer decision={decision} />
      ) : (
        <>
          {/* Missing API Configuration / AI Fallback Banner */}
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
                  Configure{" "}
                  <code className="font-mono font-semibold text-indigo-950">
                    GEMINI_API_KEY
                  </code>{" "}
                  (or optional{" "}
                  <code className="font-mono font-semibold text-indigo-950">
                    GROQ_API_KEY
                  </code>
                  ) in{" "}
                  <code className="font-mono font-semibold text-indigo-950">
                    .env.local
                  </code>{" "}
                  to enable live structured extraction. CalibraShield escalated
                  this case safely without fabricating an approval or rejection.
                </p>
              </div>
            </div>
          )}

          {/* A, B, C: Primary Verdict Header Card */}
          <SectionCard
            title="Deterministic Verdict"
            subtitle={`Case ${decision.case_id}`}
            action={
              <span
                aria-label={`Reason code ${decision.reason_code}`}
                className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 font-mono text-xs font-semibold text-zinc-900"
              >
                {decision.reason_code}
              </span>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <DecisionBadge decision={decision.decision} size="lg" />
                <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <ShieldCheck
                    className="h-4 w-4 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>Evaluated by deterministic TypeScript rules</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-zinc-800">
                {decision.explanation}
              </p>

              {decision.key_inconsistency_or_gap && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs text-amber-950">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-semibold">
                      Key Inconsistency / Gap:{" "}
                    </span>
                    <span>{decision.key_inconsistency_or_gap}</span>
                  </div>
                </div>
              )}
            </div>
          </SectionCard>

          {/* D: Raw vs Scrubbed Message Comparison */}
          <SectionCard
            title="Message Neutralization"
            subtitle="Raw untrusted customer message vs. emotionally scrubbed factual claims"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Raw Customer Message
                </p>
                <p className="text-xs leading-relaxed text-zinc-700">
                  {rawCustomerMessage || "Not available."}
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                  Scrubbed Factual Summary
                </p>
                {scrubbedMessage ? (
                  <p className="text-xs leading-relaxed text-zinc-800">
                    {scrubbedMessage}
                  </p>
                ) : (
                  <p className="text-xs italic text-zinc-500">
                    Scrubbed message unavailable (upstream AI extraction did not
                    produce a neutralized summary).
                  </p>
                )}
              </div>
            </div>
          </SectionCard>

          {/* E, F, G: Interactive Evidence IDs, Missing Fields, Persuasion Flags */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SectionCard
              title="Verified Evidence IDs"
              subtitle="Click any chip to highlight & scroll to the source record"
            >
              {decision.evidence_ids.length > 0 ? (
                <div className="space-y-2.5">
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
                    <div
                      role="status"
                      className="flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900"
                    >
                      <Info
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{missingEvidenceNotice}</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs italic text-zinc-500">
                  No verified evidence IDs cited for this decision.
                </p>
              )}
            </SectionCard>

            <SectionCard
              title="Missing Fields"
              subtitle="Required verifications blocking resolution"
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

          <SectionCard
            title="Deception Radar · Audit Flags"
            subtitle="Non-overriding audit metadata — never automatically rejects eligible cases"
          >
            {decision.persuasion_flags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {decision.persuasion_flags.map((flag) => (
                  <FlagChip key={flag} flag={flag} />
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">
                No persuasion or adversarial tactics flagged.
              </p>
            )}
          </SectionCard>

          {/* H: Simulated Action Receipt */}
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

          {/* Tracked Facts Provenance Table */}
          <SectionCard
            title="Tracked Facts & Provenance"
            subtitle={`${decision.tracked_facts.length} tracked fact${
              decision.tracked_facts.length === 1 ? "" : "s"
            }`}
          >
            {decision.tracked_facts.length === 0 ? (
              <p className="text-xs italic text-zinc-500">
                No tracked facts recorded for this evaluation.
              </p>
            ) : (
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
                        <td className="py-2.5 pr-3 font-mono text-zinc-900">
                          {fact.field}
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-medium text-indigo-700">
                          {String(fact.value)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-zinc-600">
                          {fact.source_id}{" "}
                          <span className="text-[10px] text-zinc-400">
                            ({fact.source_type})
                          </span>
                        </td>
                        <td className="py-2.5">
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
          </SectionCard>

          {/* Inline Raw Output JSON Viewer */}
          <WorkbenchJsonViewer decision={decision} />
        </>
      )}
    </div>
  );
}

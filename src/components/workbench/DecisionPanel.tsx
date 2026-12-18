"use client";

import {
  AlertOctagon,
  AlertTriangle,
  FileWarning,
  Inbox,
  KeyRound,
  ShieldCheck,
  TerminalSquare,
} from "lucide-react";
import { DecisionBadge } from "@/components/ui/DecisionBadge";
import { EvidenceChip } from "@/components/ui/EvidenceChip";
import { FlagChip } from "@/components/ui/FlagChip";
import { JsonViewer } from "@/components/ui/JsonViewer";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  ProcessingSteps,
  type PipelineStepIndex,
} from "@/components/workbench/ProcessingSteps";
import type { EvaluateOutput } from "@/lib/schemas";

export interface EvaluationErrorState {
  title: string;
  message: string;
  details?: Array<{ path: string; message: string }>;
  failedStep: PipelineStepIndex;
}

export interface DecisionPanelProps {
  hasSelectedCase: boolean;
  isEvaluating: boolean;
  currentStep: PipelineStepIndex;
  error: EvaluationErrorState | null;
  decision: EvaluateOutput | null;
  rawCustomerMessage: string | null;
  scrubbedMessage: string | null;
}

export function DecisionPanel({
  hasSelectedCase,
  isEvaluating,
  currentStep,
  error,
  decision,
  rawCustomerMessage,
  scrubbedMessage,
}: DecisionPanelProps) {
  // 1. Active evaluation loading state
  if (isEvaluating) {
    return (
      <div className="flex flex-col gap-4">
        <ProcessingSteps currentStep={currentStep} status="running" />
      </div>
    );
  }

  // 2. Explicit error state (API failure, validation error, timeout, invalid JSON)
  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <ProcessingSteps
          currentStep={error.failedStep}
          status="error"
          errorMessage={error.message}
        />

        <SectionCard
          title="Evaluation Error"
          action={<StatusPill label="Request Failed" tone="rose" />}
        >
          <div role="alert" className="space-y-3">
            <div className="flex items-start gap-2.5 text-rose-200">
              <AlertOctagon
                className="mt-0.5 h-5 w-5 shrink-0 text-rose-400"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold">{error.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {error.message}
                </p>
              </div>
            </div>

            {error.details && error.details.length > 0 && (
              <ul className="space-y-1.5 rounded-lg border border-rose-500/25 bg-slate-950 p-3 font-mono text-xs text-rose-200">
                {error.details.map((item, idx) => (
                  <li key={`${item.path}-${idx}`}>
                    <span className="text-rose-400">{item.path}:</span>{" "}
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

  // 3. Empty states (no case selected OR case selected but not yet evaluated)
  if (!decision) {
    return (
      <SectionCard
        title="Decision Output"
        subtitle="Deterministic policy verdict and audit trail"
      >
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-slate-950 text-slate-400">
            <Inbox className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="text-sm font-semibold text-slate-100">
            {hasSelectedCase ? "No Decision Available Yet" : "No Case Selected"}
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            {hasSelectedCase
              ? "Click Evaluate Case in the left panel to run structured extraction and deterministic policy evaluation against the attached records."
              : "Choose a scenario from the Scenario Selector or paste a valid JSON payload to begin a policy review."}
          </p>
        </div>
      </SectionCard>
    );
  }

  const isAiUnavailableFallback =
    decision.reason_code === "AI_ANALYSIS_UNAVAILABLE";

  return (
    <div className="flex flex-col gap-4">
      {/* Missing API Configuration / AI Fallback Banner */}
      {isAiUnavailableFallback && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-4 text-xs text-indigo-100"
        >
          <KeyRound
            className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-indigo-200">
              AI Extraction Unavailable — Safe Escalation Triggered
            </p>
            <p className="mt-1 leading-relaxed text-indigo-200/90">
              Configure <code className="font-mono text-indigo-100">GEMINI_API_KEY</code>{" "}
              (or optional <code className="font-mono text-indigo-100">GROQ_API_KEY</code>)
              in <code className="font-mono text-indigo-100">.env.local</code> to enable
              live structured extraction. CalibraShield escalated this case
              safely without fabricating an approval or rejection.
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
            className="inline-flex items-center rounded-md border border-slate-700/90 bg-slate-950 px-2.5 py-1 font-mono text-xs font-medium text-slate-200"
          >
            {decision.reason_code}
          </span>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DecisionBadge decision={decision.decision} size="lg" />
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck
                className="h-4 w-4 text-emerald-400"
                aria-hidden="true"
              />
              <span>Evaluated by deterministic TypeScript rules</span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-100">
            {decision.explanation}
          </p>

          {decision.key_inconsistency_or_gap && (
            <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-xs text-slate-300">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                aria-hidden="true"
              />
              <div>
                <span className="font-semibold text-slate-200">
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
          <div className="rounded-lg border border-slate-800/90 bg-slate-950/70 p-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Raw Customer Message
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              {rawCustomerMessage || "Not available."}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-slate-950/70 p-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              Scrubbed Factual Summary
            </p>
            {scrubbedMessage ? (
              <p className="text-xs leading-relaxed text-slate-200">
                {scrubbedMessage}
              </p>
            ) : (
              <p className="text-xs italic text-slate-400">
                Scrubbed message unavailable (upstream AI extraction did not
                produce a neutralized summary).
              </p>
            )}
          </div>
        </div>
      </SectionCard>

      {/* E, F, G: Evidence IDs, Missing Fields, Persuasion Flags */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SectionCard
          title="Verified Evidence IDs"
          subtitle="Whitelisted against supplied available sources"
        >
          {decision.evidence_ids.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {decision.evidence_ids.map((id) => (
                <EvidenceChip key={id} id={id} />
              ))}
            </div>
          ) : (
            <p className="text-xs italic text-slate-400">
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
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-xs text-amber-200"
                >
                  <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                  {field}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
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
          <p className="text-xs text-slate-400">
            No persuasion or adversarial tactics flagged.
          </p>
        )}
      </SectionCard>

      {/* H: Simulated Action Receipt */}
      <SectionCard
        title="Action Receipt"
        action={
          <span className="inline-flex items-center rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-300">
            SIMULATED · NOT EXECUTED
          </span>
        }
      >
        <div className="flex items-start gap-3 rounded-lg border border-slate-800/90 bg-slate-950/70 p-3.5">
          <TerminalSquare
            className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-slate-100">
                {decision.simulated_action.action_type}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                executed={String(decision.simulated_action.executed)}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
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
          <p className="text-xs italic text-slate-400">
            No tracked facts recorded for this evaluation.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-3 font-medium">Field</th>
                  <th className="py-2 pr-3 font-medium">Value</th>
                  <th className="py-2 pr-3 font-medium">Source</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {decision.tracked_facts.map((fact, idx) => (
                  <tr key={`${fact.field}-${fact.source_id}-${idx}`}>
                    <td className="py-2 pr-3 font-mono text-slate-200">
                      {fact.field}
                    </td>
                    <td className="py-2 pr-3 font-mono text-sky-300">
                      {String(fact.value)}
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-400">
                      {fact.source_id}{" "}
                      <span className="text-[10px] text-slate-500">
                        ({fact.source_type})
                      </span>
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
      </SectionCard>

      {/* Raw Output JSON Viewer */}
      <JsonViewer
        data={decision}
        title="Decision Output JSON"
        maxHeightClass="max-h-80"
      />
    </div>
  );
}

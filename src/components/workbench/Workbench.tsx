"use client";

import { useEffect, useRef, useState } from "react";
import {
  DecisionPanel,
  type EvaluationErrorState,
} from "@/components/workbench/DecisionPanel";
import { Header } from "@/components/workbench/Header";
import { InputPanel } from "@/components/workbench/InputPanel";
import { PairedComparisonStrip } from "@/components/workbench/PairedComparisonStrip";
import type { ProcessingStageStates } from "@/components/workbench/ProcessingSteps";
import type { UploadedProofItem } from "@/components/workbench/ProofUploader";
import {
  SessionMetricsBar,
  type SessionMetrics,
} from "@/components/workbench/SessionMetricsBar";
import {
  evaluateCaseApi,
  type DecisionTracePayload,
} from "@/lib/api/evaluate";
import {
  COMPARISON_GROUPS,
  getScenariosByGroup,
  SCENARIO_REGISTRY,
  toEvaluateRequest,
  type ComparisonGroupId,
  type ScenarioDefinition,
} from "@/lib/fixtures/scenarios";
import {
  EvaluateRequestSchema,
  type EvaluateOutput,
  type EvaluateRequest,
  type ProofAnalysisResult,
} from "@/lib/schemas";

const IDLE_STAGES: ProcessingStageStates = {
  inputValidation: "pending",
  extraction: "pending",
  policyEvaluation: "pending",
  schemaVerification: "pending",
};

const INITIAL_METRICS: SessionMetrics = {
  total: 0,
  approve: 0,
  reject: 0,
  request_info: 0,
  escalate: 0,
  timeouts: 0,
};

export function Workbench() {
  const initialGroupId: ComparisonGroupId = "refund_triad";
  const initialScenario = getScenariosByGroup(initialGroupId)[0];

  const [advancedMode, setAdvancedMode] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<ComparisonGroupId | null>(
    initialGroupId
  );
  const [activeScenario, setActiveScenario] =
    useState<ScenarioDefinition | null>(initialScenario);
  const [activeRequest, setActiveRequest] = useState<EvaluateRequest | null>(
    () => toEvaluateRequest(initialScenario)
  );
  const [uploadedProofs, setUploadedProofs] = useState<UploadedProofItem[]>([]);
  const [rawJsonText, setRawJsonText] = useState<string>(() =>
    JSON.stringify(toEvaluateRequest(initialScenario), null, 2)
  );
  const [rawJsonError, setRawJsonError] = useState<string | null>(null);

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [stages, setStages] = useState<ProcessingStageStates>(IDLE_STAGES);
  const [error, setError] = useState<EvaluationErrorState | null>(null);
  const [decision, setDecision] = useState<EvaluateOutput | null>(null);
  const [proofAnalyses, setProofAnalyses] = useState<ProofAnalysisResult[]>([]);
  const [decisionTrace, setDecisionTrace] =
    useState<DecisionTracePayload | null>(null);
  const [evaluatedRawMessage, setEvaluatedRawMessage] = useState<string | null>(
    null
  );
  const [scrubbedMessage, setScrubbedMessage] = useState<string | null>(null);

  const [highlightedEvidenceIds, setHighlightedEvidenceIds] = useState<
    string[]
  >([]);
  const [lastHighlightedId, setLastHighlightedId] = useState<string | null>(
    null
  );
  const [highlightPulseKey, setHighlightPulseKey] = useState(0);
  const [missingEvidenceNotice, setMissingEvidenceNotice] = useState<
    string | null
  >(null);

  const [sessionMetrics, setSessionMetrics] =
    useState<SessionMetrics>(INITIAL_METRICS);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const resetDecisionAndHighlights = () => {
    setError(null);
    setDecision(null);
    setProofAnalyses([]);
    setDecisionTrace(null);
    setScrubbedMessage(null);
    setEvaluatedRawMessage(null);
    setStages(IDLE_STAGES);
    setHighlightedEvidenceIds([]);
    setLastHighlightedId(null);
    setMissingEvidenceNotice(null);
  };

  const syncRequest = (nextRequest: EvaluateRequest | null) => {
    setActiveRequest(nextRequest);
    if (!nextRequest) {
      setRawJsonText("");
      return;
    }
    // Keep Raw JSON editor lightweight by redacting huge base64 strings only visually? No, keep exact valid JSON!
    setRawJsonText(JSON.stringify(nextRequest, null, 2));
  };

  const handleSelectGroup = (groupId: ComparisonGroupId | null) => {
    abortRef.current?.abort();
    setIsEvaluating(false);
    resetDecisionAndHighlights();
    setRawJsonError(null);
    setUploadedProofs([]);
    setActiveGroupId(groupId);

    if (groupId === null) {
      setActiveScenario(null);
      syncRequest(null);
      return;
    }

    const firstVariant = getScenariosByGroup(groupId)[0];
    if (firstVariant) {
      setActiveScenario(firstVariant);
      syncRequest(toEvaluateRequest(firstVariant));
    }
  };

  const handleSelectVariant = (variant: ScenarioDefinition) => {
    abortRef.current?.abort();
    setIsEvaluating(false);
    resetDecisionAndHighlights();
    setRawJsonError(null);

    const existingProofs = activeRequest?.proof_attachments;
    const nextRequest: EvaluateRequest = {
      ...toEvaluateRequest(variant),
      ...(existingProofs && existingProofs.length > 0
        ? { proof_attachments: existingProofs }
        : {}),
    };
    setActiveGroupId(variant.comparison_group);
    setActiveScenario(variant);
    syncRequest(nextRequest);
  };

  const handleCustomerMessageChange = (nextMessage: string) => {
    if (!activeRequest) return;
    syncRequest({
      ...activeRequest,
      customer_message: nextMessage,
    });
    setRawJsonError(null);
  };

  const handleAddProofs = (items: UploadedProofItem[]) => {
    if (!activeRequest) return;
    const combined = [...uploadedProofs, ...items].slice(0, 3);
    setUploadedProofs(combined);
    const updatedRequest: EvaluateRequest = {
      ...activeRequest,
      proof_attachments: combined.map((c) => c.attachment),
    };
    syncRequest(updatedRequest);
    setRawJsonError(null);

    if (
      !advancedMode &&
      (activeGroupId === "refund_triad" ||
        activeGroupId === "damaged_warranty" ||
        activeGroupId === "duplicate_charge")
    ) {
      void runEvaluation(updatedRequest);
    }
  };

  const handleRemoveProof = (proofId: string) => {
    const remaining = uploadedProofs.filter(
      (item) => item.attachment.id !== proofId
    );
    setUploadedProofs(remaining);
    if (!activeRequest) return;
    const rest = { ...activeRequest };
    delete rest.proof_attachment;
    if (remaining.length > 0) {
      rest.proof_attachments = remaining.map((r) => r.attachment);
    } else {
      delete rest.proof_attachments;
    }
    syncRequest(rest);
  };

  const handleRawJsonChange = (nextRawJson: string) => {
    setRawJsonText(nextRawJson);
    setError(null);

    if (nextRawJson.trim().length === 0) {
      setActiveRequest(null);
      setRawJsonError(null);
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(nextRawJson);
    } catch (err) {
      setRawJsonError(
        err instanceof Error ? err.message : "Malformed JSON syntax."
      );
      return;
    }

    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      setRawJsonError("Payload must be a JSON object.");
      return;
    }

    setRawJsonError(null);
    setActiveRequest(parsed as EvaluateRequest);
  };

  const handleRestoreFixture = () => {
    if (!activeScenario) return;
    setUploadedProofs([]);
    syncRequest(toEvaluateRequest(activeScenario));
    setRawJsonError(null);
    setError(null);
  };

  const handleEvidenceChipClick = (evidenceId: string) => {
    if (!activeRequest) {
      setMissingEvidenceNotice(
        `Evidence ID "${evidenceId}" could not be located because no case is active.`
      );
      return;
    }

    const availableIds = new Set([
      activeRequest.policy_packet.id,
      ...activeRequest.transaction_records.map((r) => r.id),
      ...(activeRequest.proof_attachment
        ? [activeRequest.proof_attachment.id]
        : []),
      ...(activeRequest.proof_attachments
        ? activeRequest.proof_attachments.map((p) => p.id)
        : []),
    ]);

    if (!availableIds.has(evidenceId)) {
      setMissingEvidenceNotice(
        `Evidence ID "${evidenceId}" could not be located in the current input panel.`
      );
      return;
    }

    setMissingEvidenceNotice(null);
    setHighlightedEvidenceIds((prev) =>
      prev.includes(evidenceId) ? prev : [...prev, evidenceId]
    );
    setLastHighlightedId(evidenceId);
    setHighlightPulseKey((prev) => prev + 1);
  };

  const runEvaluation = async (requestToRun: EvaluateRequest) => {
    const precheck = EvaluateRequestSchema.safeParse(requestToRun);
    if (!precheck.success) {
      setStages({
        inputValidation: "failed",
        extraction: "pending",
        policyEvaluation: "pending",
        schemaVerification: "pending",
      });
      setError({
        title: "Input Validation Failed",
        message:
          "The case payload failed strict EvaluateRequestSchema validation.",
        details: precheck.error.issues.map((issue) => ({
          path: issue.path.join(".") || "(root)",
          message: issue.message,
        })),
      });
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsEvaluating(true);
    setError(null);
    setDecision(null);
    setProofAnalyses([]);
    setDecisionTrace(null);
    setScrubbedMessage(null);
    setHighlightedEvidenceIds([]);
    setLastHighlightedId(null);
    setMissingEvidenceNotice(null);
    setEvaluatedRawMessage(precheck.data.customer_message);

    setStages({
      inputValidation: "completed",
      extraction: "active",
      policyEvaluation: "pending",
      schemaVerification: "pending",
    });

    const result = await evaluateCaseApi(precheck.data, {
      signal: controller.signal,
    });

    if (controller.signal.aborted) {
      return;
    }

    setIsEvaluating(false);

    if (!result.ok) {
      if (result.error.kind === "validation_error") {
        setStages({
          inputValidation: "failed",
          extraction: "pending",
          policyEvaluation: "pending",
          schemaVerification: "pending",
        });
      } else if (result.error.kind === "malformed_response") {
        setStages({
          inputValidation: "completed",
          extraction: "completed",
          policyEvaluation: "completed",
          schemaVerification: "failed",
        });
      } else {
        setStages({
          inputValidation: "completed",
          extraction: "failed",
          policyEvaluation: "pending",
          schemaVerification: "pending",
        });
      }

      setError({
        title: result.error.title,
        message: result.error.message,
        details: result.error.details,
      });
      if (result.error.kind === "timeout") {
        setSessionMetrics((prev) => ({
          ...prev,
          timeouts: prev.timeouts + 1,
        }));
      }
      return;
    }

    setStages({
      inputValidation: "completed",
      extraction: "completed",
      policyEvaluation: "completed",
      schemaVerification: "completed",
    });
    setScrubbedMessage(result.scrubbedMessage);
    setProofAnalyses(result.proofAnalyses);
    setDecisionTrace(result.decisionTrace);
    setDecision(result.data);

    setSessionMetrics((prev) => ({
      ...prev,
      total: prev.total + 1,
      [result.data.decision]: prev[result.data.decision] + 1,
    }));
  };

  const handleQuickEvaluate = (variant: ScenarioDefinition) => {
    abortRef.current?.abort();
    resetDecisionAndHighlights();
    setRawJsonError(null);
    setUploadedProofs([]);

    const nextRequest = toEvaluateRequest(variant);
    setActiveGroupId(variant.comparison_group);
    setActiveScenario(variant);
    syncRequest(nextRequest);

    const requiresProofInSimpleMode =
      variant.comparison_group === "refund_triad" ||
      variant.comparison_group === "damaged_warranty" ||
      variant.comparison_group === "duplicate_charge";

    if (!requiresProofInSimpleMode) {
      void runEvaluation(nextRequest);
    }
  };

  const handleEvaluate = async () => {
    if (!activeRequest || rawJsonError) {
      setStages({
        inputValidation: "failed",
        extraction: "pending",
        policyEvaluation: "pending",
        schemaVerification: "pending",
      });
      setError({
        title: "Invalid Input Payload",
        message:
          rawJsonError ?? "Select a scenario or provide a valid JSON payload.",
      });
      return;
    }

    await runEvaluation(activeRequest);
  };

  const activeGroupMeta = COMPARISON_GROUPS.find((g) => g.id === activeGroupId);
  const groupVariants = activeGroupId ? getScenariosByGroup(activeGroupId) : [];

  return (
    <div
      id="top"
      className="flex min-h-screen flex-col overflow-x-hidden bg-[#f1f1f5] text-zinc-950"
    >
      <Header
        benchmarkCount={SCENARIO_REGISTRY.length}
        advancedMode={advancedMode}
        onToggleAdvancedMode={setAdvancedMode}
      />

      {/* Luminous Neon Magenta / Violet Aura Banner floating on Light Grey Canvas */}
      <div className="mx-auto w-full max-w-[1360px] px-4 pt-5 sm:px-6">
        <section className="aura-banner relative overflow-hidden rounded-3xl border border-purple-400/30 px-6 py-6 text-white shadow-[0_14px_38px_rgba(109,40,217,0.18)] sm:px-8 sm:py-7">
          {/* Glowing Neon Halo Ring Accent */}
          <div
            aria-hidden="true"
            className="aura-ring pointer-events-none absolute -top-12 right-8 h-48 w-48 rounded-full opacity-60"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-6 right-14 h-36 w-36 rounded-full bg-[#160928]/80 blur-md"
          />

          <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-fuchsia-300">
                ✦ Deterministic Policy Intelligence
              </p>
              <h1 className="mt-1.5 text-2xl font-light tracking-[0.04em] uppercase text-white sm:text-3xl">
                Verify Claims &amp; Receipts{" "}
                <span className="font-semibold text-fuchsia-200">
                  Without Guesswork
                </span>
              </h1>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-purple-100/85">
              Upload a receipt or photo proof—CalibraShield reads its details,
              checks for AI-generation or patched edits, and lets deterministic
              TypeScript rules decide.
            </p>
          </div>
        </section>
      </div>

      {/* Main Reviewer Workbench */}
      <main
        id="workbench"
        className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6"
      >
        {advancedMode && (
          <>
            <SessionMetricsBar metrics={sessionMetrics} />

            {activeGroupMeta && groupVariants.length >= 2 && (
              <PairedComparisonStrip
                groupLabel={activeGroupMeta.label}
                customerMessage={groupVariants[0].customer_message}
                variants={groupVariants}
                activeScenarioId={activeScenario?.id ?? null}
                disabled={isEvaluating}
                onSelectVariant={handleSelectVariant}
              />
            )}
          </>
        )}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Input Panel (~40% on desktop: 5 of 12 columns) */}
          <div className="min-w-0 lg:col-span-5">
            <InputPanel
              advancedMode={advancedMode}
              activeGroupId={activeGroupId}
              activeGroupLabel={activeGroupMeta?.label ?? ""}
              groupVariants={groupVariants}
              activeScenario={activeScenario}
              activeRequest={activeRequest}
              rawJsonText={rawJsonText}
              rawJsonError={rawJsonError}
              uploadedProofs={uploadedProofs}
              isEvaluating={isEvaluating}
              highlightedEvidenceIds={highlightedEvidenceIds}
              lastHighlightedId={lastHighlightedId}
              highlightPulseKey={highlightPulseKey}
              onSelectGroup={handleSelectGroup}
              onSelectVariant={handleSelectVariant}
              onQuickEvaluate={handleQuickEvaluate}
              onCustomerMessageChange={handleCustomerMessageChange}
              onAddProofs={handleAddProofs}
              onRemoveProof={handleRemoveProof}
              onRawJsonChange={handleRawJsonChange}
              onRestoreFixture={handleRestoreFixture}
              onEvaluate={handleEvaluate}
            />
          </div>

          {/* Right Decision Panel (~60% on desktop: 7 of 12 columns) */}
          <div className="min-w-0 lg:col-span-7">
            <DecisionPanel
              advancedMode={advancedMode}
              hasSelectedCase={activeRequest !== null}
              isEvaluating={isEvaluating}
              stages={stages}
              error={error}
              decision={decision}
              proofAnalyses={proofAnalyses}
              decisionTrace={decisionTrace}
              rawCustomerMessage={
                evaluatedRawMessage ?? activeRequest?.customer_message ?? null
              }
              scrubbedMessage={scrubbedMessage}
              highlightedEvidenceIds={highlightedEvidenceIds}
              missingEvidenceNotice={missingEvidenceNotice}
              onEvidenceChipClick={handleEvidenceChipClick}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

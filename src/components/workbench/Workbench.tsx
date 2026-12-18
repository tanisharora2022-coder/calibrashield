"use client";

import { useEffect, useRef, useState } from "react";
import {
  DecisionPanel,
  type EvaluationErrorState,
} from "@/components/workbench/DecisionPanel";
import { Header } from "@/components/workbench/Header";
import { InputPanel } from "@/components/workbench/InputPanel";
import type { ProcessingStageStates } from "@/components/workbench/ProcessingSteps";
import {
  SessionMetricsBar,
  type SessionMetrics,
} from "@/components/workbench/SessionMetricsBar";
import { evaluateCaseApi } from "@/lib/api/evaluate";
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
};

export function Workbench() {
  const initialGroupId: ComparisonGroupId = "refund_triad";
  const initialScenario = getScenariosByGroup(initialGroupId)[0];

  const [activeGroupId, setActiveGroupId] = useState<ComparisonGroupId | null>(
    initialGroupId
  );
  const [activeScenario, setActiveScenario] =
    useState<ScenarioDefinition | null>(initialScenario);
  const [activeRequest, setActiveRequest] = useState<EvaluateRequest | null>(
    () => toEvaluateRequest(initialScenario)
  );
  const [rawJsonText, setRawJsonText] = useState<string>(() =>
    JSON.stringify(toEvaluateRequest(initialScenario), null, 2)
  );
  const [rawJsonError, setRawJsonError] = useState<string | null>(null);

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [stages, setStages] = useState<ProcessingStageStates>(IDLE_STAGES);
  const [error, setError] = useState<EvaluationErrorState | null>(null);
  const [decision, setDecision] = useState<EvaluateOutput | null>(null);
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
    setScrubbedMessage(null);
    setEvaluatedRawMessage(null);
    setStages(IDLE_STAGES);
    setHighlightedEvidenceIds([]);
    setLastHighlightedId(null);
    setMissingEvidenceNotice(null);
  };

  const handleSelectGroup = (groupId: ComparisonGroupId | null) => {
    abortRef.current?.abort();
    setIsEvaluating(false);
    resetDecisionAndHighlights();
    setRawJsonError(null);
    setActiveGroupId(groupId);

    if (groupId === null) {
      setActiveScenario(null);
      setActiveRequest(null);
      setRawJsonText("");
      return;
    }

    const firstVariant = getScenariosByGroup(groupId)[0];
    if (firstVariant) {
      const nextRequest = toEvaluateRequest(firstVariant);
      setActiveScenario(firstVariant);
      setActiveRequest(nextRequest);
      setRawJsonText(JSON.stringify(nextRequest, null, 2));
    }
  };

  const handleSelectVariant = (variant: ScenarioDefinition) => {
    abortRef.current?.abort();
    setIsEvaluating(false);
    resetDecisionAndHighlights();
    setRawJsonError(null);

    const nextRequest = toEvaluateRequest(variant);
    setActiveGroupId(variant.comparison_group);
    setActiveScenario(variant);
    setActiveRequest(nextRequest);
    setRawJsonText(JSON.stringify(nextRequest, null, 2));
  };

  const handleCustomerMessageChange = (nextMessage: string) => {
    if (!activeRequest) return;
    const updated: EvaluateRequest = {
      ...activeRequest,
      customer_message: nextMessage,
    };
    setActiveRequest(updated);
    setRawJsonText(JSON.stringify(updated, null, 2));
    setRawJsonError(null);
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
    const restored = toEvaluateRequest(activeScenario);
    setActiveRequest(restored);
    setRawJsonText(JSON.stringify(restored, null, 2));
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

    // Stage 1: Honest client-side schema check before dispatching to server
    const precheck = EvaluateRequestSchema.safeParse(activeRequest);
    if (!precheck.success) {
      setStages({
        inputValidation: "failed",
        extraction: "pending",
        policyEvaluation: "pending",
        schemaVerification: "pending",
      });
      setError({
        title: "Input Validation Failed",
        message: "The case payload failed strict EvaluateRequestSchema validation.",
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
    setScrubbedMessage(null);
    setHighlightedEvidenceIds([]);
    setLastHighlightedId(null);
    setMissingEvidenceNotice(null);
    setEvaluatedRawMessage(precheck.data.customer_message);

    // Only mark stage 1 completed (actually verified locally); stages 2-4 remain honest until API returns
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
      return;
    }

    setStages({
      inputValidation: "completed",
      extraction: "completed",
      policyEvaluation: "completed",
      schemaVerification: "completed",
    });
    setScrubbedMessage(result.scrubbedMessage);
    setDecision(result.data);

    // Update session demonstration metrics strictly from actual returned API decisions
    setSessionMetrics((prev) => ({
      ...prev,
      total: prev.total + 1,
      [result.data.decision]: prev[result.data.decision] + 1,
    }));
  };

  const activeGroupMeta = COMPARISON_GROUPS.find((g) => g.id === activeGroupId);
  const groupVariants = activeGroupId ? getScenariosByGroup(activeGroupId) : [];

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-950 text-slate-100">
      <Header benchmarkCount={SCENARIO_REGISTRY.length} />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6">
        <SessionMetricsBar metrics={sessionMetrics} />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Input Panel (~40% on desktop: 5 of 12 columns) */}
          <div className="min-w-0 lg:col-span-5">
            <InputPanel
              activeGroupId={activeGroupId}
              activeGroupLabel={activeGroupMeta?.label ?? ""}
              groupVariants={groupVariants}
              activeScenario={activeScenario}
              activeRequest={activeRequest}
              rawJsonText={rawJsonText}
              rawJsonError={rawJsonError}
              isEvaluating={isEvaluating}
              highlightedEvidenceIds={highlightedEvidenceIds}
              lastHighlightedId={lastHighlightedId}
              highlightPulseKey={highlightPulseKey}
              onSelectGroup={handleSelectGroup}
              onSelectVariant={handleSelectVariant}
              onCustomerMessageChange={handleCustomerMessageChange}
              onRawJsonChange={handleRawJsonChange}
              onRestoreFixture={handleRestoreFixture}
              onEvaluate={handleEvaluate}
            />
          </div>

          {/* Right Decision Panel (~60% on desktop: 7 of 12 columns) */}
          <div className="min-w-0 lg:col-span-7">
            <DecisionPanel
              hasSelectedCase={activeRequest !== null}
              isEvaluating={isEvaluating}
              stages={stages}
              error={error}
              decision={decision}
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

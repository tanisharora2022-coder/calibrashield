"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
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

    setSessionMetrics((prev) => ({
      ...prev,
      total: prev.total + 1,
      [result.data.decision]: prev[result.data.decision] + 1,
    }));
  };

  const activeGroupMeta = COMPARISON_GROUPS.find((g) => g.id === activeGroupId);
  const groupVariants = activeGroupId ? getScenariosByGroup(activeGroupId) : [];

  return (
    <div
      id="top"
      className="flex min-h-screen flex-col overflow-x-hidden bg-white text-zinc-950"
    >
      <Header benchmarkCount={SCENARIO_REGISTRY.length} />

      {/* Editorial Hero + Soft Luminous Ambient Ribbon */}
      <section className="relative overflow-hidden border-b border-zinc-100">
        <div className="mx-auto max-w-4xl px-4 pt-12 pb-8 text-center sm:px-8 sm:pt-16 sm:pb-10">
          <p className="font-editorial text-xl italic text-zinc-700 sm:text-2xl">
            Every Decision, In Perfect Calibration.
          </p>
          <h1 className="mt-2 text-4xl font-bold tracking-[-0.04em] text-zinc-950 sm:text-6xl">
            Decide Smarter,
            <br />
            Not Harder
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-600 sm:text-base">
            Evaluate customer requests against trusted policy packets and
            verified transaction records—neutralizing prompt injection and
            emotional pressure before deterministic rules decide.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#workbench"
              className="inline-flex items-center gap-2 rounded-full border border-zinc-900 bg-white px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-zinc-950 transition-colors hover:bg-zinc-950 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
            >
              <span>Launch Reviewer Workbench</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Soft Peach / Rose / Lavender Ambient Ribbon + Editorial 3-Pillar Strip */}
        <div className="editorial-glow-ribbon px-4 pt-6 pb-12 sm:px-8">
          <div className="mx-auto max-w-[1200px] rounded-3xl border border-white/80 bg-white/80 p-6 shadow-[0_12px_40px_rgba(9,9,11,0.06)] backdrop-blur-md sm:p-8">
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <h2 className="text-2xl font-bold leading-[1.08] tracking-[-0.03em] text-zinc-950 sm:text-3xl">
                  Designed to Verify More{" "}
                  <span className="font-editorial font-normal italic text-zinc-800">
                    With Zero Guesswork
                  </span>
                </h2>
              </div>
              <div className="md:col-span-7">
                <p className="text-sm leading-relaxed text-zinc-700">
                  CalibraShield separates LLM claim extraction from business
                  authority. Only verified records and explicit policy packets
                  can trigger approvals or rejections.
                </p>
                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-zinc-200/80 pt-5 sm:grid-cols-3">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-950">
                      Isolated Extraction
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                      XML-escaped boundaries keep untrusted messages from
                      overriding rules.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-950">
                      Deterministic Engine
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                      Pure TypeScript priority logic handles conflicts, offline
                      sources, and exceptions.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-950">
                      Provenance Audit
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                      Every verdict cites whitelisted evidence IDs with{" "}
                      <span className="font-mono">executed=false</span>.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Interactive Reviewer Workbench */}
      <main
        id="workbench"
        className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-8 sm:px-8"
      >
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

      <footer className="editorial-glow-footer mt-8 border-t border-zinc-100 py-8">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 text-xs text-zinc-600 sm:px-8">
          <span className="font-semibold text-zinc-900">CalibraShield</span>
          <span>
            Deterministic TypeScript Policy Engine · Non-executing audit
            workbench
          </span>
        </div>
      </footer>
    </div>
  );
}

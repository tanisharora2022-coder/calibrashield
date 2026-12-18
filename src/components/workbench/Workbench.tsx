"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DecisionPanel,
  type EvaluationErrorState,
} from "@/components/workbench/DecisionPanel";
import { Header } from "@/components/workbench/Header";
import { InputPanel } from "@/components/workbench/InputPanel";
import type { PipelineStepIndex } from "@/components/workbench/ProcessingSteps";
import { WORKBENCH_SCENARIOS } from "@/lib/fixtures/scenarios";
import {
  EvaluateOutputSchema,
  EvaluateRequestSchema,
  type EvaluateOutput,
  type EvaluateRequest,
} from "@/lib/schemas";

const CLIENT_REQUEST_TIMEOUT_MS = 25_000;

export function Workbench() {
  const initialScenario = WORKBENCH_SCENARIOS[0];

  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    initialScenario.id
  );
  const [activeRequest, setActiveRequest] = useState<EvaluateRequest | null>(
    initialScenario.request
  );
  const [rawJsonText, setRawJsonText] = useState<string>(() =>
    JSON.stringify(initialScenario.request, null, 2)
  );
  const [rawJsonError, setRawJsonError] = useState<string | null>(null);

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [currentStep, setCurrentStep] = useState<PipelineStepIndex>(0);
  const [error, setError] = useState<EvaluationErrorState | null>(null);
  const [decision, setDecision] = useState<EvaluateOutput | null>(null);
  const [evaluatedRawMessage, setEvaluatedRawMessage] = useState<string | null>(
    null
  );
  const [scrubbedMessage, setScrubbedMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const stepTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearStepTimers = useCallback(() => {
    for (const timer of stepTimersRef.current) {
      clearTimeout(timer);
    }
    stepTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearStepTimers();
      abortRef.current?.abort();
    };
  }, [clearStepTimers]);

  const handleSelectScenario = (scenarioId: string) => {
    setSelectedScenarioId(scenarioId);
    setError(null);
    setDecision(null);
    setScrubbedMessage(null);
    setEvaluatedRawMessage(null);
    setRawJsonError(null);

    if (!scenarioId) {
      setActiveRequest(null);
      setRawJsonText("");
      return;
    }

    const found = WORKBENCH_SCENARIOS.find((s) => s.id === scenarioId);
    if (found) {
      setActiveRequest(found.request);
      setRawJsonText(JSON.stringify(found.request, null, 2));
    }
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
      setSelectedScenarioId("");
      return;
    }

    try {
      const parsed: unknown = JSON.parse(nextRawJson);
      const validated = EvaluateRequestSchema.safeParse(parsed);
      if (!validated.success) {
        const firstIssue = validated.error.issues[0];
        setRawJsonError(
          `${firstIssue.path.join(".") || "payload"}: ${firstIssue.message}`
        );
        return;
      }
      setRawJsonError(null);
      setActiveRequest(validated.data);
    } catch (err) {
      setRawJsonError(
        err instanceof Error ? err.message : "Malformed JSON syntax."
      );
    }
  };

  const handleEvaluate = async () => {
    if (!activeRequest || rawJsonError) {
      setError({
        title: "Invalid Input Payload",
        message:
          rawJsonError ?? "Select a scenario or provide a valid JSON payload.",
        failedStep: 0,
      });
      return;
    }

    // Step 0: Client-side schema check before dispatch
    const precheck = EvaluateRequestSchema.safeParse(activeRequest);
    if (!precheck.success) {
      setError({
        title: "Input Validation Failed",
        message: "The case payload failed strict request schema validation.",
        details: precheck.error.issues.map((issue) => ({
          path: issue.path.join(".") || "(root)",
          message: issue.message,
        })),
        failedStep: 0,
      });
      return;
    }

    clearStepTimers();
    abortRef.current?.abort();

    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(
      () => controller.abort(),
      CLIENT_REQUEST_TIMEOUT_MS
    );

    setIsEvaluating(true);
    setError(null);
    setDecision(null);
    setScrubbedMessage(null);
    setEvaluatedRawMessage(precheck.data.customer_message);
    setCurrentStep(0);

    // Advance UI indicator honestly through in-flight phases without ever marking complete early
    stepTimersRef.current.push(setTimeout(() => setCurrentStep(1), 220));
    stepTimersRef.current.push(setTimeout(() => setCurrentStep(2), 1_400));

    try {
      const response = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(precheck.data),
        signal: controller.signal,
      });

      clearStepTimers();
      setCurrentStep(3);

      let jsonBody: unknown;
      try {
        jsonBody = await response.json();
      } catch {
        setError({
          title: "Invalid Server Response",
          message: `The server returned HTTP ${response.status} with non-JSON content.`,
          failedStep: 3,
        });
        return;
      }

      if (!response.ok) {
        const errPayload = jsonBody as {
          error?: string;
          details?: Array<{ path: string; message: string }>;
        };
        setError({
          title:
            response.status === 400
              ? "Request Validation Rejected (HTTP 400)"
              : `Evaluation API Error (HTTP ${response.status})`,
          message:
            errPayload.error ??
            "The evaluation endpoint could not process this request.",
          details: errPayload.details,
          failedStep: response.status === 400 ? 0 : 2,
        });
        return;
      }

      const validatedOutput = EvaluateOutputSchema.safeParse(jsonBody);
      if (!validatedOutput.success) {
        setError({
          title: "Output Contract Validation Failed",
          message:
            "The API response did not match the strict EvaluateOutputSchema contract.",
          details: validatedOutput.error.issues.map((issue) => ({
            path: issue.path.join(".") || "(root)",
            message: issue.message,
          })),
          failedStep: 3,
        });
        return;
      }

      const rawHeader = response.headers.get("X-CalibraShield-Scrubbed");
      let decodedScrubbed: string | null = null;
      if (rawHeader) {
        try {
          decodedScrubbed = decodeURIComponent(rawHeader);
        } catch {
          decodedScrubbed = null;
        }
      }

      setScrubbedMessage(decodedScrubbed);
      setDecision(validatedOutput.data);
    } catch (err) {
      clearStepTimers();
      const isTimeout =
        err instanceof Error &&
        (err.name === "AbortError" ||
          err.message.toLowerCase().includes("abort"));
      setError({
        title: isTimeout ? "Evaluation Request Timed Out" : "Network Failure",
        message: isTimeout
          ? `The request exceeded the ${CLIENT_REQUEST_TIMEOUT_MS / 1000}s timeout waiting for /api/evaluate.`
          : "Unable to reach /api/evaluate. Verify the server is running and try again.",
        failedStep: 1,
      });
    } finally {
      clearTimeout(timeoutId);
      setIsEvaluating(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-950 text-slate-100">
      <Header benchmarkCount={WORKBENCH_SCENARIOS.length} />

      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Input Panel (~40% on desktop: 5 of 12 columns) */}
          <div className="min-w-0 lg:col-span-5">
            <InputPanel
              scenarios={WORKBENCH_SCENARIOS}
              selectedScenarioId={selectedScenarioId}
              activeRequest={activeRequest}
              rawJsonText={rawJsonText}
              rawJsonError={rawJsonError}
              isEvaluating={isEvaluating}
              onSelectScenario={handleSelectScenario}
              onCustomerMessageChange={handleCustomerMessageChange}
              onRawJsonChange={handleRawJsonChange}
              onEvaluate={handleEvaluate}
            />
          </div>

          {/* Right Decision Panel (~60% on desktop: 7 of 12 columns) */}
          <div className="min-w-0 lg:col-span-7">
            <DecisionPanel
              hasSelectedCase={activeRequest !== null}
              isEvaluating={isEvaluating}
              currentStep={currentStep}
              error={error}
              decision={decision}
              rawCustomerMessage={
                evaluatedRawMessage ?? activeRequest?.customer_message ?? null
              }
              scrubbedMessage={scrubbedMessage}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

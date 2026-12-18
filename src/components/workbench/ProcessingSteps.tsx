"use client";

import { CheckCircle2, Circle, Loader2, XCircle } from "lucide-react";

export type StageState = "pending" | "active" | "completed" | "failed";

export interface ProcessingStageStates {
  inputValidation: StageState;
  extraction: StageState;
  policyEvaluation: StageState;
  schemaVerification: StageState;
}

export interface ProcessingStepsProps {
  stages: ProcessingStageStates;
  errorMessage?: string;
}

const STAGE_META: ReadonlyArray<{
  key: keyof ProcessingStageStates;
  title: string;
  detail: string;
}> = [
  {
    key: "inputValidation",
    title: "Input validation",
    detail: "Validating JSON syntax, availability rules, and unique evidence IDs",
  },
  {
    key: "extraction",
    title: "Claim and evidence extraction",
    detail: "Server-side isolated claim extractor and non-overriding deception radar",
  },
  {
    key: "policyEvaluation",
    title: "Policy evaluation",
    detail: "Deterministic TypeScript policy rules and priority ordering",
  },
  {
    key: "schemaVerification",
    title: "Evidence and schema verification",
    detail: "Whitelisting evidence IDs and validating strict EvaluateOutputSchema",
  },
];

export function ProcessingSteps({
  stages,
  errorMessage,
}: ProcessingStepsProps) {
  const hasFailure = STAGE_META.some((s) => stages[s.key] === "failed");
  const isRunning = STAGE_META.some((s) => stages[s.key] === "active");

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(9,9,11,0.04)]"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-900">
          {hasFailure ? "Evaluation Halted" : "Evaluation Pipeline"}
        </h3>
        <span className="font-mono text-[11px] text-zinc-500">
          {hasFailure
            ? "Failed"
            : isRunning
              ? "Awaiting /api/evaluate"
              : "Idle"}
        </span>
      </div>

      <ol className="space-y-2.5">
        {STAGE_META.map((stage, index) => {
          const state = stages[stage.key];

          return (
            <li
              key={stage.key}
              className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                state === "failed"
                  ? "border-rose-200 bg-rose-50"
                  : state === "active"
                    ? "border-fuchsia-200 bg-fuchsia-50/70"
                    : state === "completed"
                      ? "border-emerald-200 bg-emerald-50/60"
                      : "border-zinc-200/80 bg-zinc-50/60"
              }`}
            >
              <div className="mt-0.5 shrink-0" aria-hidden="true">
                {state === "failed" ? (
                  <XCircle className="h-4 w-4 text-rose-600" />
                ) : state === "completed" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : state === "active" ? (
                  <Loader2 className="h-4 w-4 text-fuchsia-600 motion-safe:animate-spin" />
                ) : (
                  <Circle className="h-4 w-4 text-zinc-300" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-semibold ${
                    state === "failed"
                      ? "text-rose-900"
                      : state === "active"
                        ? "text-zinc-950"
                        : state === "completed"
                          ? "text-emerald-900"
                          : "text-zinc-500"
                  }`}
                >
                  {index + 1}. {stage.title}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">{stage.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {isRunning && !hasFailure && (
        <div
          aria-hidden="true"
          className="mt-4 space-y-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50 p-3.5"
        >
          <div className="h-3 w-1/3 rounded bg-zinc-200 motion-safe:animate-pulse" />
          <div className="h-2.5 w-full rounded bg-zinc-200/80 motion-safe:animate-pulse" />
          <div className="h-2.5 w-5/6 rounded bg-zinc-200/70 motion-safe:animate-pulse" />
        </div>
      )}

      {hasFailure && errorMessage && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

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
      className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
          {hasFailure ? "Evaluation Halted" : "Evaluation Pipeline"}
        </h3>
        <span className="font-mono text-[11px] text-slate-400">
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
              className={`flex items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                state === "failed"
                  ? "border-rose-500/35 bg-rose-500/10"
                  : state === "active"
                    ? "border-sky-500/35 bg-sky-500/10"
                    : state === "completed"
                      ? "border-emerald-500/20 bg-emerald-500/5"
                      : "border-slate-800/80 bg-slate-950/40"
              }`}
            >
              <div className="mt-0.5 shrink-0" aria-hidden="true">
                {state === "failed" ? (
                  <XCircle className="h-4 w-4 text-rose-400" />
                ) : state === "completed" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : state === "active" ? (
                  <Loader2 className="h-4 w-4 text-sky-400 motion-safe:animate-spin" />
                ) : (
                  <Circle className="h-4 w-4 text-slate-600" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-semibold ${
                    state === "failed"
                      ? "text-rose-200"
                      : state === "active"
                        ? "text-sky-200"
                        : state === "completed"
                          ? "text-emerald-200"
                          : "text-slate-400"
                  }`}
                >
                  {index + 1}. {stage.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">{stage.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {isRunning && !hasFailure && (
        <div
          aria-hidden="true"
          className="mt-4 space-y-2.5 rounded-lg border border-slate-800/70 bg-slate-950/50 p-3.5"
        >
          <div className="h-3 w-1/3 rounded bg-slate-800/90 motion-safe:animate-pulse" />
          <div className="h-2.5 w-full rounded bg-slate-800/70 motion-safe:animate-pulse" />
          <div className="h-2.5 w-5/6 rounded bg-slate-800/70 motion-safe:animate-pulse" />
        </div>
      )}

      {hasFailure && errorMessage && (
        <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

"use client";

import { CheckCircle2, Circle, Loader2, XCircle } from "lucide-react";

export type PipelineStepIndex = 0 | 1 | 2 | 3;

export interface ProcessingStepsProps {
  currentStep: PipelineStepIndex;
  status: "running" | "error";
  errorMessage?: string;
}

const STEPS = [
  {
    title: "Validating input",
    detail: "Checking Zod schema, availability rules, and unique evidence IDs",
  },
  {
    title: "Extracting evidence",
    detail: "Running isolated claim extractor and non-overriding deception radar",
  },
  {
    title: "Evaluating policy",
    detail: "Executing deterministic TypeScript decision rules and priority order",
  },
  {
    title: "Validating decision",
    detail: "Whitelisting evidence IDs and enforcing strict output contract",
  },
] as const;

export function ProcessingSteps({
  currentStep,
  status,
  errorMessage,
}: ProcessingStepsProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
          {status === "error" ? "Evaluation Halted" : "Evaluation Pipeline"}
        </h3>
        <span className="font-mono text-[11px] text-slate-400">
          Step {currentStep + 1} of {STEPS.length}
        </span>
      </div>

      <ol className="space-y-3">
        {STEPS.map((step, index) => {
          const isCompleted = index < currentStep;
          const isCurrent = index === currentStep;
          const isFailed = isCurrent && status === "error";

          return (
            <li
              key={step.title}
              className={`flex items-start gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                isFailed
                  ? "border-rose-500/35 bg-rose-500/10"
                  : isCurrent
                    ? "border-sky-500/35 bg-sky-500/10"
                    : isCompleted
                      ? "border-emerald-500/20 bg-emerald-500/5"
                      : "border-slate-800/80 bg-slate-950/40"
              }`}
            >
              <div className="mt-0.5 shrink-0" aria-hidden="true">
                {isFailed ? (
                  <XCircle className="h-4 w-4 text-rose-400" />
                ) : isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : isCurrent ? (
                  <Loader2 className="h-4 w-4 text-sky-400 motion-safe:animate-spin" />
                ) : (
                  <Circle className="h-4 w-4 text-slate-600" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-semibold ${
                    isFailed
                      ? "text-rose-200"
                      : isCurrent
                        ? "text-sky-200"
                        : isCompleted
                          ? "text-emerald-200"
                          : "text-slate-400"
                  }`}
                >
                  {index + 1}. {step.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">{step.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>

      {status === "error" && errorMessage && (
        <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

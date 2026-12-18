"use client";

import { FileJson2 } from "lucide-react";
import { JsonViewer as BaseJsonViewer } from "@/components/ui/JsonViewer";
import type { EvaluateOutput } from "@/lib/schemas";

export interface OutputJsonViewerProps {
  decision: EvaluateOutput | null;
  hasError?: boolean;
  className?: string;
}

/**
 * Displays the actual API EvaluateOutput response with syntax highlighting and
 * copy-to-clipboard feedback. Never displays fake sample output after a failed
 * or unexecuted request.
 */
export function WorkbenchJsonViewer({
  decision,
  hasError = false,
  className = "",
}: OutputJsonViewerProps) {
  if (!decision) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/60 px-6 py-12 text-center ${className}`}
      >
        <FileJson2
          className="mb-3 h-7 w-7 text-slate-500"
          aria-hidden="true"
        />
        <p className="text-xs font-semibold text-slate-200">
          {hasError
            ? "No Valid API Response to Display"
            : "No Decision JSON Available"}
        </p>
        <p className="mt-1 max-w-sm text-xs text-slate-400">
          {hasError
            ? "The last evaluation request failed. CalibraShield never substitutes sample output on error."
            : "Run Evaluate Case to inspect the validated EvaluateOutput JSON returned by /api/evaluate."}
        </p>
      </div>
    );
  }

  return (
    <BaseJsonViewer
      data={decision}
      title="Decision Output JSON"
      maxHeightClass="max-h-[460px]"
      className={className}
    />
  );
}

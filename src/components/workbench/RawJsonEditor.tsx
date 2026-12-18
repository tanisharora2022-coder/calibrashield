"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { JsonViewer } from "@/components/ui/JsonViewer";
import { SectionCard } from "@/components/ui/SectionCard";
import type { EvaluateRequest } from "@/lib/schemas";

export interface RawJsonEditorProps {
  rawJsonText: string;
  rawJsonError: string | null;
  parsedRequest: EvaluateRequest | null;
  canRestoreFixture: boolean;
  disabled?: boolean;
  onChange: (nextRawJson: string) => void;
  onRestoreFixture: () => void;
}

export function RawJsonEditor({
  rawJsonText,
  rawJsonError,
  parsedRequest,
  canRestoreFixture,
  disabled = false,
  onChange,
  onRestoreFixture,
}: RawJsonEditorProps) {
  return (
    <SectionCard
      title="Raw Request JSON Editor"
      subtitle="Edit payload directly; syntax is validated before dispatch and schema-checked by the server"
      action={
        canRestoreFixture ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onRestoreFixture}
            aria-label="Restore active fixture JSON"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Restore Fixture</span>
          </button>
        ) : null
      }
    >
      <div className="space-y-3">
        <label htmlFor="raw-json-editor" className="sr-only">
          Raw request JSON payload
        </label>
        <textarea
          id="raw-json-editor"
          rows={14}
          value={rawJsonText}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          spellCheck={false}
          placeholder='{"case_id": "...", "policy_packet": {...}, "transaction_records": [...], "customer_message": "..."}'
          className="w-full resize-y rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-60"
        />

        {rawJsonError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Invalid JSON Payload</p>
              <p className="mt-0.5 text-rose-300/90">{rawJsonError}</p>
            </div>
          </div>
        ) : parsedRequest ? (
          <JsonViewer
            data={parsedRequest}
            title="Parsed Request Preview"
            maxHeightClass="max-h-60"
          />
        ) : (
          <p className="text-xs italic text-slate-400">
            Enter a valid JSON request payload or select a scenario fixture.
          </p>
        )}
      </div>
    </SectionCard>
  );
}

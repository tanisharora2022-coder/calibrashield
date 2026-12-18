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
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:border-zinc-900 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:opacity-50"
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
          className="w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 font-mono text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:border-zinc-900 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:opacity-60"
        />

        {rawJsonError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Invalid JSON Payload</p>
              <p className="mt-0.5 text-rose-700">{rawJsonError}</p>
            </div>
          </div>
        ) : parsedRequest ? (
          <JsonViewer
            data={parsedRequest}
            title="Parsed Request Preview"
            maxHeightClass="max-h-60"
          />
        ) : (
          <p className="text-xs italic text-zinc-500">
            Enter a valid JSON request payload or select a scenario fixture.
          </p>
        )}
      </div>
    </SectionCard>
  );
}

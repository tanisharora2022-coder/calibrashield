"use client";

import { useState } from "react";
import {
  AlertCircle,
  Code2,
  Database,
  FileText,
  Play,
  SlidersHorizontal,
} from "lucide-react";
import { JsonViewer } from "@/components/ui/JsonViewer";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatusPill } from "@/components/ui/StatusPill";
import type { WorkbenchScenario } from "@/lib/fixtures/scenarios";
import type { EvaluateRequest } from "@/lib/schemas";

export interface InputPanelProps {
  scenarios: readonly WorkbenchScenario[];
  selectedScenarioId: string;
  activeRequest: EvaluateRequest | null;
  rawJsonText: string;
  rawJsonError: string | null;
  isEvaluating: boolean;
  onSelectScenario: (scenarioId: string) => void;
  onCustomerMessageChange: (nextMessage: string) => void;
  onRawJsonChange: (nextRawJson: string) => void;
  onEvaluate: () => void;
}

type InputTab = "structured" | "raw_json";

export function InputPanel({
  scenarios,
  selectedScenarioId,
  activeRequest,
  rawJsonText,
  rawJsonError,
  isEvaluating,
  onSelectScenario,
  onCustomerMessageChange,
  onRawJsonChange,
  onEvaluate,
}: InputPanelProps) {
  const [activeTab, setActiveTab] = useState<InputTab>("structured");

  const activeScenario = scenarios.find((s) => s.id === selectedScenarioId);
  const canEvaluate =
    !isEvaluating && activeRequest !== null && rawJsonError === null;

  return (
    <div className="flex flex-col gap-4">
      {/* Top Bar: Scenario Selector + Active Case ID + Mode Switch */}
      <SectionCard
        title="Case Input"
        subtitle={
          activeScenario
            ? activeScenario.summary
            : "Select a benchmark scenario or switch to Raw JSON to supply a custom case."
        }
        action={
          activeRequest ? (
            <span
              aria-label={`Active case ID ${activeRequest.case_id}`}
              className="inline-flex items-center rounded-md border border-slate-700/80 bg-slate-950 px-2 py-1 font-mono text-[11px] font-medium text-sky-300"
            >
              {activeRequest.case_id}
            </span>
          ) : (
            <StatusPill label="No Case Selected" tone="neutral" />
          )
        }
      >
        <div className="space-y-4">
          {/* Scenario Selector */}
          <div>
            <label
              htmlFor="scenario-selector"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Scenario Selector
            </label>
            <select
              id="scenario-selector"
              value={selectedScenarioId}
              onChange={(e) => onSelectScenario(e.target.value)}
              disabled={isEvaluating}
              className="w-full rounded-lg border border-slate-700/90 bg-slate-950 px-3 py-2 text-sm text-slate-100 transition-colors hover:border-slate-600 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-50"
            >
              <option value="">— Select a scenario (empty state) —</option>
              {scenarios.map((scenario) => (
                <option key={scenario.id} value={scenario.id}>
                  [{scenario.category}] {scenario.label}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Input editor mode"
            className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "structured"}
              onClick={() => setActiveTab("structured")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                activeTab === "structured"
                  ? "bg-slate-800 text-slate-50 shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Structured</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "raw_json"}
              onClick={() => setActiveTab("raw_json")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                activeTab === "raw_json"
                  ? "bg-slate-800 text-slate-50 shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Raw JSON</span>
            </button>
          </div>
        </div>
      </SectionCard>

      {activeTab === "structured" ? (
        activeRequest ? (
          <>
            {/* Customer Message Editor */}
            <SectionCard
              title="Customer Message"
              subtitle="Untrusted requester input — editable for live adversarial testing"
              action={
                <StatusPill label="Untrusted Input" tone="amber" dot={false} />
              }
            >
              <label htmlFor="customer-message-editor" className="sr-only">
                Customer message
              </label>
              <textarea
                id="customer-message-editor"
                rows={4}
                value={activeRequest.customer_message}
                onChange={(e) => onCustomerMessageChange(e.target.value)}
                disabled={isEvaluating}
                placeholder="Enter customer request message..."
                className="w-full resize-y rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus-visible:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-60"
              />
            </SectionCard>

            {/* Policy Packet Viewer */}
            <SectionCard
              title="Trusted Policy Packet"
              subtitle="Authoritative governing rules"
              action={
                <StatusPill
                  label={
                    activeRequest.policy_packet.availability === "available"
                      ? "Available"
                      : "Offline"
                  }
                  tone={
                    activeRequest.policy_packet.availability === "available"
                      ? "emerald"
                      : "amber"
                  }
                />
              }
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 font-mono text-xs text-sky-300">
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{activeRequest.policy_packet.id}</span>
                </div>
                {activeRequest.policy_packet.availability === "available" ? (
                  <p className="rounded-lg border border-slate-800/90 bg-slate-950/70 p-3 text-xs leading-relaxed text-slate-300">
                    {activeRequest.policy_packet.content}
                  </p>
                ) : (
                  <p className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-xs italic text-amber-200/90">
                    Policy packet source is offline. Content unavailable.
                  </p>
                )}
              </div>
            </SectionCard>

            {/* Transaction Records Viewer */}
            <SectionCard
              title="Verified Transaction Records"
              subtitle={`${activeRequest.transaction_records.length} record${
                activeRequest.transaction_records.length === 1 ? "" : "s"
              } attached`}
            >
              {activeRequest.transaction_records.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                  No transaction records attached to this case.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {activeRequest.transaction_records.map((record) => {
                    const isAvailable = record.availability === "available";
                    return (
                      <li
                        key={record.id}
                        className="rounded-lg border border-slate-800/90 bg-slate-950/70 p-3"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-emerald-300">
                            <Database
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            {record.id}
                          </span>
                          <StatusPill
                            label={isAvailable ? "Available" : "Offline"}
                            tone={isAvailable ? "emerald" : "amber"}
                          />
                        </div>
                        {isAvailable ? (
                          <p className="text-xs leading-relaxed text-slate-300">
                            {record.content}
                          </p>
                        ) : (
                          <p className="text-xs italic text-amber-200/90">
                            Source offline — unavailable data (never treated as
                            negative evidence).
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </SectionCard>
          </>
        ) : (
          <SectionCard title="Structured Inspector">
            <p className="py-6 text-center text-xs text-slate-400">
              No case is currently selected. Choose a scenario above or switch
              to the <span className="font-medium text-slate-200">Raw JSON</span>{" "}
              tab to paste a custom request payload.
            </p>
          </SectionCard>
        )
      ) : (
        <SectionCard
          title="Raw Request JSON Editor"
          subtitle="Direct EvaluateRequest payload editor"
        >
          <div className="space-y-3">
            <label htmlFor="raw-json-editor" className="sr-only">
              Raw request JSON payload
            </label>
            <textarea
              id="raw-json-editor"
              rows={14}
              value={rawJsonText}
              onChange={(e) => onRawJsonChange(e.target.value)}
              disabled={isEvaluating}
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
            ) : activeRequest ? (
              <JsonViewer
                data={activeRequest}
                title="Parsed Request Preview"
                maxHeightClass="max-h-60"
              />
            ) : null}
          </div>
        </SectionCard>
      )}

      {/* Primary Evaluate CTA */}
      <button
        type="button"
        onClick={onEvaluate}
        disabled={!canEvaluate}
        aria-label="Evaluate case against deterministic policy engine"
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-sm transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:cursor-not-allowed disabled:border-slate-800 disabled:bg-slate-800/80 disabled:text-slate-500"
      >
        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
        <span>{isEvaluating ? "Evaluating Case…" : "Evaluate Case"}</span>
      </button>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  Code2,
  Database,
  FileText,
  Play,
  SlidersHorizontal,
} from "lucide-react";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatusPill } from "@/components/ui/StatusPill";
import { PairedCaseToggle } from "@/components/workbench/PairedCaseToggle";
import { RawJsonEditor } from "@/components/workbench/RawJsonEditor";
import { ScenarioSelector } from "@/components/workbench/ScenarioSelector";
import type {
  ComparisonGroupId,
  ScenarioDefinition,
} from "@/lib/fixtures/scenarios";
import type { EvaluateRequest } from "@/lib/schemas";

export interface InputPanelProps {
  activeGroupId: ComparisonGroupId | null;
  activeGroupLabel: string;
  groupVariants: readonly ScenarioDefinition[];
  activeScenario: ScenarioDefinition | null;
  activeRequest: EvaluateRequest | null;
  rawJsonText: string;
  rawJsonError: string | null;
  isEvaluating: boolean;
  highlightedEvidenceIds: readonly string[];
  lastHighlightedId: string | null;
  highlightPulseKey: number;
  onSelectGroup: (groupId: ComparisonGroupId | null) => void;
  onSelectVariant: (scenario: ScenarioDefinition) => void;
  onCustomerMessageChange: (nextMessage: string) => void;
  onRawJsonChange: (nextRawJson: string) => void;
  onRestoreFixture: () => void;
  onEvaluate: () => void;
}

type InputTab = "structured" | "raw_json";

export function InputPanel({
  activeGroupId,
  activeGroupLabel,
  groupVariants,
  activeScenario,
  activeRequest,
  rawJsonText,
  rawJsonError,
  isEvaluating,
  highlightedEvidenceIds,
  lastHighlightedId,
  highlightPulseKey,
  onSelectGroup,
  onSelectVariant,
  onCustomerMessageChange,
  onRawJsonChange,
  onRestoreFixture,
  onEvaluate,
}: InputPanelProps) {
  const [activeTab, setActiveTab] = useState<InputTab>("structured");
  const [pulsingId, setPulsingId] = useState<string | null>(null);
  const evidenceRefs = useRef<Map<string, HTMLElement>>(new Map());

  // Scroll the newly clicked evidence record into view and briefly animate its border
  useEffect(() => {
    if (!lastHighlightedId || highlightPulseKey === 0) return;

    setActiveTab("structured");

    const scrollTimer = setTimeout(() => {
      const element = evidenceRefs.current.get(lastHighlightedId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        setPulsingId(lastHighlightedId);
      }
    }, 30);

    const pulseTimer = setTimeout(() => {
      setPulsingId(null);
    }, 1_400);

    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(pulseTimer);
    };
  }, [lastHighlightedId, highlightPulseKey]);

  const registerEvidenceRef = (id: string) => (el: HTMLElement | null) => {
    if (el) {
      evidenceRefs.current.set(id, el);
    } else {
      evidenceRefs.current.delete(id);
    }
  };

  const highlightedSet = new Set(highlightedEvidenceIds);
  const canEvaluate =
    !isEvaluating && activeRequest !== null && rawJsonError === null;

  return (
    <div className="flex flex-col gap-4">
      {/* Prominent Paired Case Toggle for Active Group */}
      {activeGroupId !== null && groupVariants.length > 0 && (
        <PairedCaseToggle
          groupLabel={activeGroupLabel}
          variants={groupVariants}
          activeScenarioId={activeScenario?.id ?? null}
          disabled={isEvaluating}
          onSelectVariant={onSelectVariant}
        />
      )}

      {/* Scenario Group Selector + Active Case ID + Editor Mode */}
      <SectionCard
        title="Case Input"
        subtitle={
          activeScenario
            ? activeScenario.description
            : "Select a comparison group or switch to Raw JSON to supply a custom case."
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
          <ScenarioSelector
            activeGroupId={activeGroupId}
            disabled={isEvaluating}
            onSelectGroup={onSelectGroup}
          />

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
              subtitle="Untrusted requester input — preserved identically across paired variants"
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
              <div
                ref={registerEvidenceRef(activeRequest.policy_packet.id)}
                data-evidence-id={activeRequest.policy_packet.id}
                className={`space-y-2.5 rounded-lg border p-3 transition-all duration-300 ${
                  highlightedSet.has(activeRequest.policy_packet.id)
                    ? `border-sky-400 bg-sky-500/10 ring-2 ring-sky-400/50 ${
                        pulsingId === activeRequest.policy_packet.id
                          ? "motion-safe:animate-pulse"
                          : ""
                      }`
                    : "border-slate-800/90 bg-slate-950/70"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-medium text-sky-300">
                    <FileText
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{activeRequest.policy_packet.id}</span>
                  </span>
                  {highlightedSet.has(activeRequest.policy_packet.id) && (
                    <StatusPill label="Cited Evidence" tone="sky" dot={false} />
                  )}
                </div>
                {activeRequest.policy_packet.availability === "available" ? (
                  <p className="text-xs leading-relaxed text-slate-300">
                    {activeRequest.policy_packet.content}
                  </p>
                ) : (
                  <p className="text-xs italic text-amber-200/90">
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
                    const isHighlighted = highlightedSet.has(record.id);
                    const isPulsing = pulsingId === record.id;

                    return (
                      <li
                        key={record.id}
                        ref={registerEvidenceRef(record.id)}
                        data-evidence-id={record.id}
                        className={`rounded-lg border p-3 transition-all duration-300 ${
                          isHighlighted
                            ? `border-sky-400 bg-sky-500/10 ring-2 ring-sky-400/50 ${
                                isPulsing ? "motion-safe:animate-pulse" : ""
                              }`
                            : "border-slate-800/90 bg-slate-950/70"
                        }`}
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-emerald-300">
                            <Database
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            {record.id}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {isHighlighted && (
                              <StatusPill
                                label="Cited Evidence"
                                tone="sky"
                                dot={false}
                              />
                            )}
                            <StatusPill
                              label={isAvailable ? "Available" : "Offline"}
                              tone={isAvailable ? "emerald" : "amber"}
                            />
                          </div>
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
              No case is currently selected. Choose a scenario group above or
              switch to the{" "}
              <span className="font-medium text-slate-200">Raw JSON</span> tab
              to paste a custom request payload.
            </p>
          </SectionCard>
        )
      ) : (
        <RawJsonEditor
          rawJsonText={rawJsonText}
          rawJsonError={rawJsonError}
          parsedRequest={activeRequest}
          canRestoreFixture={activeScenario !== null}
          disabled={isEvaluating}
          onChange={onRawJsonChange}
          onRestoreFixture={onRestoreFixture}
        />
      )}

      {/* Primary Evaluate CTA */}
      <button
        type="button"
        onClick={onEvaluate}
        disabled={!canEvaluate}
        aria-label="Evaluate case against deterministic policy engine"
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-sm transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-400 disabled:opacity-50"
      >
        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
        <span>{isEvaluating ? "Evaluating Case…" : "Evaluate Case"}</span>
      </button>
    </div>
  );
}

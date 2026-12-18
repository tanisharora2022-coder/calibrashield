"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  FileText,
  SlidersHorizontal,
} from "lucide-react";
import { SectionCard } from "@/components/ui/SectionCard";
import { StatusPill } from "@/components/ui/StatusPill";
import { PairedCaseToggle } from "@/components/workbench/PairedCaseToggle";
import { ProofUploader } from "@/components/workbench/ProofUploader";
import { RawJsonEditor } from "@/components/workbench/RawJsonEditor";
import { ScenarioSelector } from "@/components/workbench/ScenarioSelector";
import {
  COMPARISON_GROUPS,
  type ComparisonGroupId,
  type ScenarioDefinition,
} from "@/lib/fixtures/scenarios";
import type { EvaluateRequest, ProofAttachment } from "@/lib/schemas";

export interface InputPanelProps {
  advancedMode: boolean;
  activeGroupId: ComparisonGroupId | null;
  activeGroupLabel: string;
  groupVariants: readonly ScenarioDefinition[];
  activeScenario: ScenarioDefinition | null;
  activeRequest: EvaluateRequest | null;
  rawJsonText: string;
  rawJsonError: string | null;
  proofPreviewUrl: string | null;
  isEvaluating: boolean;
  highlightedEvidenceIds: readonly string[];
  lastHighlightedId: string | null;
  highlightPulseKey: number;
  onSelectGroup: (groupId: ComparisonGroupId | null) => void;
  onSelectVariant: (scenario: ScenarioDefinition) => void;
  onCustomerMessageChange: (nextMessage: string) => void;
  onAttachProof: (proof: ProofAttachment, previewUrl: string) => void;
  onRemoveProof: () => void;
  onRawJsonChange: (nextRawJson: string) => void;
  onRestoreFixture: () => void;
  onEvaluate: () => void;
}

type InputTab = "structured" | "raw_json";

export function InputPanel({
  advancedMode,
  activeGroupId,
  activeGroupLabel,
  groupVariants,
  activeScenario,
  activeRequest,
  rawJsonText,
  rawJsonError,
  proofPreviewUrl,
  isEvaluating,
  highlightedEvidenceIds,
  lastHighlightedId,
  highlightPulseKey,
  onSelectGroup,
  onSelectVariant,
  onCustomerMessageChange,
  onAttachProof,
  onRemoveProof,
  onRawJsonChange,
  onRestoreFixture,
  onEvaluate,
}: InputPanelProps) {
  const [activeTab, setActiveTab] = useState<InputTab>("structured");
  const [recordsExpanded, setRecordsExpanded] = useState(false);
  const [pulsingId, setPulsingId] = useState<string | null>(null);
  const evidenceRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    if (!advancedMode) {
      setActiveTab("structured");
    }
  }, [advancedMode]);

  useEffect(() => {
    if (!lastHighlightedId || highlightPulseKey === 0) return;

    setActiveTab("structured");
    setRecordsExpanded(true);

    const scrollTimer = setTimeout(() => {
      const element = evidenceRefs.current.get(lastHighlightedId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
        setPulsingId(lastHighlightedId);
      }
    }, 40);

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
  const showRecordsOpen = advancedMode || recordsExpanded;

  return (
    <div className="flex flex-col gap-4">
      {/* SIMPLE MODE: Compact single-card scenario + variant selector */}
      {!advancedMode ? (
        <SectionCard
          title="1. Choose a Case"
          action={
            activeRequest ? (
              <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-zinc-700">
                {activeRequest.case_id}
              </span>
            ) : (
              <StatusPill label="Empty" tone="neutral" />
            )
          }
        >
          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="simple-group-select"
                className="mb-1.5 block text-xs font-medium text-zinc-600"
              >
                Scenario
              </label>
              <select
                id="simple-group-select"
                value={activeGroupId ?? ""}
                disabled={isEvaluating}
                onChange={(e) =>
                  onSelectGroup(
                    e.target.value
                      ? (e.target.value as ComparisonGroupId)
                      : null
                  )
                }
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-sm font-medium text-zinc-900 focus-visible:border-zinc-900 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
              >
                {COMPARISON_GROUPS.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.label}
                  </option>
                ))}
              </select>
            </div>

            {groupVariants.length > 0 && (
              <div
                role="radiogroup"
                aria-label="Case variant"
                className="flex flex-col gap-2"
              >
                {groupVariants.map((variant) => {
                  const isActive = variant.id === activeScenario?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      disabled={isEvaluating}
                      onClick={() => onSelectVariant(variant)}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all ${
                        isActive
                          ? "aura-cta border-transparent font-semibold text-white shadow-[0_4px_14px_rgba(192,38,211,0.28)]"
                          : "border-purple-200/80 bg-white font-medium text-zinc-700 hover:border-purple-400 hover:bg-purple-50/40"
                      }`}
                    >
                      <span>{variant.variant_label}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          isActive ? "text-purple-100" : "text-zinc-400"
                        }`}
                      >
                        {variant.case_id}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeScenario && (
              <p className="rounded-lg bg-fuchsia-50/70 px-3 py-2 font-mono text-[11px] text-zinc-800">
                <span className="font-semibold text-fuchsia-700">
                  Active Record:
                </span>{" "}
                {activeScenario.changed_record_description}
              </p>
            )}
          </div>
        </SectionCard>
      ) : (
        <>
          {/* ADVANCED MODE: Full Paired Toggle + Scenario Group + Structured/Raw Tabs */}
          {activeGroupId !== null && groupVariants.length > 0 && (
            <PairedCaseToggle
              groupLabel={activeGroupLabel}
              variants={groupVariants}
              activeScenarioId={activeScenario?.id ?? null}
              disabled={isEvaluating}
              onSelectVariant={onSelectVariant}
            />
          )}

          <SectionCard
            title="Case Input"
            subtitle={
              activeScenario
                ? activeScenario.description
                : "Select a comparison group or switch to Raw JSON."
            }
            action={
              activeRequest ? (
                <span
                  aria-label={`Active case ID ${activeRequest.case_id}`}
                  className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-zinc-800"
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
                className="grid grid-cols-2 gap-1 rounded-full border border-zinc-200 bg-zinc-100/80 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "structured"}
                  onClick={() => setActiveTab("structured")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeTab === "structured"
                      ? "bg-white text-zinc-950 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900"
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
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeTab === "raw_json"
                      ? "bg-white text-zinc-950 shadow-xs"
                      : "text-zinc-500 hover:text-zinc-900"
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Raw JSON</span>
                </button>
              </div>
            </div>
          </SectionCard>
        </>
      )}

      {activeTab === "structured" ? (
        activeRequest ? (
          <>
            {/* Customer Message + Receipt/Proof Upload in ONE clean card */}
            <SectionCard title="2. Customer Request & Proof">
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="customer-message-editor"
                    className="mb-1.5 block text-xs font-medium text-zinc-600"
                  >
                    Customer Message
                  </label>
                  <textarea
                    id="customer-message-editor"
                    rows={3}
                    value={activeRequest.customer_message}
                    onChange={(e) => onCustomerMessageChange(e.target.value)}
                    disabled={isEvaluating}
                    placeholder="Enter customer request message..."
                    className="w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus-visible:border-zinc-900 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:opacity-60"
                  />
                </div>

                <ProofUploader
                  proof={activeRequest.proof_attachment ?? null}
                  previewUrl={proofPreviewUrl}
                  disabled={isEvaluating}
                  onAttach={onAttachProof}
                  onRemove={onRemoveProof}
                />
              </div>
            </SectionCard>

            {/* Collapsible Policy & Records Drawer (clean in Simple mode, open in Advanced mode) */}
            <section className="rounded-2xl border border-purple-200/70 bg-white/95 shadow-[0_2px_14px_rgba(109,40,217,0.05)]">
              <button
                type="button"
                onClick={() => setRecordsExpanded((prev) => !prev)}
                aria-expanded={showRecordsOpen}
                className="flex w-full items-center justify-between gap-2 px-5 py-3.5 text-left"
              >
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-900">
                    Trusted Policy &amp; Records (
                    {1 + activeRequest.transaction_records.length})
                  </span>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Authoritative data used by the deterministic engine
                  </p>
                </div>
                {!advancedMode &&
                  (showRecordsOpen ? (
                    <ChevronUp className="h-4 w-4 text-zinc-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-zinc-500" />
                  ))}
              </button>

              {showRecordsOpen && (
                <div className="space-y-3 border-t border-zinc-100 p-5">
                  {/* Policy Packet */}
                  <div
                    ref={registerEvidenceRef(activeRequest.policy_packet.id)}
                    data-evidence-id={activeRequest.policy_packet.id}
                    className={`space-y-2 rounded-xl border p-3.5 transition-all duration-300 ${
                      highlightedSet.has(activeRequest.policy_packet.id)
                        ? `border-zinc-950 bg-fuchsia-50/60 ring-2 ring-fuchsia-300/80 ${
                            pulsingId === activeRequest.policy_packet.id
                              ? "motion-safe:animate-pulse"
                              : ""
                          }`
                        : "border-zinc-200/80 bg-zinc-50/60"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-indigo-800">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        {activeRequest.policy_packet.id}
                      </span>
                      <StatusPill
                        label={
                          activeRequest.policy_packet.availability ===
                          "available"
                            ? "Available"
                            : "Offline"
                        }
                        tone={
                          activeRequest.policy_packet.availability ===
                          "available"
                            ? "emerald"
                            : "amber"
                        }
                      />
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-700">
                      {activeRequest.policy_packet.availability === "available"
                        ? activeRequest.policy_packet.content
                        : "Policy packet is offline."}
                    </p>
                  </div>

                  {/* Transaction Records */}
                  {activeRequest.transaction_records.map((record) => {
                    const isAvailable = record.availability === "available";
                    const isHighlighted = highlightedSet.has(record.id);
                    const isPulsing = pulsingId === record.id;

                    return (
                      <div
                        key={record.id}
                        ref={registerEvidenceRef(record.id)}
                        data-evidence-id={record.id}
                        className={`space-y-2 rounded-xl border p-3.5 transition-all duration-300 ${
                          isHighlighted
                            ? `border-zinc-950 bg-fuchsia-50/60 ring-2 ring-fuchsia-300/80 ${
                                isPulsing ? "motion-safe:animate-pulse" : ""
                              }`
                            : "border-zinc-200/80 bg-zinc-50/60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-800">
                            <Database
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {record.id}
                          </span>
                          <StatusPill
                            label={isAvailable ? "Available" : "Offline"}
                            tone={isAvailable ? "emerald" : "amber"}
                          />
                        </div>
                        <p
                          className={`text-xs leading-relaxed ${
                            isAvailable
                              ? "text-zinc-700"
                              : "italic text-amber-800"
                          }`}
                        >
                          {isAvailable
                            ? record.content
                            : "Source offline — unavailable data (never treated as negative evidence)."}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : (
          <SectionCard title="Structured Inspector">
            <p className="py-6 text-center text-xs text-zinc-500">
              No case selected. Choose a scenario above or switch to Advanced →
              Raw JSON.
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

      {/* Primary Evaluate Pill CTA */}
      <button
        type="button"
        onClick={onEvaluate}
        disabled={!canEvaluate}
        aria-label="Evaluate case against deterministic policy engine"
        className="aura-cta inline-flex w-full items-center justify-center gap-2 rounded-full border border-transparent px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-white shadow-[0_8px_22px_rgba(192,38,211,0.28)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-200 disabled:bg-none disabled:text-zinc-400 disabled:shadow-none"
      >
        <span>{isEvaluating ? "Evaluating Case…" : "Evaluate Case"}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

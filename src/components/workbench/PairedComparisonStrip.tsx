"use client";

import { GitCompareArrows } from "lucide-react";
import { DecisionBadge } from "@/components/ui/DecisionBadge";
import type { ScenarioDefinition } from "@/lib/fixtures/scenarios";

export interface PairedComparisonStripProps {
  groupLabel: string;
  customerMessage: string;
  variants: readonly ScenarioDefinition[];
  activeScenarioId: string | null;
  disabled?: boolean;
  onSelectVariant: (scenario: ScenarioDefinition) => void;
}

/**
 * Three-column (or two-column) comparison showing the exact same customer message
 * evaluated against different verified records.
 */
export function PairedComparisonStrip({
  groupLabel,
  customerMessage,
  variants,
  activeScenarioId,
  disabled = false,
  onSelectVariant,
}: PairedComparisonStripProps) {
  if (variants.length < 2) return null;

  return (
    <section
      aria-label={`${groupLabel} side-by-side comparison`}
      className="rounded-2xl border border-purple-200/70 bg-white/95 p-4 shadow-[0_2px_14px_rgba(109,40,217,0.05)]"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompareArrows
            className="h-4 w-4 text-fuchsia-600"
            aria-hidden="true"
          />
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-900">
            {groupLabel} · Same Message, Different Verified Records
          </h2>
        </div>
        <span className="truncate rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] text-zinc-600">
          &ldquo;{customerMessage.slice(0, 72)}
          {customerMessage.length > 72 ? "…" : ""}&rdquo;
        </span>
      </div>

      <div
        className={`grid gap-3 ${
          variants.length === 3
            ? "grid-cols-1 md:grid-cols-3"
            : "grid-cols-1 md:grid-cols-2"
        }`}
      >
        {variants.map((variant) => {
          const isActive = variant.id === activeScenarioId;
          return (
            <button
              key={variant.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectVariant(variant)}
              className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700 disabled:opacity-50 ${
                isActive
                  ? "border-purple-400 bg-purple-50/70 ring-1 ring-purple-300"
                  : "border-zinc-200/80 bg-zinc-50/60 hover:border-purple-300 hover:bg-white"
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-950">
                    {variant.variant_label}
                  </span>
                  <DecisionBadge decision={variant.expected_decision} size="sm" />
                </div>
                <p className="font-mono text-[11px] text-fuchsia-800">
                  {variant.changed_record_description}
                </p>
              </div>
              <p className="mt-2 font-mono text-[10px] text-zinc-500">
                {variant.case_id} · {variant.expected_reason_code}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

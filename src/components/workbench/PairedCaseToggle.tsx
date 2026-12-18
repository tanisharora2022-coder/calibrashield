"use client";

import { GitCompareArrows } from "lucide-react";
import type { ScenarioDefinition } from "@/lib/fixtures/scenarios";

export interface PairedCaseToggleProps {
  groupLabel: string;
  variants: readonly ScenarioDefinition[];
  activeScenarioId: string | null;
  disabled?: boolean;
  onSelectVariant: (scenario: ScenarioDefinition) => void;
}

export function PairedCaseToggle({
  groupLabel,
  variants,
  activeScenarioId,
  disabled = false,
  onSelectVariant,
}: PairedCaseToggleProps) {
  if (variants.length === 0) return null;

  return (
    <section
      aria-label={`${groupLabel} paired case toggle`}
      className="rounded-xl border border-sky-500/25 bg-slate-900/85 p-4 shadow-sm shadow-slate-950/50"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompareArrows
            className="h-4 w-4 text-sky-400"
            aria-hidden="true"
          />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
            {groupLabel} · Paired Evidence Toggle
          </h2>
        </div>
        <span className="rounded border border-slate-700/80 bg-slate-950 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          Same Message · Different Records
        </span>
      </div>

      {/* Variant Selector Buttons */}
      <div
        role="radiogroup"
        aria-label={`Select paired variant for ${groupLabel}`}
        className={`grid gap-2 ${
          variants.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2"
        }`}
      >
        {variants.map((variant) => {
          const isActive = variant.id === activeScenarioId;
          return (
            <button
              key={variant.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              disabled={disabled}
              onClick={() => onSelectVariant(variant)}
              className={`flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-50 ${
                isActive
                  ? "border-sky-400/60 bg-sky-500/15 text-slate-50 ring-1 ring-sky-400/30"
                  : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:bg-slate-900/90"
              }`}
            >
              <span className="text-xs font-semibold tracking-tight">
                {variant.variant_label}
              </span>
              <span className="mt-1 font-mono text-[10px] text-slate-400">
                {variant.case_id}
              </span>
            </button>
          );
        })}
      </div>

      {/* Exact Record Difference Table */}
      <div className="mt-3 rounded-lg border border-slate-800/90 bg-slate-950/80 p-3">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Changed Verified Record Field
        </p>
        <ul className="space-y-1.5 font-mono text-[11px]">
          {variants.map((variant) => {
            const isActive = variant.id === activeScenarioId;
            return (
              <li
                key={variant.id}
                className={`flex flex-wrap items-baseline gap-2 rounded px-2 py-1 transition-colors ${
                  isActive
                    ? "bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/30"
                    : "text-slate-400"
                }`}
              >
                <span
                  className={`font-semibold ${
                    isActive ? "text-sky-300" : "text-slate-500"
                  }`}
                >
                  {variant.variant_key}:
                </span>
                <span className="break-words">
                  {variant.changed_record_description}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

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
      className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_2px_10px_rgba(9,9,11,0.04)]"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompareArrows
            className="h-4 w-4 text-fuchsia-600"
            aria-hidden="true"
          />
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-900">
            {groupLabel} · Paired Toggle
          </h2>
        </div>
        <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-600">
          Same Message · Different Records
        </span>
      </div>

      {/* Variant Selector Buttons */}
      <div
        role="radiogroup"
        aria-label={`Select paired variant for ${groupLabel}`}
        className={`grid gap-2 ${
          variants.length === 3
            ? "grid-cols-1 sm:grid-cols-3"
            : "grid-cols-1 sm:grid-cols-2"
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
              className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700 disabled:opacity-50 ${
                isActive
                  ? "aura-cta border-transparent text-white shadow-[0_4px_14px_rgba(192,38,211,0.28)]"
                  : "border-purple-200/80 bg-zinc-50/70 text-zinc-800 hover:border-purple-400 hover:bg-white"
              }`}
            >
              <span className="text-xs font-semibold tracking-tight">
                {variant.variant_label}
              </span>
              <span
                className={`mt-1 font-mono text-[10px] ${
                  isActive ? "text-zinc-300" : "text-zinc-500"
                }`}
              >
                {variant.case_id}
              </span>
            </button>
          );
        })}
      </div>

      {/* Exact Record Difference Table */}
      <div className="mt-3.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-3">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
          Changed Verified Record Field
        </p>
        <ul className="space-y-1.5 font-mono text-[11px]">
          {variants.map((variant) => {
            const isActive = variant.id === activeScenarioId;
            return (
              <li
                key={variant.id}
                className={`flex flex-wrap items-baseline gap-2 rounded-lg px-2.5 py-1.5 transition-colors ${
                  isActive
                    ? "border border-fuchsia-200 bg-fuchsia-50/80 font-medium text-zinc-950"
                    : "text-zinc-500"
                }`}
              >
                <span
                  className={`font-semibold ${
                    isActive ? "text-fuchsia-700" : "text-zinc-400"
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

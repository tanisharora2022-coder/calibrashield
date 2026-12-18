"use client";

import { Layers, RotateCcw } from "lucide-react";
import {
  COMPARISON_GROUPS,
  type ComparisonGroupId,
} from "@/lib/fixtures/scenarios";

export interface ScenarioSelectorProps {
  activeGroupId: ComparisonGroupId | null;
  disabled?: boolean;
  onSelectGroup: (groupId: ComparisonGroupId | null) => void;
}

export function ScenarioSelector({
  activeGroupId,
  disabled = false,
  onSelectGroup,
}: ScenarioSelectorProps) {
  const activeGroup = COMPARISON_GROUPS.find((g) => g.id === activeGroupId);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          <span>Scenario Group</span>
        </span>
        {activeGroupId !== null && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectGroup(null)}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-400 transition-colors hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-50"
            title="Clear active scenario to inspect empty state"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="Scenario comparison groups"
        className="grid grid-cols-2 gap-1.5"
      >
        {COMPARISON_GROUPS.map((group) => {
          const isActive = group.id === activeGroupId;
          return (
            <button
              key={group.id}
              type="button"
              disabled={disabled}
              aria-pressed={isActive}
              onClick={() => onSelectGroup(group.id)}
              className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:opacity-50 ${
                isActive
                  ? "border-sky-500/50 bg-sky-500/15 text-sky-100 shadow-xs"
                  : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:bg-slate-900/90 hover:text-slate-100"
              }`}
            >
              <span className="block truncate">{group.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {activeGroup && (
        <p className="text-[11px] leading-relaxed text-slate-400">
          {activeGroup.description}
        </p>
      )}
    </div>
  );
}

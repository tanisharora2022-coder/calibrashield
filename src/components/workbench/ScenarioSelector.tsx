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
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700">
          <Layers className="h-3.5 w-3.5 text-zinc-900" aria-hidden="true" />
          <span>Scenario Group</span>
        </span>
        {activeGroupId !== null && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectGroup(null)}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:opacity-50"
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
        className="grid grid-cols-2 gap-2"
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
              className={`rounded-full border px-3 py-2 text-left text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700 disabled:opacity-50 ${
                isActive
                  ? "aura-cta border-transparent text-white shadow-[0_3px_12px_rgba(192,38,211,0.26)]"
                  : "border-purple-200/80 bg-zinc-50/80 text-zinc-700 hover:border-purple-400 hover:bg-white hover:text-zinc-950"
              }`}
            >
              <span className="block truncate">{group.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {activeGroup && (
        <p className="text-[11px] leading-relaxed text-zinc-500">
          {activeGroup.description}
        </p>
      )}
    </div>
  );
}

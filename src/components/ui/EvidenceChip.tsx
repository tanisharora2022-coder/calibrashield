import { Database, FileCheck2 } from "lucide-react";

export interface EvidenceChipProps {
  id: string;
  kind?: "policy" | "record";
  isHighlighted?: boolean;
  onClick?: (id: string) => void;
  className?: string;
}

export function EvidenceChip({
  id,
  kind,
  isHighlighted = false,
  onClick,
  className = "",
}: EvidenceChipProps) {
  const inferredKind =
    kind ?? (id.toUpperCase().includes("POL") ? "policy" : "record");
  const Icon = inferredKind === "policy" ? FileCheck2 : Database;

  const toneClasses = isHighlighted
    ? "border-zinc-950 bg-zinc-950 text-white ring-2 ring-fuchsia-300/80"
    : inferredKind === "policy"
      ? "border-indigo-200 bg-indigo-50/80 text-indigo-900 hover:border-indigo-400 hover:bg-indigo-100/70"
      : "border-emerald-200 bg-emerald-50/80 text-emerald-900 hover:border-emerald-400 hover:bg-emerald-100/70";

  const sharedClasses = `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-medium tracking-tight transition-colors ${toneClasses} ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={() => onClick(id)}
        aria-pressed={isHighlighted}
        aria-label={`Highlight verified evidence ${id} in left input panel`}
        title={`Click to locate and highlight ${id} in Case Input`}
        className={`${sharedClasses} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
        <span>{id}</span>
      </button>
    );
  }

  return (
    <span aria-label={`Verified evidence ${id}`} className={sharedClasses}>
      <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
      <span>{id}</span>
    </span>
  );
}

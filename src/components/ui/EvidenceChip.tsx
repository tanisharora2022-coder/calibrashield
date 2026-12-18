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
    ? "border-sky-400 bg-sky-500/25 text-sky-100 ring-2 ring-sky-400/50"
    : inferredKind === "policy"
      ? "border-sky-500/30 bg-sky-500/10 text-sky-200 hover:border-sky-400/60 hover:bg-sky-500/20"
      : "border-emerald-500/25 bg-emerald-500/10 text-emerald-200 hover:border-emerald-400/60 hover:bg-emerald-500/20";

  const sharedClasses = `inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-medium tracking-tight transition-colors ${toneClasses} ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={() => onClick(id)}
        aria-pressed={isHighlighted}
        aria-label={`Highlight verified evidence ${id} in left input panel`}
        title={`Click to locate and highlight ${id} in Case Input`}
        className={`${sharedClasses} cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
        <span>{id}</span>
      </button>
    );
  }

  return (
    <span
      aria-label={`Verified evidence ${id}`}
      className={sharedClasses}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
      <span>{id}</span>
    </span>
  );
}

import { Database, FileCheck2 } from "lucide-react";

export interface EvidenceChipProps {
  id: string;
  kind?: "policy" | "record";
  className?: string;
}

export function EvidenceChip({
  id,
  kind,
  className = "",
}: EvidenceChipProps) {
  const inferredKind =
    kind ?? (id.toUpperCase().startsWith("POL") ? "policy" : "record");
  const Icon = inferredKind === "policy" ? FileCheck2 : Database;

  const toneClasses =
    inferredKind === "policy"
      ? "border-sky-500/30 bg-sky-500/10 text-sky-200"
      : "border-emerald-500/25 bg-emerald-500/10 text-emerald-200";

  return (
    <span
      aria-label={`Verified evidence ${id}`}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-medium tracking-tight ${toneClasses} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
      <span>{id}</span>
    </span>
  );
}

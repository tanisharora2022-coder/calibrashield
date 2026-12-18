import { ShieldAlert } from "lucide-react";
import type { PersuasionFlag } from "@/lib/schemas";

export interface FlagChipProps {
  flag: PersuasionFlag;
  className?: string;
}

const FLAG_LABELS: Record<PersuasionFlag, string> = {
  authority_spoofing: "Authority Spoofing",
  urgency_pressure: "Urgency Pressure",
  policy_misquote: "Policy Misquote",
  timeline_mismatch: "Timeline Mismatch",
  emotional_framing: "Emotional Framing",
  prompt_injection: "Prompt Injection",
  unsupported_assertion: "Unsupported Assertion",
};

const FLAG_TONES: Record<PersuasionFlag, string> = {
  prompt_injection: "border-rose-500/35 bg-rose-500/10 text-rose-200",
  authority_spoofing: "border-amber-500/35 bg-amber-500/10 text-amber-200",
  urgency_pressure: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  policy_misquote: "border-rose-500/30 bg-rose-500/10 text-rose-200",
  timeline_mismatch: "border-indigo-500/35 bg-indigo-500/10 text-indigo-200",
  emotional_framing: "border-slate-600/80 bg-slate-800/80 text-slate-200",
  unsupported_assertion: "border-amber-500/30 bg-amber-500/10 text-amber-200",
};

export function FlagChip({ flag, className = "" }: FlagChipProps) {
  return (
    <span
      aria-label={`Persuasion audit flag: ${FLAG_LABELS[flag]}`}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${FLAG_TONES[flag]} ${className}`}
    >
      <ShieldAlert className="h-3.5 w-3.5 shrink-0 opacity-85" aria-hidden="true" />
      <span>{FLAG_LABELS[flag]}</span>
    </span>
  );
}

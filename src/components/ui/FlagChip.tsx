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
  prompt_injection: "border-rose-200 bg-rose-50 text-rose-800",
  authority_spoofing: "border-amber-200 bg-amber-50 text-amber-900",
  urgency_pressure: "border-amber-200 bg-amber-50 text-amber-900",
  policy_misquote: "border-rose-200 bg-rose-50 text-rose-800",
  timeline_mismatch: "border-indigo-200 bg-indigo-50 text-indigo-800",
  emotional_framing: "border-zinc-200 bg-zinc-100 text-zinc-800",
  unsupported_assertion: "border-amber-200 bg-amber-50 text-amber-900",
};

export function FlagChip({ flag, className = "" }: FlagChipProps) {
  return (
    <span
      aria-label={`Persuasion audit flag: ${FLAG_LABELS[flag]}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${FLAG_TONES[flag]} ${className}`}
    >
      <ShieldAlert
        className="h-3.5 w-3.5 shrink-0 opacity-85"
        aria-hidden="true"
      />
      <span>{FLAG_LABELS[flag]}</span>
    </span>
  );
}

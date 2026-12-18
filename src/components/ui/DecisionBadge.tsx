import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  XCircle,
} from "lucide-react";
import type { Decision } from "@/lib/schemas";

export interface DecisionBadgeProps {
  decision: Decision;
  size?: "sm" | "lg";
  className?: string;
}

const DECISION_STYLES: Record<
  Decision,
  {
    label: string;
    container: string;
    icon: typeof CheckCircle2;
  }
> = {
  approve: {
    label: "APPROVE",
    container:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/20",
    icon: CheckCircle2,
  },
  reject: {
    label: "REJECT",
    container:
      "border-rose-500/30 bg-rose-500/10 text-rose-300 ring-1 ring-rose-500/20",
    icon: XCircle,
  },
  request_info: {
    label: "REQUEST INFO",
    container:
      "border-amber-500/30 bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20",
    icon: HelpCircle,
  },
  escalate: {
    label: "ESCALATE",
    container:
      "border-indigo-500/30 bg-indigo-500/10 text-indigo-300 ring-1 ring-indigo-500/20",
    icon: AlertTriangle,
  },
};

export function DecisionBadge({
  decision,
  size = "lg",
  className = "",
}: DecisionBadgeProps) {
  const config = DECISION_STYLES[decision];
  const Icon = config.icon;

  const sizeClasses =
    size === "lg"
      ? "gap-2.5 rounded-xl border px-4 py-2 text-sm font-semibold tracking-wider"
      : "gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold tracking-wider";

  const iconClasses = size === "lg" ? "h-5 w-5" : "h-3.5 w-3.5";

  return (
    <span
      role="status"
      aria-label={`Decision: ${config.label}`}
      className={`inline-flex items-center uppercase ${sizeClasses} ${config.container} ${className}`}
    >
      <Icon className={iconClasses} aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}

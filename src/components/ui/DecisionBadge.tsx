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
      "border-emerald-300 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80",
    icon: CheckCircle2,
  },
  reject: {
    label: "REJECT",
    container:
      "border-rose-300 bg-rose-50 text-rose-800 ring-1 ring-rose-200/80",
    icon: XCircle,
  },
  request_info: {
    label: "REQUEST INFO",
    container:
      "border-amber-300 bg-amber-50 text-amber-900 ring-1 ring-amber-200/80",
    icon: HelpCircle,
  },
  escalate: {
    label: "ESCALATE",
    container:
      "border-indigo-300 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200/80",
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
      ? "gap-2.5 rounded-full border px-5 py-2 text-sm font-semibold tracking-wider"
      : "gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wider";

  const iconClasses = size === "lg" ? "h-4.5 w-4.5" : "h-3.5 w-3.5";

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

export type StatusPillTone =
  | "neutral"
  | "emerald"
  | "rose"
  | "amber"
  | "indigo"
  | "sky";

export interface StatusPillProps {
  label: string;
  tone?: StatusPillTone;
  dot?: boolean;
  pulse?: boolean;
  ariaLabel?: string;
  className?: string;
}

const TONE_CLASSES: Record<
  StatusPillTone,
  { container: string; dot: string }
> = {
  neutral: {
    container: "border-slate-700/80 bg-slate-900/90 text-slate-300",
    dot: "bg-slate-400",
  },
  emerald: {
    container: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    dot: "bg-emerald-400",
  },
  rose: {
    container: "border-rose-500/30 bg-rose-500/10 text-rose-300",
    dot: "bg-rose-400",
  },
  amber: {
    container: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    dot: "bg-amber-400",
  },
  indigo: {
    container: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
    dot: "bg-indigo-400",
  },
  sky: {
    container: "border-sky-500/30 bg-sky-500/10 text-sky-300",
    dot: "bg-sky-400",
  },
};

export function StatusPill({
  label,
  tone = "neutral",
  dot = true,
  pulse = false,
  ariaLabel,
  className = "",
}: StatusPillProps) {
  const style = TONE_CLASSES[tone];

  return (
    <span
      aria-label={ariaLabel ?? label}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.container} ${className}`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${style.dot} ${
            pulse ? "motion-safe:animate-pulse" : ""
          }`}
        />
      )}
      <span>{label}</span>
    </span>
  );
}

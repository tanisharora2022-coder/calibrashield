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
    container: "border-zinc-200 bg-zinc-100/80 text-zinc-700",
    dot: "bg-zinc-400",
  },
  emerald: {
    container: "border-emerald-200 bg-emerald-50 text-emerald-800",
    dot: "bg-emerald-500",
  },
  rose: {
    container: "border-rose-200 bg-rose-50 text-rose-800",
    dot: "bg-rose-500",
  },
  amber: {
    container: "border-amber-200 bg-amber-50 text-amber-900",
    dot: "bg-amber-500",
  },
  indigo: {
    container: "border-indigo-200 bg-indigo-50 text-indigo-800",
    dot: "bg-indigo-500",
  },
  sky: {
    container: "border-zinc-300 bg-white text-zinc-800",
    dot: "bg-fuchsia-500",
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${style.container} ${className}`}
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

import type { ReactNode } from "react";

export interface SectionCardProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
  contentClassName = "",
}: SectionCardProps) {
  return (
    <section
      className={`rounded-2xl border border-purple-200/70 bg-white/95 shadow-[0_2px_14px_rgba(109,40,217,0.05)] ${className}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-100/80 px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-zinc-900">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-zinc-500">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className={`p-5 ${contentClassName}`}>{children}</div>
    </section>
  );
}

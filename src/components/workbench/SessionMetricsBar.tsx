"use client";

import { Activity } from "lucide-react";

export interface SessionMetrics {
  total: number;
  approve: number;
  reject: number;
  request_info: number;
  escalate: number;
}

export interface SessionMetricsBarProps {
  metrics: SessionMetrics;
}

export function SessionMetricsBar({ metrics }: SessionMetricsBarProps) {
  return (
    <section
      aria-label="Session demonstration metrics"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-900/60 px-4 py-2.5"
    >
      <div className="flex items-center gap-2 text-xs text-slate-300">
        <Activity className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
        <span className="font-medium text-slate-200">Session Activity</span>
        <span className="hidden text-[11px] text-slate-500 sm:inline">
          (Live API responses in this session · not official benchmark scores)
        </span>
      </div>

      <dl className="flex flex-wrap items-center gap-3 font-mono text-xs">
        <div className="flex items-center gap-1.5">
          <dt className="text-slate-400">Evaluated</dt>
          <dd className="rounded bg-slate-800 px-1.5 py-0.5 font-semibold text-slate-100">
            {metrics.total}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-emerald-400/90">Approve</dt>
          <dd className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-300">
            {metrics.approve}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-rose-400/90">Reject</dt>
          <dd className="rounded bg-rose-500/15 px-1.5 py-0.5 font-semibold text-rose-300">
            {metrics.reject}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-amber-400/90">Request Info</dt>
          <dd className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-300">
            {metrics.request_info}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-indigo-400/90">Escalate</dt>
          <dd className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-semibold text-indigo-300">
            {metrics.escalate}
          </dd>
        </div>
      </dl>
    </section>
  );
}

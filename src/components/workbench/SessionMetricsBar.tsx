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
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-200/70 bg-white/95 px-5 py-3 shadow-[0_2px_12px_rgba(109,40,217,0.04)]"
    >
      <div className="flex items-center gap-2 text-xs text-zinc-600">
        <Activity className="h-3.5 w-3.5 text-fuchsia-600" aria-hidden="true" />
        <span className="font-semibold text-zinc-900">Session Activity</span>
        <span className="hidden text-[11px] text-zinc-500 sm:inline">
          (Live API responses in this session · not official benchmark scores)
        </span>
      </div>

      <dl className="flex flex-wrap items-center gap-3 font-mono text-xs">
        <div className="flex items-center gap-1.5">
          <dt className="text-zinc-500">Evaluated</dt>
          <dd className="rounded-full bg-zinc-900 px-2 py-0.5 font-semibold text-white">
            {metrics.total}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-emerald-700">Approve</dt>
          <dd className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
            {metrics.approve}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-rose-700">Reject</dt>
          <dd className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
            {metrics.reject}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-amber-800">Request Info</dt>
          <dd className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-200">
            {metrics.request_info}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-indigo-700">Escalate</dt>
          <dd className="rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-800 ring-1 ring-indigo-200">
            {metrics.escalate}
          </dd>
        </div>
      </dl>
    </section>
  );
}

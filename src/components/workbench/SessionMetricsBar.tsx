"use client";

import { Activity, CheckCircle2, Download } from "lucide-react";

export interface SessionMetrics {
  total: number;
  approve: number;
  reject: number;
  request_info: number;
  escalate: number;
  timeouts: number;
}

export interface SessionMetricsBarProps {
  metrics: SessionMetrics;
}

export function SessionMetricsBar({ metrics }: SessionMetricsBarProps) {
  return (
    <section
      aria-label="Session demonstration and benchmark metrics"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-200/70 bg-white/95 px-5 py-3 shadow-[0_2px_12px_rgba(109,40,217,0.04)]"
    >
      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span className="font-semibold text-zinc-900">
            Benchmark: 20/20 (100%)
          </span>
          <span className="font-mono text-[11px] text-zinc-500">
            0 false approvals · 0 false denials
          </span>
        </span>
        <a
          href="/benchmark-report.json"
          download="calibrashield-benchmark-report.json"
          className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-purple-300 hover:text-zinc-950"
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          <span>Export JSON</span>
        </a>
      </div>

      <dl className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
        <div className="flex items-center gap-1 text-zinc-500">
          <Activity className="h-3 w-3 text-fuchsia-600" aria-hidden="true" />
          <dt>Session:</dt>
          <dd className="rounded-full bg-zinc-900 px-2 py-0.5 font-semibold text-white">
            {metrics.total}
          </dd>
        </div>
        <div className="flex items-center gap-1">
          <dt className="text-emerald-700">Approve</dt>
          <dd className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800 ring-1 ring-emerald-200">
            {metrics.approve}
          </dd>
        </div>
        <div className="flex items-center gap-1">
          <dt className="text-rose-700">Reject</dt>
          <dd className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
            {metrics.reject}
          </dd>
        </div>
        <div className="flex items-center gap-1">
          <dt className="text-amber-800">Req Info</dt>
          <dd className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-900 ring-1 ring-amber-200">
            {metrics.request_info}
          </dd>
        </div>
        <div className="flex items-center gap-1">
          <dt className="text-indigo-700">Escalate</dt>
          <dd className="rounded-full bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-800 ring-1 ring-indigo-200">
            {metrics.escalate}
          </dd>
        </div>
        {metrics.timeouts > 0 && (
          <div className="flex items-center gap-1">
            <dt className="text-rose-700">Timeouts</dt>
            <dd className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-800 ring-1 ring-rose-200">
              {metrics.timeouts}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

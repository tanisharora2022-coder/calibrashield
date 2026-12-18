import { ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 py-16 text-slate-100">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl shadow-slate-950/60">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
              Phase 1 · Foundation &amp; Contracts
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
              CalibraShield
            </h1>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-slate-300">
          AI Policy Decision Engine built on strict separation of concerns: the
          LLM extracts structured claims and persuasion signals, while a
          deterministic TypeScript engine makes every final business decision
          against verified policy packets and transaction records.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Contracts
            </p>
            <p className="mt-1 text-sm text-slate-200">
              Strict Zod schemas for inputs, provenance-tracked extractions, and
              non-executing outputs.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              API Endpoint
            </p>
            <p className="mt-1 font-mono text-sm text-sky-300">
              POST /api/evaluate
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

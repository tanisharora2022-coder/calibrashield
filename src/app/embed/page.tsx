import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { PolicyAssistant } from "@/components/assistant/PolicyAssistant";

export default function EmbedAssistantPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#e8f0ff] via-[#f2f4ff] to-[#f7edff] text-[#14192e]">
      <div className="flex items-center justify-between border-b border-indigo-950/8 bg-white/80 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-sky-500 text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-sm font-extrabold tracking-tight text-[#14192e]">
            CALIBRASHIELD
          </span>
        </div>
        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-indigo-700 uppercase">
          Embedded B2B Widget
        </span>
      </div>

      <main className="-mt-4">
        <Suspense
          fallback={
            <div className="px-4 py-12 text-center font-mono text-xs text-[#5c6788]">
              Loading CalibraShield Embedded Widget...
            </div>
          }
        >
          <PolicyAssistant />
        </Suspense>
      </main>
    </div>
  );
}

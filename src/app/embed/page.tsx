import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { PolicyAssistant } from "@/components/assistant/PolicyAssistant";

export default function EmbedAssistantPage() {
  return (
    <div className="min-h-screen bg-[#0c0c10] text-[#f5f5f7]">
      <div className="flex items-center justify-between border-b border-white/10 bg-[#12121a]/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#7c3aed] text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-sm font-extrabold tracking-tight text-white">
            CALIBRA<span className="text-[#d4ff00]">SHIELD.</span>
          </span>
        </div>
        <span className="rounded-full border border-[#d4ff00]/35 bg-[#d4ff00]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#d4ff00] uppercase">
          Embedded B2B Widget
        </span>
      </div>

      <main className="-mt-6">
        <Suspense
          fallback={
            <div className="px-4 py-12 text-center font-mono text-xs text-zinc-400">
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

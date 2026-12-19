import { Suspense } from "react";
import { PolicyAssistant } from "@/components/assistant/PolicyAssistant";
import { TopNav } from "@/components/layout/TopNav";

export default function AssistantPage() {
  return (
    <div className="min-h-screen text-[#f3f1ea]">
      <TopNav />
      <main>
        <Suspense
          fallback={
            <div className="mx-auto max-w-5xl px-4 py-12 text-center font-mono text-xs text-[#9ac6d4]">
              Loading CalibraShield AI Assistant...
            </div>
          }
        >
          <PolicyAssistant />
        </Suspense>
      </main>
    </div>
  );
}

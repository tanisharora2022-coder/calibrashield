import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

async function loadPromptsMarkdown(): Promise<string> {
  "use cache";
  try {
    return await readFile(path.join(process.cwd(), "PROMPTS.md"), "utf-8");
  } catch {
    return "PROMPTS.md is not available in this environment.";
  }
}

export default async function PromptsPage() {
  const content = await loadPromptsMarkdown();

  return (
    <div className="min-h-screen bg-[#f1f1f5] text-zinc-950">
      <header className="border-b border-purple-200/60 bg-[#f1f1f5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="aura-cta flex h-7 w-7 items-center justify-center rounded-full text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold text-zinc-950">
              CalibraShield · PROMPTS.md
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-900 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Workbench</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <article className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-6 shadow-[0_1px_2px_rgba(9,9,11,0.03)]">
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-800">
            {content}
          </pre>
        </article>
      </main>
    </div>
  );
}

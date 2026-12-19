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
    <div className="min-h-screen bg-[#05070e] text-[#f5f6fa]">
      <header className="border-b border-white/10 bg-[#05070e]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff7a2f] via-[#a78bfa] to-[#38e8ff] text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-sm font-extrabold tracking-tight text-white uppercase">
              CalibraShield · PROMPTS.md
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-extrabold tracking-wider text-[#05070e] uppercase transition-colors hover:bg-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Stage</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <article className="cosmic-glass rounded-3xl border border-white/12 p-6">
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-200">
            {content}
          </pre>
        </article>
      </main>
    </div>
  );
}

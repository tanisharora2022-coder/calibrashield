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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/90 bg-slate-950/90">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-100">
              CalibraShield · PROMPTS.md
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Workbench</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <article className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-6">
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-200">
            {content}
          </pre>
        </article>
      </main>
    </div>
  );
}

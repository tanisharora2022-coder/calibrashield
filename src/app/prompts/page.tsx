import { readFile } from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { TopNav } from "@/components/layout/TopNav";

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
    <div className="min-h-screen text-[#f3f1ea]">
      <TopNav />

      <main className="mx-auto max-w-5xl px-4 pt-12 pb-12 sm:px-6 lg:px-8 lg:pt-8">
        <div className="petrol-card mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#5ec1da]/25 px-6 py-5 text-[#f3f1ea]">
          <div>
            <span className="font-mono text-[10px] tracking-[0.2em] text-[#8fd4e6] uppercase">
              System Architecture Prompts
            </span>
            <h1 className="font-display mt-1 text-2xl font-bold tracking-[0.08em] uppercase">
              PROMPTS.md Specification
            </h1>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1ea] px-4 py-2 text-xs font-bold tracking-wider text-[#061c26] uppercase transition-colors hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Overview</span>
          </Link>
        </div>

        <article className="glass-surface rounded-2xl border border-[#5ec1da]/20 p-6">
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#d7ecf2]">
            {content}
          </pre>
        </article>
      </main>
    </div>
  );
}

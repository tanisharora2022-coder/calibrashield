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
    <div className="min-h-screen text-[#f5f5f7]">
      <TopNav />

      <main className="mx-auto max-w-5xl px-4 pt-14 pb-14 sm:px-6 lg:px-8 lg:pt-8">
        <div className="studio-hero-card mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 px-6 py-5">
          <div>
            <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#d4ff00] uppercase">
              System Architecture Prompts
            </span>
            <h1 className="font-display mt-1 text-2xl font-extrabold tracking-tight text-white uppercase">
              PROMPTS.md Specification
            </h1>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#d4ff00] px-4 py-2 text-xs font-extrabold tracking-wider text-[#0c0c10] uppercase transition-colors hover:bg-[#e1ff4d]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Overview</span>
          </Link>
        </div>

        <article className="studio-card rounded-3xl border border-white/10 p-6">
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-200">
            {content}
          </pre>
        </article>
      </main>
    </div>
  );
}

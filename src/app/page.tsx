import Link from "next/link";
import {
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Cpu,
  FileSearch,
  Layers,
  Play,
  Quote,
  Settings2,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import { PolicyFilmReel } from "@/components/home/PolicyFilmReel";
import { TopNav } from "@/components/layout/TopNav";

const ENGINE_MODULES = [
  {
    code: "PX",
    title: "Pixel & Metadata Forensics",
    accent: "bg-sky-500/20 text-sky-300 border-sky-400/35",
    icon: FileSearch,
    body: "Pre-scans raw JPEG DQT markers, EXIF presence, byte-stream entropy variance, and AI/editor software signatures before vision analysis.",
  },
  {
    code: "MA",
    title: "Deterministic Math & Dates",
    accent: "bg-[#d4ff00]/15 text-[#d4ff00] border-[#d4ff00]/40",
    icon: Calculator,
    body: "TypeScript verifies subtotal + tax = total and calculates exact purchase age from receipt dates—blocking future dates and broken math.",
  },
  {
    code: "CP",
    title: "Custom B2B Rule Compiler",
    accent: "bg-purple-500/20 text-purple-300 border-purple-400/35",
    icon: Cpu,
    body: "Compiles any custom B2B policy added in Settings into cached deterministic predicates (window days, claim caps, proof gates).",
  },
  {
    code: "CT",
    title: "Grounded Citations & Memory",
    accent: "bg-orange-500/20 text-orange-300 border-orange-400/35",
    icon: Quote,
    body: "Surfaces verbatim proof quotes with regions and merges multi-turn follow-up proofs automatically when additional evidence is uploaded.",
  },
  {
    code: "TS",
    title: "Zero-Hallucination Verdicts",
    accent: "bg-emerald-500/20 text-emerald-300 border-emerald-400/35",
    icon: ShieldAlert,
    body: "Prompt injections and fake authority are isolated by XML guards; pure TypeScript outputs APPROVE, REJECT, REQUEST INFO, or ESCALATE.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen text-[#f5f5f7]">
      <TopNav />

      <main className="mx-auto max-w-7xl px-4 pt-14 pb-14 sm:px-6 lg:px-8 lg:pt-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* LEFT COLUMN: Creative Neon-Obsidian Hero + Modules Bento */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {/* Hero Poster Card */}
            <section className="studio-hero-card relative overflow-hidden rounded-3xl border border-white/10 p-7 sm:p-9">
              {/* Top speech-bubble badge inspired by reference */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-3.5 py-1 font-mono text-[10px] font-bold tracking-[0.14em] text-sky-300 uppercase">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Let&apos;s Verify Something Real!
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#d4ff00] uppercase">
                  <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
                  Proof-First · Zero Hardcoded Verdicts
                </span>
              </div>

              <div className="mt-6">
                <p className="font-mono text-xs font-semibold tracking-[0.18em] text-purple-300 uppercase">
                  Hey, Meet Your Policy Engine
                </p>
                <h1 className="font-display mt-2 text-5xl leading-[0.95] font-extrabold tracking-tight text-white uppercase sm:text-6xl">
                  CALIBRA
                  <span className="relative inline-block text-white">
                    SHIELD
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1.5 left-0 h-2 w-full -rotate-1 rounded-full bg-[#d4ff00]"
                    />
                  </span>
                </h1>
                <p className="mt-4 font-mono text-xs tracking-[0.14em] text-zinc-400 uppercase">
                  Pixel Forensics · Receipt Math · Custom B2B Compiler · TypeScript Verdicts
                </p>
              </div>

              <p className="mt-5 max-w-xl text-sm leading-relaxed text-zinc-300">
                CalibraShield checks every uploaded bill, written order, or
                invoice for AI generation, digital patching, broken arithmetic,
                and policy compliance before pure TypeScript rules produce an
                auditable final verdict.
              </p>

              {/* Signature Lime + Purple Outlined CTAs */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/assistant"
                  className="inline-flex items-center gap-2 rounded-full bg-[#d4ff00] px-6 py-3 text-xs font-extrabold tracking-wider text-[#0c0c10] uppercase shadow-[0_10px_28px_rgba(212,255,0,0.28)] transition-all hover:scale-[1.02] hover:bg-[#e1ff4d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4ff00]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Start AI Verification</span>
                </Link>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-2 rounded-full border border-[#8b5cf6]/60 bg-[#15151e]/80 px-5 py-3 text-xs font-bold tracking-wider text-white uppercase transition-all hover:border-[#d4ff00] hover:bg-[#7c3aed]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-400"
                >
                  <Settings2 className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
                  <span>B2B Policy Studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </section>

            {/* SKILLS-STYLE CAPABILITY ICON STRIP */}
            <section className="studio-card rounded-3xl border border-white/10 px-6 py-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
                <h2 className="font-display flex items-center gap-2 text-lg font-extrabold tracking-wide text-white uppercase">
                  <span className="h-2 w-2 rounded-full bg-[#d4ff00]" />
                  AI Intelligence Stack
                </h2>
                <span className="font-mono text-[10px] tracking-[0.16em] text-purple-300 uppercase">
                  5 DETERMINISTIC LAYERS
                </span>
              </div>

              <div className="mt-4 grid grid-cols-5 gap-2.5 text-center">
                {ENGINE_MODULES.map((mod) => (
                  <div
                    key={mod.code}
                    className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/8 bg-[#0e0e15] px-2 py-3 transition-all hover:-translate-y-0.5 hover:border-purple-400/50"
                  >
                    <span
                      className={`font-display flex h-10 w-10 items-center justify-center rounded-xl border text-sm font-extrabold ${mod.accent}`}
                    >
                      {mod.code}
                    </span>
                    <span className="line-clamp-1 font-mono text-[9px] font-semibold tracking-wider text-zinc-400 uppercase">
                      {mod.title.split(" ")[0]}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Detailed Capability Bento Cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {ENGINE_MODULES.map((mod, idx) => {
                const Icon = mod.icon;
                const isWide = idx === ENGINE_MODULES.length - 1;
                return (
                  <article
                    key={mod.code}
                    className={`studio-card group flex flex-col justify-between rounded-3xl border border-white/10 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#d4ff00]/45 ${
                      isWide ? "sm:col-span-2" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${mod.accent}`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-[11px] font-bold tracking-widest text-zinc-500 group-hover:text-[#d4ff00]">
                          0{idx + 1}
                        </span>
                      </div>
                      <h3 className="font-display mt-3.5 text-base font-bold tracking-wide text-white uppercase">
                        {mod.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                        {mod.body}
                      </p>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Footer Guarantee Strip */}
            <section className="studio-card rounded-2xl border border-white/10 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-300">
                <div className="flex items-center gap-2 font-medium">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#d4ff00]"
                    aria-hidden="true"
                  />
                  <span>
                    Proof authenticity verified first ·{" "}
                    <code className="rounded bg-white/8 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-purple-300">
                      simulated_action.executed = false
                    </code>
                  </span>
                </div>
                <Link
                  href="/assistant"
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-bold tracking-wider text-[#d4ff00] uppercase hover:underline"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Test Live Now →</span>
                </Link>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Continuous Smooth "OUR POLICIES" Film Strip */}
          <div className="lg:sticky lg:top-20 lg:col-span-5">
            <PolicyFilmReel />
          </div>
        </div>
      </main>
    </div>
  );
}

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileSearch,
  LockKeyhole,
  Scale,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PolicyFilmReel } from "@/components/home/PolicyFilmReel";
import { TopNav } from "@/components/layout/TopNav";

const CAPABILITIES = [
  {
    index: "01",
    title: "Isolated AI Extraction",
    icon: ShieldAlert,
    body: "Gemini & Groq extract structured claims inside XML-escaped isolation. Prompt injections, fake authority, and emotional pressure cannot alter policy rules.",
  },
  {
    index: "02",
    title: "Receipt & PDF Forensics",
    icon: FileSearch,
    body: "Inspects uploaded bills, invoices, written orders, and PDFs (PNG, JPEG, PDF) for OCR fields plus visual signs of AI generation or patched edits.",
  },
  {
    index: "03",
    title: "Cross-Check Verification",
    icon: Scale,
    body: "Compares extracted proof dates, order IDs, and totals side-by-side against authoritative backend transaction records to flag tampering immediately.",
  },
  {
    index: "04",
    title: "Deterministic Verdict Engine",
    icon: ShieldCheck,
    body: "The LLM never approves or rejects. Pure TypeScript rules produce auditable APPROVE, REJECT, REQUEST INFO, or ESCALATE decisions with zero hallucinated IDs.",
  },
  {
    index: "05",
    title: "B2B Policy Studio",
    icon: LockKeyhole,
    body: "Enterprise teams can customize or add policies in frontend preview right away; publishing to production backend rules requires the Owner Backend Key.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#e7e6e2] text-[#071e28]">
      <TopNav />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Editorial Portfolio-Deck Grid: Left Showcase (7 cols) + Right 35mm Policy Film Reel (5 cols) */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* LEFT COLUMN: Hero + Intro + Numbered 01-05 Capabilities Deck */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {/* Hero Petrol-Teal Poster Card */}
            <section className="petrol-card relative overflow-hidden rounded-2xl border border-[#4ca3bd]/25 p-7 text-[#f3f1ea] sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.18em] text-[#b4e7f4] uppercase">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Deterministic AI Policy Engine
                </span>
                <span className="font-mono text-[11px] tracking-[0.2em] text-[#9ac6d4] uppercase">
                  20/20 BENCHMARK · 0 FALSE APPROVALS
                </span>
              </div>

              <div className="mt-6">
                <h1 className="font-display text-5xl leading-[0.95] font-bold tracking-[0.06em] text-[#f3f1ea] uppercase sm:text-6xl">
                  CALIBRA
                  <span className="text-[#8ad4e7]">SHIELD</span>
                </h1>
                <p className="font-display mt-2 text-sm tracking-[0.26em] text-[#b7dbe6] uppercase">
                  EXTRACTION BY AI · DECISIONS BY DETERMINISTIC TYPESCRIPT
                </p>
              </div>

              <p className="mt-5 max-w-xl text-sm leading-relaxed text-[#dcebf0]/90">
                CalibraShield evaluates customer refund, warranty, duplicate-charge,
                and HR leave requests against verified company policies and uploaded
                proof documents (bills, invoices, written orders). Persuasion tactics
                never override facts—every verdict is reproducible, traceable, and
                strictly schema-verified.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/assistant"
                  className="inline-flex items-center gap-2 rounded-full bg-[#f3f1ea] px-5 py-2.5 text-xs font-bold tracking-wider text-[#071e28] uppercase shadow-sm transition-all hover:bg-white hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>Open AI Assistant</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/8 px-5 py-2.5 text-xs font-semibold tracking-wider text-[#f3f1ea] uppercase transition-colors hover:border-[#8ad4e7] hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8ad4e7]"
                >
                  <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Configure B2B Policies</span>
                </Link>
              </div>
            </section>

            {/* Content Index Strip (Inspired by Portfolio "CONTENT 01 02 03 04 05" Card) */}
            <section className="petrol-card-soft rounded-2xl border border-[#4ca3bd]/20 px-6 py-5 text-[#f3f1ea]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-3">
                <h2 className="font-display text-lg font-semibold tracking-[0.16em] text-[#f3f1ea] uppercase">
                  System Capabilities
                </h2>
                <span className="font-mono text-[10px] tracking-[0.18em] text-[#98c8d6] uppercase">
                  MODULAR ARCHITECTURE · 01 — 05
                </span>
              </div>

              <div className="mt-4 grid grid-cols-5 gap-2 text-center">
                {CAPABILITIES.map((cap) => (
                  <div
                    key={cap.index}
                    className="rounded-xl border border-white/10 bg-[#061c26]/55 px-2 py-2.5"
                  >
                    <span className="font-display block text-2xl font-bold tracking-wider text-[#f3f1ea]">
                      {cap.index}
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[9px] tracking-wider text-[#95c9d8] uppercase">
                      {cap.title.split(" ")[0]}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Detailed Capabilities Bento Cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {CAPABILITIES.map((cap, idx) => {
                const Icon = cap.icon;
                const isWide = idx === CAPABILITIES.length - 1;
                return (
                  <article
                    key={cap.index}
                    className={`petrol-card-soft flex flex-col justify-between rounded-2xl border border-[#4ca3bd]/20 p-5 text-[#f3f1ea] transition-transform hover:-translate-y-0.5 ${
                      isWide ? "sm:col-span-2" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-2xl font-bold tracking-wider text-[#8ad4e7]">
                          {cap.index}
                        </span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/8 text-[#c2ecf7]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>
                      <h3 className="font-display mt-3 text-lg font-semibold tracking-wider text-[#f3f1ea] uppercase">
                        {cap.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#cfe3ea]/90">
                        {cap.body}
                      </p>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Architecture Guarantee Bar */}
            <section className="rounded-2xl border border-[#0c3140]/15 bg-white/75 px-5 py-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#0b2e3d]">
                <div className="flex items-center gap-2 font-medium">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>
                    Every final decision outputs{" "}
                    <code className="rounded bg-[#0a2d3c]/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                      simulated_action.executed = false
                    </code>{" "}
                    with strict Zod provenance checks.
                  </span>
                </div>
                <Link
                  href="/assistant"
                  className="font-mono text-[11px] font-semibold tracking-wider text-[#0e3a4c] uppercase underline-offset-4 hover:underline"
                >
                  Try Live Now →
                </Link>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Continuously Moving 35mm Camera Film Strip of Policies */}
          <div className="lg:sticky lg:top-20 lg:col-span-5">
            <PolicyFilmReel />
          </div>
        </div>
      </main>
    </div>
  );
}

"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calculator,
  Cpu,
  FileCode2,
  FileSearch,
  Film,
  MessageSquareText,
  Quote,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PolicyAssistant } from "@/components/assistant/PolicyAssistant";
import { PolicyFilmReel } from "@/components/home/PolicyFilmReel";
import { PolicySettingsStudio } from "@/components/settings/PolicySettingsStudio";
import {
  AmbientCanvas,
  type StageTabId,
} from "@/components/stage/AmbientCanvas";
import { LivingAiOrb } from "@/components/stage/LivingAiOrb";
import {
  loadFrontendPolicies,
  POLICY_STORAGE_KEY,
} from "@/lib/client/policyStore";

type HealthState = "checking" | "operational" | "unreachable";
type OverviewSubView = "hero" | "policies" | "stack";

const TABS: ReadonlyArray<{
  id: StageTabId;
  index: string;
  label: string;
  shortLabel: string;
  path: string;
  icon: typeof Film;
}> = [
  {
    id: "overview",
    index: "01",
    label: "Overview",
    shortLabel: "Overview",
    path: "/",
    icon: Film,
  },
  {
    id: "assistant",
    index: "02",
    label: "AI Assistant",
    shortLabel: "Assistant",
    path: "/assistant",
    icon: MessageSquareText,
  },
  {
    id: "settings",
    index: "03",
    label: "B2B Settings",
    shortLabel: "Settings",
    path: "/settings",
    icon: Settings2,
  },
];

const AI_LAYERS = [
  {
    code: "01",
    title: "Pixel & Metadata Forensics",
    icon: FileSearch,
    accent: "text-sky-300 border-sky-400/35 bg-sky-500/15",
    desc: "Scans raw magic bytes, EXIF presence, JPEG DQT tables, entropy variance, and AI/editor tags before vision.",
  },
  {
    code: "02",
    title: "Deterministic Math & Dates",
    icon: Calculator,
    accent: "text-[#ff9b5e] border-[#ff7a2f]/40 bg-[#ff7a2f]/15",
    desc: "TypeScript verifies subtotal + tax = total and computes exact purchase age—catching broken math & future dates.",
  },
  {
    code: "03",
    title: "Custom B2B Rule Compiler",
    icon: Cpu,
    accent: "text-violet-300 border-violet-400/35 bg-violet-500/15",
    desc: "Compiles any custom policy edited in Settings into cached deterministic window, cap, and proof rules.",
  },
  {
    code: "04",
    title: "Citations & Turn Memory",
    icon: Quote,
    accent: "text-cyan-300 border-cyan-400/35 bg-cyan-500/15",
    desc: "Returns verbatim proof quotes with regions and merges multi-turn follow-up proofs automatically.",
  },
  {
    code: "05",
    title: "Zero-Hallucination Engine",
    icon: ShieldAlert,
    accent: "text-emerald-300 border-emerald-400/35 bg-emerald-500/15",
    desc: "Prompt injections & fake authority stay isolated; pure TypeScript outputs auditable verdicts.",
  },
] as const;

export interface CinematicStageProps {
  initialTab: StageTabId;
}

export function CinematicStage({ initialTab }: CinematicStageProps) {
  const [activeTab, setActiveTab] = useState<StageTabId>(initialTab);
  const [transitionKey, setTransitionKey] = useState(0);
  const [preselectedTopicId, setPreselectedTopicId] = useState<string | null>(
    null
  );
  const [overviewView, setOverviewView] = useState<OverviewSubView>("hero");
  const [desktopHeroMode, setDesktopHeroMode] = useState<"hero" | "stack">(
    "hero"
  );
  const [health, setHealth] = useState<HealthState>("checking");
  const [hasLocalOverrides, setHasLocalOverrides] = useState(false);

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });
        if (!res.ok) throw new Error("Unhealthy");
        const body = (await res.json()) as { status?: string };
        if (active) {
          setHealth(body.status === "ok" ? "operational" : "unreachable");
        }
      } catch {
        if (active) setHealth("unreachable");
      }
    };
    void checkHealth();

    const syncLocalFlag = () => {
      const policies = loadFrontendPolicies();
      if (active) {
        setHasLocalOverrides(
          policies.some((p) => p.isCustom || p.modifiedLocally)
        );
      }
    };
    syncLocalFlag();

    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === POLICY_STORAGE_KEY) syncLocalFlag();
    };
    const onPopState = () => {
      const p = window.location.pathname;
      const next: StageTabId = p.startsWith("/assistant")
        ? "assistant"
        : p.startsWith("/settings")
          ? "settings"
          : "overview";
      setActiveTab(next);
      setTransitionKey((k) => k + 1);
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("calibrashield:policies-updated", syncLocalFlag);
    window.addEventListener("popstate", onPopState);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("calibrashield:policies-updated", syncLocalFlag);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const switchTab = (nextTab: StageTabId, topicId?: string) => {
    if (topicId) {
      setPreselectedTopicId(topicId);
    }
    if (nextTab === activeTab && !topicId) return;
    setActiveTab(nextTab);
    setTransitionKey((k) => k + 1);
    if (typeof window !== "undefined") {
      const targetPath =
        nextTab === "overview"
          ? "/"
          : nextTab === "assistant"
            ? topicId
              ? `/assistant?topic=${encodeURIComponent(topicId)}`
              : "/assistant"
            : "/settings";
      window.history.pushState({ tab: nextTab }, "", targetPath);
    }
  };

  const tabAnimClass =
    activeTab === "overview"
      ? "animate-tab-overview"
      : activeTab === "assistant"
        ? "animate-tab-assistant"
        : "animate-tab-settings";

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#05070e] text-[#f5f6fa]">
      {/* Live Interactive Cosmic Waves & Stardust Canvas */}
      <AmbientCanvas activeTab={activeTab} />

      {/* Crazy Tab-Switch Energy Overlay (fires fresh on every tab change) */}
      {transitionKey > 0 && (
        <div
          key={`fx-${transitionKey}`}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
        >
          {activeTab === "settings" ? (
            <div className="animate-scanline h-28 w-full bg-gradient-to-b from-transparent via-cyan-400/40 to-transparent blur-sm" />
          ) : (
            <div
              className="animate-shockwave fixed top-1/2 left-1/2 h-[65vmax] w-[65vmax] rounded-full border-2"
              style={{
                borderColor:
                  activeTab === "assistant"
                    ? "rgba(167, 139, 250, 0.75)"
                    : "rgba(255, 122, 47, 0.75)",
                boxShadow:
                  activeTab === "assistant"
                    ? "0 0 80px rgba(56, 232, 255, 0.45), inset 0 0 60px rgba(167, 139, 250, 0.35)"
                    : "0 0 80px rgba(255, 122, 47, 0.45), inset 0 0 60px rgba(96, 165, 250, 0.35)",
              }}
            />
          )}
        </div>
      )}

      {/* TOP BAR (Brand + Floating Glass Pill Nav on PC + Status) */}
      <header className="relative z-30 shrink-0 px-4 pt-3 pb-2 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => switchTab("overview")}
            className="group flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff7a2f] via-[#a78bfa] to-[#38e8ff] text-white shadow-[0_6px_22px_rgba(167,139,250,0.45)] transition-transform group-hover:scale-105 sm:h-9 sm:w-9">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="leading-none">
              <span className="font-display block text-base font-extrabold tracking-tight text-white sm:text-lg">
                CALIBRASHIELD
              </span>
              <span className="hidden font-mono text-[9px] tracking-[0.18em] text-slate-400 uppercase sm:block">
                Deterministic Policy OS
              </span>
            </div>
          </button>

          {/* Desktop Center Floating Glass Navigation Pill */}
          <nav
            aria-label="Primary stage navigation"
            className="floating-pill-dock hidden items-center gap-1 rounded-full p-1.5 md:flex"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                    active
                      ? "bg-white text-[#05070e] shadow-[0_6px_22px_rgba(255,255,255,0.28)]"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] ${
                      active ? "text-violet-600" : "text-[#ff9b5e]"
                    }`}
                  >
                    {tab.index}
                  </span>
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Status Badges */}
          <div className="flex items-center gap-2">
            {hasLocalOverrides && (
              <button
                type="button"
                onClick={() => switchTab("settings")}
                className="hidden items-center gap-1.5 rounded-full border border-[#ff7a2f]/40 bg-[#ff7a2f]/15 px-2.5 py-1 font-mono text-[10px] font-bold text-[#ffb485] uppercase sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a2f]" />
                <span>Local Edit</span>
              </button>
            )}

            <span
              role="status"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold tracking-wide uppercase ${
                health === "operational"
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                  : health === "checking"
                    ? "border-white/15 bg-white/5 text-slate-300"
                    : "border-rose-400/40 bg-rose-500/15 text-rose-200"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health === "operational"
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                    : health === "checking"
                      ? "bg-amber-400"
                      : "bg-rose-400"
                }`}
              />
              <span>
                {health === "operational"
                  ? "API Live"
                  : health === "checking"
                    ? "Checking"
                    : "Offline"}
              </span>
            </span>

            <Link
              href="/prompts"
              className="hidden items-center gap-1 rounded-full border border-white/15 bg-white/6 px-3 py-1 font-mono text-[10px] font-bold tracking-wider text-slate-200 uppercase transition-colors hover:border-violet-400 hover:text-white sm:inline-flex"
            >
              <FileCode2 className="h-3 w-3" aria-hidden="true" />
              <span>PROMPTS</span>
            </Link>
          </div>
        </div>
      </header>

      {/* MAIN VIEWPORT STAGE (Non-scrolling outer frame; every tab opens with its own crazy animation!) */}
      <main className="relative z-20 min-h-0 flex-1 overflow-hidden px-3 pt-1 pb-20 sm:px-6 md:pb-5 lg:px-8">
        <div
          key={`${activeTab}-${transitionKey}`}
          className={`mx-auto h-full max-w-7xl ${tabAnimClass}`}
        >
          {/* ===============================================================
              TAB 01: OVERVIEW (Living AI Orb + Editorial Hero + Our Policies)
              =============================================================== */}
          {activeTab === "overview" && (
            <div className="flex h-full min-h-0 flex-col gap-3">
              {/* Mobile Compact Sub-View Switcher (Zero Vertical Scrolling on Phone!) */}
              <div className="flex shrink-0 items-center justify-center lg:hidden">
                <div className="inline-flex items-center gap-1 rounded-full border border-white/14 bg-black/45 p-1 backdrop-blur-xl">
                  {(
                    [
                      ["hero", "Orb & Stage"],
                      ["policies", "Our Policies"],
                      ["stack", "5 AI Layers"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setOverviewView(id)}
                      className={`rounded-full px-3.5 py-1 text-[11px] font-bold transition-all ${
                        overviewView === id
                          ? "bg-white text-[#05070e]"
                          : "text-slate-300"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Desktop Split Grid (7 cols Stage + 5 cols Our Policies) | Mobile Single Focused Pane */}
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
                {/* LEFT STAGE CARD: Living Orb Hero OR 5 AI Layers */}
                <section
                  className={`cosmic-glass relative flex min-h-0 flex-col justify-between overflow-hidden rounded-3xl border border-white/14 p-5 sm:p-7 lg:col-span-7 ${
                    overviewView === "policies" ? "hidden lg:flex" : "flex"
                  }`}
                >
                  {/* Top Bar inside Hero Card */}
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 font-mono text-[10px] font-bold tracking-[0.16em] text-violet-200 uppercase">
                      <Sparkles className="h-3 w-3 text-[#ff9b5e]" aria-hidden="true" />
                      Envision · Verify · Decide
                    </span>

                    {/* Desktop Toggle between Hero Orb & 5 AI Layers (Zero Scroll!) */}
                    <div className="hidden items-center gap-1 rounded-full border border-white/12 bg-black/35 p-0.5 lg:inline-flex">
                      <button
                        type="button"
                        onClick={() => setDesktopHeroMode("hero")}
                        className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase transition-colors ${
                          desktopHeroMode === "hero"
                            ? "bg-white text-[#05070e]"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        AI Orb
                      </button>
                      <button
                        type="button"
                        onClick={() => setDesktopHeroMode("stack")}
                        className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase transition-colors ${
                          desktopHeroMode === "stack"
                            ? "bg-white text-[#05070e]"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        5 AI Layers
                      </button>
                    </div>
                  </div>

                  {/* Center Stage: Either Living AI Orb Hero OR 5 AI Layers Grid */}
                  {(desktopHeroMode === "hero" && overviewView !== "stack") ||
                  overviewView === "hero" ? (
                    <div
                      key="hero-orb-stage"
                      className={`animate-tab-overview my-auto flex flex-col items-center justify-center py-2 text-center ${
                        desktopHeroMode === "stack" ? "lg:hidden" : ""
                      }`}
                    >
                      <LivingAiOrb
                        size="lg"
                        onClick={() => switchTab("assistant")}
                      />

                      <h1 className="mt-5 text-3xl leading-[1.06] tracking-tight text-white sm:text-5xl">
                        <span className="font-editorial italic text-violet-200">
                          Decisions that verify
                        </span>{" "}
                        <span className="font-display block font-extrabold uppercase">
                          Proof First.
                        </span>
                      </h1>

                      <p className="mt-3 max-w-lg text-xs leading-relaxed text-slate-300 sm:text-sm">
                        Tap the orb or open the AI Assistant. Every bill,
                        invoice, or written order undergoes pixel, math &amp;
                        AI-patch forensics before pure TypeScript rules issue a
                        verdict.
                      </p>

                      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => switchTab("assistant")}
                          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold tracking-wider text-[#05070e] uppercase shadow-[0_10px_30px_rgba(255,255,255,0.22)] transition-transform hover:scale-105"
                        >
                          <span>Launch AI Assistant</span>
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => switchTab("settings")}
                          className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/8 px-5 py-2.5 text-xs font-bold tracking-wider text-white uppercase transition-colors hover:border-violet-400 hover:bg-violet-500/20"
                        >
                          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>B2B Settings</span>
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* 5 AI Layers View (visible on desktop when toggled or mobile "5 AI Layers") */}
                  <div
                    key="ai-stack-stage"
                    className={`animate-tab-settings stage-scroll my-auto min-h-0 flex-1 overflow-y-auto py-3 ${
                      overviewView === "stack"
                        ? "block lg:hidden"
                        : desktopHeroMode === "stack"
                          ? "hidden lg:block"
                          : "hidden"
                    }`}
                  >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {AI_LAYERS.map((layer, idx) => {
                        const Icon = layer.icon;
                        return (
                          <div
                            key={layer.code}
                            className={`rounded-2xl border border-white/10 bg-black/35 p-3.5 transition-colors hover:border-violet-400/50 ${
                              idx === AI_LAYERS.length - 1 ? "sm:col-span-2" : ""
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border ${layer.accent}`}
                              >
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <span className="font-mono text-[10px] font-bold text-slate-500">
                                LAYER {layer.code}
                              </span>
                            </div>
                            <h3 className="font-display mt-2.5 text-sm font-bold text-white uppercase">
                              {layer.title}
                            </h3>
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                              {layer.desc}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Telemetry Metrics Strip (Video 1 floating KPI style) */}
                  <div className="grid shrink-0 grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center sm:text-left">
                    <div>
                      <span className="font-display block text-lg font-extrabold text-white sm:text-xl">
                        20/20
                      </span>
                      <span className="font-mono text-[9px] tracking-wider text-slate-400 uppercase">
                        Benchmark Score
                      </span>
                    </div>
                    <div>
                      <span className="font-display block text-lg font-extrabold text-[#ff9b5e] sm:text-xl">
                        0%
                      </span>
                      <span className="font-mono text-[9px] tracking-wider text-slate-400 uppercase">
                        False Approvals
                      </span>
                    </div>
                    <div>
                      <span className="font-display block text-lg font-extrabold text-violet-300 sm:text-xl">
                        100%
                      </span>
                      <span className="font-mono text-[9px] tracking-wider text-slate-400 uppercase">
                        Proof-Verified
                      </span>
                    </div>
                  </div>
                </section>

                {/* RIGHT PANEL: Continuously Moving "OUR POLICIES" Film Strip */}
                <div
                  className={`min-h-0 lg:col-span-5 ${
                    overviewView === "policies" ? "block h-full" : "hidden lg:block lg:h-full"
                  }`}
                >
                  <PolicyFilmReel
                    fillHeight
                    onSelectPolicy={(policyId) =>
                      switchTab("assistant", policyId)
                    }
                    onOpenSettings={() => switchTab("settings")}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ===============================================================
              TAB 02: AI ASSISTANT (Iridescent Orb Portal Warp!)
              =============================================================== */}
          {activeTab === "assistant" && (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center font-mono text-xs text-slate-400">
                  Initializing AI Verification Stage...
                </div>
              }
            >
              <PolicyAssistant
                stageMode
                preselectedTopicId={preselectedTopicId}
                onOpenSettings={() => switchTab("settings")}
              />
            </Suspense>
          )}

          {/* ===============================================================
              TAB 03: B2B SETTINGS (Cyber-Vault Split Shutter!)
              =============================================================== */}
          {activeTab === "settings" && (
            <PolicySettingsStudio
              stageMode
              onOpenOverview={() => switchTab("overview")}
            />
          )}
        </div>
      </main>

      {/* MOBILE BOTTOM FLOATING GLASS TAB DOCK (Thumb-Friendly Phone Navigation!) */}
      <nav
        aria-label="Mobile stage navigation"
        className="floating-pill-dock fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full p-1.5 md:hidden"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-all ${
                active
                  ? "bg-white text-[#05070e] shadow-[0_4px_16px_rgba(255,255,255,0.25)]"
                  : "text-slate-300"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

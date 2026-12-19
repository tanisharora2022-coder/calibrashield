"use client";

import { Suspense, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Calculator,
  Cpu,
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
  getDefaultManagedPolicies,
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
  icon: typeof Film;
}> = [
  {
    id: "overview",
    index: "01",
    label: "Overview",
    shortLabel: "Overview",
    icon: Film,
  },
  {
    id: "assistant",
    index: "02",
    label: "AI Assistant",
    shortLabel: "Assistant",
    icon: MessageSquareText,
  },
  {
    id: "settings",
    index: "03",
    label: "Settings",
    shortLabel: "Settings",
    icon: Settings2,
  },
];

const AI_LAYERS = [
  {
    code: "01",
    title: "Document & Pixel Forensics",
    icon: FileSearch,
    accent: "text-sky-700 bg-sky-50 border-sky-200/80",
    desc: "Scans magic headers, EXIF/PDF producers (Word, Docs, Photoshop, iLovePDF), JPEG DQT tables, entropy variance, and AI-generation artifacts.",
  },
  {
    code: "02",
    title: "Deterministic Math & Dates",
    icon: Calculator,
    accent: "text-amber-700 bg-amber-50 border-amber-200/80",
    desc: "Verifies subtotal + tax = total and computes exact elapsed days from receipt dates—flagging broken math and impossible future dates.",
  },
  {
    code: "03",
    title: "Custom Policy Compiler",
    icon: Cpu,
    accent: "text-violet-700 bg-violet-50 border-violet-200/80",
    desc: "Compiles any custom B2B policy added in Settings into cached deterministic window limits, claim caps, and proof checks.",
  },
  {
    code: "04",
    title: "Citations & Multi-Turn Memory",
    icon: Quote,
    accent: "text-indigo-700 bg-indigo-50 border-indigo-200/80",
    desc: "Extracts verbatim proof quotes with regions and carries verified proofs across follow-up turns automatically.",
  },
  {
    code: "05",
    title: "Deterministic Verdict Engine",
    icon: ShieldAlert,
    accent: "text-emerald-700 bg-emerald-50 border-emerald-200/80",
    desc: "Isolates prompt injections and persuasion tactics—our zero-trust rule engine delivers transparent, tamper-proof verdicts every time.",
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
  const [policyCount, setPolicyCount] = useState<number>(
    () => getDefaultManagedPolicies().length
  );
  const [hasCustomRules, setHasCustomRules] = useState(false);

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

    const syncPoliciesMeta = () => {
      const policies = loadFrontendPolicies();
      if (active) {
        setPolicyCount(policies.length);
        setHasCustomRules(
          policies.some((p) => p.isCustom || p.modifiedLocally)
        );
      }
    };
    syncPoliciesMeta();

    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === POLICY_STORAGE_KEY) syncPoliciesMeta();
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
    window.addEventListener("calibrashield:policies-updated", syncPoliciesMeta);
    window.addEventListener("popstate", onPopState);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(
        "calibrashield:policies-updated",
        syncPoliciesMeta
      );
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
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#ebf1ff] text-[#14192e]">
      <AmbientCanvas activeTab={activeTab} />

      {/* Crisp Tab-Switch Transition Accent */}
      {transitionKey > 0 && (
        <div
          key={`fx-${transitionKey}`}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
        >
          {activeTab === "settings" ? (
            <div className="animate-scanline h-20 w-full bg-gradient-to-b from-transparent via-indigo-400/35 to-transparent" />
          ) : (
            <div
              className="animate-shockwave fixed top-1/2 left-1/2 h-[60vmax] w-[60vmax] rounded-full border-2"
              style={{
                borderColor:
                  activeTab === "assistant"
                    ? "rgba(99, 102, 241, 0.52)"
                    : "rgba(56, 189, 248, 0.52)",
              }}
            />
          )}
        </div>
      )}

      {/* TOP BAR */}
      <header className="relative z-30 shrink-0 px-4 pt-3.5 pb-2.5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => switchTab("overview")}
            className="group flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-500 to-sky-400 text-white shadow-[0_6px_18px_rgba(99,102,241,0.32)] transition-transform group-hover:scale-105">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="font-display block text-base font-extrabold text-[#14192e] sm:text-lg">
                CalibraShield
              </span>
              <span className="hidden font-mono text-[10px] tracking-[0.12em] text-[#5c6788] uppercase sm:block">
                Policy Decision Engine
              </span>
            </div>
          </button>

          {/* Desktop Center Floating Navigation Pill */}
          <nav
            aria-label="Primary stage navigation"
            className="floating-pill-dock hidden items-center gap-1 rounded-full p-1 md:flex"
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
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 ${
                    active
                      ? "bg-[#14192e] text-white shadow-[0_6px_18px_rgba(20,25,46,0.2)]"
                      : "text-[#4a5578] hover:bg-indigo-50 hover:text-[#14192e]"
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] ${
                      active ? "text-indigo-300" : "text-indigo-500"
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

          {/* Right Live Status Badges */}
          <div className="flex items-center gap-2">
            {hasCustomRules && (
              <button
                type="button"
                onClick={() => switchTab("settings")}
                className="hidden items-center gap-1.5 rounded-full border border-indigo-200 bg-white/90 px-2.5 py-1 font-mono text-[10px] font-semibold text-indigo-700 sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                <span>Custom Rules</span>
              </button>
            )}

            <span
              role="status"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-semibold tracking-wide uppercase ${
                health === "operational"
                  ? "border-emerald-200 bg-emerald-50/95 text-emerald-800"
                  : health === "checking"
                    ? "border-slate-200 bg-white/85 text-slate-600"
                    : "border-rose-200 bg-rose-50/95 text-rose-800"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health === "operational"
                    ? "bg-emerald-500"
                    : health === "checking"
                      ? "bg-amber-500"
                      : "bg-rose-500"
                }`}
              />
              <span>
                {health === "operational"
                  ? "System Live"
                  : health === "checking"
                    ? "Checking"
                    : "Offline"}
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* MAIN VIEWPORT STAGE */}
      <main className="relative z-20 min-h-0 flex-1 overflow-hidden px-3 pt-1 pb-20 sm:px-6 md:pb-5 lg:px-8">
        <div
          key={`${activeTab}-${transitionKey}`}
          className={`mx-auto h-full max-w-6xl ${tabAnimClass}`}
        >
          {/* TAB 01: SINGLE UNIFIED OVERVIEW PANEL */}
          {activeTab === "overview" && (
            <div className="flex h-full min-h-0 flex-col gap-2.5">
              {/* Mobile Sub-View Switcher */}
              <div className="flex shrink-0 items-center justify-center lg:hidden">
                <div className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-white/90 p-1 shadow-xs">
                  {(
                    [
                      ["hero", "Overview"],
                      ["policies", "Our Policies"],
                      ["stack", "How It Works"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setOverviewView(id)}
                      className={`rounded-full px-3.5 py-1 text-[11px] font-semibold transition-all ${
                        overviewView === id
                          ? "bg-[#14192e] text-white"
                          : "text-[#4a5578]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Unified Single Pearl Panel */}
              <div className="pearl-stage-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border border-white/95 lg:flex-row">
                {/* LEFT MAIN AREA (~70%) */}
                <section
                  className={`relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden p-5 sm:p-8 ${
                    overviewView === "policies" ? "hidden lg:flex" : "flex"
                  }`}
                >
                  {/* Top Bar Inside Panel */}
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/90 px-3 py-1 font-mono text-[11px] font-semibold tracking-wide text-indigo-700 shadow-2xs">
                      <Sparkles
                        className="h-3.5 w-3.5 text-indigo-500"
                        aria-hidden="true"
                      />
                      Proof-First Policy Intelligence
                    </span>

                    <div className="hidden items-center gap-1 rounded-full border border-indigo-200/70 bg-white/85 p-0.5 lg:inline-flex">
                      <button
                        type="button"
                        onClick={() => setDesktopHeroMode("hero")}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                          desktopHeroMode === "hero"
                            ? "bg-[#14192e] text-white"
                            : "text-[#4a5578] hover:text-[#14192e]"
                        }`}
                      >
                        Overview
                      </button>
                      <button
                        type="button"
                        onClick={() => setDesktopHeroMode("stack")}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                          desktopHeroMode === "stack"
                            ? "bg-[#14192e] text-white"
                            : "text-[#4a5578] hover:text-[#14192e]"
                        }`}
                      >
                        How It Works
                      </button>
                    </div>
                  </div>

                  {/* Center Hero Orb Stage */}
                  {(desktopHeroMode === "hero" && overviewView !== "stack") ||
                  overviewView === "hero" ? (
                    <div
                      key="hero-orb-stage"
                      className={`animate-card-pop my-auto flex flex-col items-center justify-center py-2 text-center ${
                        desktopHeroMode === "stack" ? "lg:hidden" : ""
                      }`}
                    >
                      <LivingAiOrb
                        size="lg"
                        onClick={() => switchTab("assistant")}
                      />

                      <h1 className="mt-6 text-3xl leading-[1.08] text-[#14192e] sm:text-5xl">
                        <span className="font-editorial italic font-normal text-indigo-600">
                          Decisions that verify
                        </span>{" "}
                        <span className="font-display animate-gradient-text mt-1 block bg-gradient-to-r from-[#14192e] via-indigo-700 to-sky-600 bg-clip-text font-extrabold text-transparent">
                          Proof First.
                        </span>
                      </h1>

                      <p className="mt-3.5 max-w-md text-sm leading-relaxed text-[#4a5578]">
                        Tap the orb or start verifying. Every bill, invoice, or
                        written order passes through pixel, math &amp; tamper
                        forensics before our zero-trust policy engine seals the
                        verdict.
                      </p>

                      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => switchTab("assistant")}
                          className="inline-flex items-center gap-2 rounded-full bg-[#14192e] px-6 py-2.5 text-xs font-bold tracking-wide text-white shadow-[0_12px_28px_-8px_rgba(20,25,46,0.42)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700"
                        >
                          <span>Start Verification</span>
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => switchTab("settings")}
                          className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/95 px-5 py-2.5 text-xs font-bold tracking-wide text-[#14192e] transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-white"
                        >
                          <Settings2
                            className="h-3.5 w-3.5 text-indigo-600"
                            aria-hidden="true"
                          />
                          <span>Manage Policies</span>
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* 5 Verification Layers View */}
                  <div
                    key="ai-stack-stage"
                    className={`animate-card-pop stage-scroll my-auto min-h-0 flex-1 overflow-y-auto py-4 ${
                      overviewView === "stack"
                        ? "block lg:hidden"
                        : desktopHeroMode === "stack"
                          ? "hidden lg:block"
                          : "hidden"
                    }`}
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {AI_LAYERS.map((layer, idx) => {
                        const Icon = layer.icon;
                        return (
                          <div
                            key={layer.code}
                            style={{ animationDelay: `${idx * 55}ms` }}
                            className={`animate-card-pop pearl-card rounded-2xl border border-indigo-950/6 p-4 transition-transform duration-200 hover:-translate-y-0.5 ${
                              idx === AI_LAYERS.length - 1 ? "sm:col-span-2" : ""
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border ${layer.accent}`}
                              >
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <span className="font-mono text-[10px] font-semibold text-slate-400">
                                LAYER {layer.code}
                              </span>
                            </div>
                            <h3 className="font-display mt-2.5 text-sm font-bold text-[#14192e]">
                              {layer.title}
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-[#4a5578]">
                              {layer.desc}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Clean Product Metrics Strip */}
                  <div className="grid shrink-0 grid-cols-3 gap-3 border-t border-indigo-950/8 pt-3.5 text-center sm:text-left">
                    <div>
                      <span className="font-display block text-lg font-extrabold text-[#14192e] sm:text-xl">
                        {policyCount}
                      </span>
                      <span className="font-mono text-[10px] tracking-wide text-[#5c6788] uppercase">
                        Active Policies
                      </span>
                    </div>
                    <div>
                      <span className="font-display block text-lg font-extrabold text-indigo-600 sm:text-xl">
                        5 Layers
                      </span>
                      <span className="font-mono text-[10px] tracking-wide text-[#5c6788] uppercase">
                        Forensic Checks
                      </span>
                    </div>
                    <div>
                      <span className="font-display block text-lg font-extrabold text-sky-600 sm:text-xl">
                        100%
                      </span>
                      <span className="font-mono text-[10px] tracking-wide text-[#5c6788] uppercase">
                        Proof-Verified
                      </span>
                    </div>
                  </div>
                </section>

                {/* RIGHT NARROW OUTLINE-FREE POLICY STREAM */}
                <div
                  className={`min-h-0 bg-gradient-to-b from-indigo-50/45 via-white/35 to-violet-50/45 lg:w-[290px] lg:shrink-0 lg:border-l lg:border-indigo-950/6 xl:w-[315px] ${
                    overviewView === "policies"
                      ? "block h-full"
                      : "hidden lg:block lg:h-full"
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

          {/* TAB 02: AI ASSISTANT */}
          {activeTab === "assistant" && (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center font-mono text-xs text-[#5c6788]">
                  Loading AI Assistant...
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

          {/* TAB 03: B2B SETTINGS */}
          {activeTab === "settings" && (
            <PolicySettingsStudio
              stageMode
              onOpenOverview={() => switchTab("overview")}
            />
          )}
        </div>
      </main>

      {/* MOBILE BOTTOM FLOATING DOCK */}
      <nav
        aria-label="Mobile stage navigation"
        className="floating-pill-dock fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full p-1 md:hidden"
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
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? "bg-[#14192e] text-white shadow-sm"
                  : "text-[#4a5578]"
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

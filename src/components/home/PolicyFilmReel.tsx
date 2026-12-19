"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Film, Pause, Play, Sparkles } from "lucide-react";
import {
  getDefaultManagedPolicies,
  loadFrontendPolicies,
  POLICY_STORAGE_KEY,
  type ManagedPolicy,
} from "@/lib/client/policyStore";

export interface PolicyFilmReelProps {
  onSelectPolicy?: (policyId: string) => void;
  onOpenSettings?: () => void;
  fillHeight?: boolean;
}

function FilmStripSegment({
  policies,
  duplicate,
  onSelectPolicy,
}: {
  policies: ManagedPolicy[];
  duplicate: boolean;
  onSelectPolicy?: (policyId: string) => void;
}) {
  return (
    <div
      aria-hidden={duplicate ? "true" : undefined}
      className="relative flex flex-col gap-3.5 px-8 pb-3.5 sm:px-9"
    >
      {/* Synchronized Moving Sprocket Perforation Rails */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex w-6 justify-center border-r border-white/10 bg-[#05070e]/90 sm:w-7"
      >
        <div className="film-sprocket-rail h-full w-3 opacity-80 sm:w-3.5" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 flex w-6 justify-center border-l border-white/10 bg-[#05070e]/90 sm:w-7"
      >
        <div className="film-sprocket-rail h-full w-3 opacity-80 sm:w-3.5" />
      </div>

      {policies.map((policy, idx) => {
        const frameCode = `${String(idx + 1).padStart(2, "0")}A`;
        const cardInner = (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[#a78bfa]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-violet-200 uppercase ring-1 ring-violet-400/35">
                    {policy.topicLabel}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    v{policy.version}
                  </span>
                  {(policy.isCustom || policy.modifiedLocally) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 font-mono text-[9px] font-bold text-amber-300 uppercase">
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                      Frontend Edit
                    </span>
                  )}
                </div>
                <h3 className="font-display mt-2 text-sm leading-snug font-bold tracking-wide text-white uppercase sm:text-base">
                  {policy.name}
                </h3>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-violet-200 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-white group-hover:text-[#05070e]">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>

            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300/85">
              {policy.content}
            </p>

            <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[10px] text-slate-400">
              <span className="truncate">{policy.domain}</span>
              <span className="shrink-0 font-semibold text-[#ff9b5e] group-hover:underline">
                Verify →
              </span>
            </div>
          </>
        );

        const cardClass =
          "cosmic-glass group block w-full rounded-2xl border border-white/12 p-3.5 text-left transition-all duration-300 hover:border-violet-400/60 hover:shadow-[0_0_26px_rgba(167,139,250,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400";

        return (
          <div key={`${policy.id}-${duplicate ? "dup" : "orig"}`}>
            <div className="mb-1 flex items-center justify-between px-1 font-mono text-[9px] tracking-[0.18em] text-[#ff9b5e]/85 uppercase">
              <span>▸ {frameCode} · ACTIVE</span>
              <span className="text-violet-300/80">{policy.id}</span>
            </div>

            {onSelectPolicy ? (
              <button
                type="button"
                tabIndex={duplicate ? -1 : 0}
                onClick={() => onSelectPolicy(policy.id)}
                className={cardClass}
              >
                {cardInner}
              </button>
            ) : (
              <Link
                href={`/assistant?topic=${encodeURIComponent(policy.id)}`}
                tabIndex={duplicate ? -1 : 0}
                className={cardClass}
              >
                {cardInner}
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function PolicyFilmReel({
  onSelectPolicy,
  onOpenSettings,
  fillHeight = false,
}: PolicyFilmReelProps) {
  const [policies, setPolicies] = useState<ManagedPolicy[]>(() =>
    getDefaultManagedPolicies()
  );
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const hydrate = () => {
      setPolicies(loadFrontendPolicies());
    };
    hydrate();

    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === POLICY_STORAGE_KEY) hydrate();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("calibrashield:policies-updated", hydrate);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("calibrashield:policies-updated", hydrate);
    };
  }, []);

  return (
    <section
      aria-label="Our Policies Live Feed"
      className={`cosmic-glass flex flex-col overflow-hidden rounded-3xl border border-white/14 text-white ${
        fillHeight ? "h-full min-h-0" : ""
      }`}
    >
      {/* Header cleanly reads "OUR POLICIES" */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-black/30 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff7a2f] to-[#a78bfa] text-white shadow-[0_4px_16px_rgba(167,139,250,0.4)]">
            <Film className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm font-extrabold tracking-wide text-white uppercase sm:text-base">
              Our Policies
            </h2>
            <p className="font-mono text-[10px] tracking-wider text-slate-400 uppercase">
              {policies.length} Active · Hover Pause · Tap to Verify
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? "Resume policies reel" : "Pause policies reel"}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/6 px-3 py-1 font-mono text-[10px] font-bold tracking-wider text-slate-200 uppercase transition-colors hover:border-violet-400 hover:text-white"
        >
          {paused ? (
            <>
              <Play className="h-3 w-3" aria-hidden="true" />
              <span>Play</span>
            </>
          ) : (
            <>
              <Pause className="h-3 w-3" aria-hidden="true" />
              <span>Pause</span>
            </>
          )}
        </button>
      </div>

      {/* Silky-Smooth Vertical Policy Strip Viewport */}
      <div
        className={`film-reel-viewport relative overflow-hidden bg-[#05070e]/75 ${
          fillHeight ? "min-h-0 flex-1" : "h-[600px]"
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-14 bg-gradient-to-b from-[#05070e] via-[#05070e]/80 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-14 bg-gradient-to-t from-[#05070e] via-[#05070e]/80 to-transparent"
        />

        <div
          className="film-reel-track"
          style={{
            animationPlayState: paused ? "paused" : undefined,
          }}
        >
          <FilmStripSegment
            policies={policies}
            duplicate={false}
            onSelectPolicy={onSelectPolicy}
          />
          <FilmStripSegment
            policies={policies}
            duplicate={true}
            onSelectPolicy={onSelectPolicy}
          />
        </div>
      </div>

      {/* Footer Strip */}
      <div className="flex shrink-0 items-center justify-between border-t border-white/10 bg-black/30 px-4 py-2.5 font-mono text-[10px] text-slate-400 sm:px-5">
        <span>SYNCED WITH B2B STUDIO</span>
        {onOpenSettings ? (
          <button
            type="button"
            onClick={onOpenSettings}
            className="font-bold text-violet-300 underline-offset-4 hover:text-white hover:underline"
          >
            Customize →
          </button>
        ) : (
          <Link
            href="/settings"
            className="font-bold text-violet-300 underline-offset-4 hover:text-white hover:underline"
          >
            Customize →
          </Link>
        )}
      </div>
    </section>
  );
}

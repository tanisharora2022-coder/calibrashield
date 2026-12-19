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

function FilmStripSegment({
  policies,
  duplicate,
}: {
  policies: ManagedPolicy[];
  duplicate: boolean;
}) {
  return (
    <div
      aria-hidden={duplicate ? "true" : undefined}
      className="relative flex flex-col gap-4 px-9 pb-4"
    >
      {/* Moving Left & Right 35mm Sprocket Perforations synced 1:1 with the film strip */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex w-7 justify-center border-r border-white/10 bg-[#05080b]"
      >
        <div className="film-sprocket-rail h-full w-3.5 opacity-85" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 flex w-7 justify-center border-l border-white/10 bg-[#05080b]"
      >
        <div className="film-sprocket-rail h-full w-3.5 opacity-85" />
      </div>

      {policies.map((policy, idx) => {
        const frameCode = `${String(idx + 1).padStart(2, "0")}A`;
        return (
          <div key={`${policy.id}-${duplicate ? "dup" : "orig"}`}>
            {/* Vintage Kodak-Style Amber Edge Markings */}
            <div className="mb-1.5 flex items-center justify-between px-1 font-mono text-[9px] tracking-[0.2em] text-amber-400/85 uppercase">
              <span>▸ {frameCode} · CALIBRASHIELD 400</span>
              <span>{policy.id}</span>
            </div>

            {/* Policy Film Frame */}
            <Link
              href={`/assistant?topic=${encodeURIComponent(policy.id)}`}
              tabIndex={duplicate ? -1 : 0}
              className="petrol-card group block rounded-xl border border-[#5ec1da]/30 p-4 transition-all duration-300 hover:border-[#9ee4f5] hover:shadow-[0_0_24px_rgba(94,193,218,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8fd4e6]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-[#8fd4e6]/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#a8e2f0] uppercase ring-1 ring-[#8fd4e6]/25">
                      {policy.topicLabel}
                    </span>
                    <span className="font-mono text-[10px] text-[#9ec4d1]">
                      v{policy.version}
                    </span>
                    {(policy.isCustom || policy.modifiedLocally) && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-400/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300 uppercase">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        Frontend Edit
                      </span>
                    )}
                  </div>
                  <h3 className="font-display mt-2 text-lg leading-tight font-semibold tracking-wide text-[#f3f1ea] uppercase">
                    {policy.name}
                  </h3>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#a8e2f0] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-white/15">
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#d4e6ec]/90">
                {policy.content}
              </p>

              {policy.governingRulesSummary.length > 0 && (
                <ul className="mt-2.5 space-y-1 border-t border-white/10 pt-2">
                  {policy.governingRulesSummary.slice(0, 2).map((rule, rIdx) => (
                    <li
                      key={rIdx}
                      className="flex items-start gap-1.5 text-[11px] text-[#b4d6e0]"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#6cc0d6]" />
                      <span className="line-clamp-1">{rule}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[10px] text-[#8ab7c6]">
                <span>{policy.domain}</span>
                <span className="text-[#a8e2f0] group-hover:underline">
                  Verify in Assistant →
                </span>
              </div>
            </Link>
          </div>
        );
      })}
    </div>
  );
}

export function PolicyFilmReel() {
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
      aria-label="Live Policy 35mm Film Reel"
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#5ec1da]/25 bg-[#05080b] text-[#f3f1ea] shadow-[0_26px_60px_-18px_rgba(0,0,0,0.85)]"
    >
      {/* Film Canister Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#081218] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#164a5e] text-[#8fd4e6] ring-1 ring-[#8fd4e6]/30">
            <Film className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-semibold tracking-[0.14em] text-[#f3f1ea] uppercase">
              35mm Live Policy Reel
            </p>
            <p className="font-mono text-[10px] tracking-wider text-[#8bb6c4] uppercase">
              {policies.length} Active Frames · Hover to Pause · Click to Verify
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? "Resume policy film reel" : "Pause policy film reel"}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider text-[#d9e8ed] uppercase transition-colors hover:border-[#6cc0d6]/60 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6cc0d6]"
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

      {/* Smooth Continuous 35mm Celluloid Viewport */}
      <div className="film-reel-viewport relative h-[660px] overflow-hidden bg-[#06090c]">
        {/* Soft vignette top & bottom exposure masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-[#06090c] via-[#06090c]/85 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-[#06090c] via-[#06090c]/85 to-transparent"
        />

        {/* Identical Twin Segments for Seamless 60fps Loop (0% -> -50%) */}
        <div
          className="film-reel-track"
          style={{
            animationPlayState: paused ? "paused" : undefined,
          }}
        >
          <FilmStripSegment policies={policies} duplicate={false} />
          <FilmStripSegment policies={policies} duplicate={true} />
        </div>
      </div>

      {/* Film Footer Strip */}
      <div className="flex items-center justify-between border-t border-white/10 bg-[#081218] px-4 py-2.5 font-mono text-[10px] text-[#8bb6c4]">
        <span>SYNCED WITH B2B POLICY STUDIO</span>
        <Link
          href="/settings"
          className="text-[#8fd4e6] underline-offset-4 hover:underline"
        >
          Customize Policies →
        </Link>
      </div>
    </section>
  );
}

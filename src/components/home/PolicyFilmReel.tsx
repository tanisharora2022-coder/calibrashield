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
      {/* Synchronized Moving Left & Right Sprocket Perforations */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex w-7 justify-center border-r border-white/8 bg-[#09090d]"
      >
        <div className="film-sprocket-rail h-full w-3.5 opacity-85" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 flex w-7 justify-center border-l border-white/8 bg-[#09090d]"
      >
        <div className="film-sprocket-rail h-full w-3.5 opacity-85" />
      </div>

      {policies.map((policy, idx) => {
        const frameCode = `${String(idx + 1).padStart(2, "0")}A`;
        return (
          <div key={`${policy.id}-${duplicate ? "dup" : "orig"}`}>
            {/* Subtle Film Frame Edge Index */}
            <div className="mb-1.5 flex items-center justify-between px-1 font-mono text-[9px] tracking-[0.18em] text-[#d4ff00]/80 uppercase">
              <span>▸ {frameCode} · ACTIVE POLICY</span>
              <span className="text-purple-300/80">{policy.id}</span>
            </div>

            {/* Policy Frame Card */}
            <Link
              href={`/assistant?topic=${encodeURIComponent(policy.id)}`}
              tabIndex={duplicate ? -1 : 0}
              className="studio-card group block rounded-2xl border border-white/10 p-4 transition-all duration-300 hover:border-[#d4ff00]/65 hover:shadow-[0_0_24px_rgba(212,255,0,0.14)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4ff00]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#7c3aed]/25 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-purple-200 uppercase ring-1 ring-purple-400/35">
                      {policy.topicLabel}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      v{policy.version}
                    </span>
                    {(policy.isCustom || policy.modifiedLocally) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#d4ff00]/15 px-2 py-0.5 font-mono text-[9px] font-bold text-[#d4ff00] uppercase">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        Frontend Edit
                      </span>
                    )}
                  </div>
                  <h3 className="font-display mt-2.5 text-base leading-snug font-bold tracking-wide text-white uppercase">
                    {policy.name}
                  </h3>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/5 text-[#d4ff00] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-[#d4ff00] group-hover:text-[#0c0c10]">
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-zinc-400">
                {policy.content}
              </p>

              {policy.governingRulesSummary.length > 0 && (
                <ul className="mt-2.5 space-y-1 border-t border-white/8 pt-2">
                  {policy.governingRulesSummary.slice(0, 2).map((rule, rIdx) => (
                    <li
                      key={rIdx}
                      className="flex items-start gap-1.5 text-[11px] text-zinc-300"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#d4ff00]" />
                      <span className="line-clamp-1">{rule}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-2.5 flex items-center justify-between border-t border-white/8 pt-2 font-mono text-[10px] text-zinc-400">
                <span>{policy.domain}</span>
                <span className="font-semibold text-[#d4ff00] group-hover:underline">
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
      aria-label="Our Policies Live Feed"
      className="flex h-full flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#0b0b10] text-white shadow-[0_26px_64px_-18px_rgba(0,0,0,0.88)]"
    >
      {/* Header cleanly reads "OUR POLICIES" */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#12121a] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7c3aed] text-white shadow-[0_4px_14px_rgba(124,58,237,0.45)]">
            <Film className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-base font-extrabold tracking-wide text-white uppercase">
              Our Policies
            </h2>
            <p className="font-mono text-[10px] tracking-wider text-zinc-400 uppercase">
              {policies.length} Active Policies · Hover to Pause · Click to Verify
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? "Resume policies reel" : "Pause policies reel"}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[10px] font-bold tracking-wider text-zinc-200 uppercase transition-colors hover:border-[#d4ff00] hover:text-[#d4ff00] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4ff00]"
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
      <div className="film-reel-viewport relative h-[660px] overflow-hidden bg-[#0a0a0f]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 bg-gradient-to-b from-[#0a0a0f] via-[#0a0a0f]/85 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/85 to-transparent"
        />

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

      {/* Footer Strip */}
      <div className="flex items-center justify-between border-t border-white/10 bg-[#12121a] px-5 py-3 font-mono text-[10px] text-zinc-400">
        <span>SYNCED WITH B2B SETTINGS</span>
        <Link
          href="/settings"
          className="font-bold text-[#d4ff00] underline-offset-4 hover:underline"
        >
          Customize Policies →
        </Link>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Pause, Play, Sparkles } from "lucide-react";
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

function PolicyTrackSegment({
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
      className="flex flex-col gap-2.5 px-3 pb-2.5"
    >
      {policies.map((policy, idx) => {
        const frameCode = String(idx + 1).padStart(2, "0");
        const cardInner = (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[9px] font-bold text-indigo-400">
                    {frameCode}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider text-indigo-700 uppercase">
                    {policy.topicLabel}
                  </span>
                  {(policy.isCustom || policy.modifiedLocally) && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 font-mono text-[8px] font-bold text-amber-700 uppercase">
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                      Edit
                    </span>
                  )}
                </div>
                <h3 className="font-display mt-1.5 line-clamp-2 text-xs leading-snug font-bold tracking-tight text-[#14192e]">
                  {policy.name}
                </h3>
              </div>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-indigo-600 group-hover:text-white">
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </div>

            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#525f82]">
              {policy.content}
            </p>

            <div className="mt-2 flex items-center justify-between font-mono text-[9px] text-slate-400">
              <span className="truncate">{policy.id}</span>
              <span className="shrink-0 font-bold text-indigo-600 group-hover:underline">
                Verify →
              </span>
            </div>
          </>
        );

        const cardClass =
          "pearl-card group block w-full rounded-2xl border border-indigo-950/6 p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/50 hover:shadow-[0_10px_24px_-10px_rgba(99,102,241,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500";

        return (
          <div key={`${policy.id}-${duplicate ? "dup" : "orig"}`}>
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

/**
 * Seamless, outline-free narrow vertical "OUR POLICIES" track designed to live
 * cleanly inside the right edge of the unified Overview panel.
 */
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
      aria-label="Our Policies Live Stream"
      className={`flex flex-col overflow-hidden ${
        fillHeight ? "h-full min-h-0" : ""
      }`}
    >
      {/* Borderless Minimal Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3.5 pt-4 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-indigo-500" />
          <h2 className="font-display text-xs font-extrabold tracking-[0.12em] text-[#14192e] uppercase">
            Our Policies
          </h2>
          <span className="rounded-full bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[9px] font-bold text-indigo-700">
            {policies.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? "Resume policies stream" : "Pause policies stream"}
          className="inline-flex items-center gap-1 rounded-full bg-indigo-950/5 px-2.5 py-1 font-mono text-[9px] font-bold tracking-wider text-[#3e4a6d] uppercase transition-colors hover:bg-indigo-100 hover:text-indigo-700"
        >
          {paused ? (
            <>
              <Play className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Play</span>
            </>
          ) : (
            <>
              <Pause className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Pause</span>
            </>
          )}
        </button>
      </div>

      {/* Outline-Free Moving Vertical Policy Track */}
      <div
        className={`film-reel-viewport relative overflow-hidden ${
          fillHeight ? "min-h-0 flex-1" : "h-[540px]"
        }`}
      >
        {/* Soft pearl fade masks top & bottom so cards float smoothly in/out */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-10 bg-gradient-to-b from-[#f6f8ff] via-[#f6f8ff]/80 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-10 bg-gradient-to-t from-[#f4f2ff] via-[#f4f2ff]/80 to-transparent"
        />

        <div
          className="film-reel-track"
          style={{
            animationPlayState: paused ? "paused" : undefined,
          }}
        >
          <PolicyTrackSegment
            policies={policies}
            duplicate={false}
            onSelectPolicy={onSelectPolicy}
          />
          <PolicyTrackSegment
            policies={policies}
            duplicate={true}
            onSelectPolicy={onSelectPolicy}
          />
        </div>
      </div>

      {/* Subtle Footer Link */}
      <div className="flex shrink-0 items-center justify-between px-3.5 py-2.5 font-mono text-[9px] text-slate-400">
        <span>HOVER TO PAUSE</span>
        {onOpenSettings ? (
          <button
            type="button"
            onClick={onOpenSettings}
            className="font-bold text-indigo-600 hover:underline"
          >
            Edit Policies →
          </button>
        ) : (
          <Link
            href="/settings"
            className="font-bold text-indigo-600 hover:underline"
          >
            Edit Policies →
          </Link>
        )}
      </div>
    </section>
  );
}

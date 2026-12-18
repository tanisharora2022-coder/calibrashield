"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";

type ApiHealthState = "checking" | "operational" | "unreachable";

export interface HeaderProps {
  benchmarkCount: number;
  advancedMode: boolean;
  onToggleAdvancedMode: (next: boolean) => void;
}

export function Header({
  benchmarkCount,
  advancedMode,
  onToggleAdvancedMode,
}: HeaderProps) {
  const [health, setHealth] = useState<ApiHealthState>("checking");
  const [serviceVersion, setServiceVersion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);

    async function checkHealth() {
      try {
        const res = await fetch("/api/health", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) {
          if (active) setHealth("unreachable");
          return;
        }
        const data = (await res.json()) as {
          status?: string;
          version?: string;
        };
        if (active) {
          if (data.status === "ok") {
            setHealth("operational");
            setServiceVersion(data.version ?? null);
          } else {
            setHealth("unreachable");
          }
        }
      } catch {
        if (active) setHealth("unreachable");
      } finally {
        clearTimeout(timer);
      }
    }

    void checkHealth();

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const healthPill =
    health === "operational"
      ? {
          label: serviceVersion ? `API Live · v${serviceVersion}` : "API Live",
          tone: "emerald" as const,
          pulse: false,
        }
      : health === "checking"
        ? {
            label: "Checking API…",
            tone: "amber" as const,
            pulse: true,
          }
        : {
            label: "API Offline",
            tone: "rose" as const,
            pulse: false,
          };

  return (
    <header className="sticky top-0 z-30 border-b border-purple-200/60 bg-[#f1f1f5]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a
          href="#top"
          className="flex min-w-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700"
        >
          <span className="aura-cta flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-[0_0_16px_rgba(192,38,211,0.35)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-zinc-950">
              CalibraShield
            </span>
            <span className="block truncate text-[11px] text-zinc-500">
              Policy Decision Intelligence
            </span>
          </div>
        </a>

        <nav
          aria-label="Workspace controls and status"
          className="flex flex-wrap items-center gap-2"
        >
          <StatusPill
            label={healthPill.label}
            tone={healthPill.tone}
            pulse={healthPill.pulse}
            ariaLabel={`API health status: ${healthPill.label}`}
          />

          <div
            role="group"
            aria-label="Interface complexity mode"
            className="inline-flex rounded-full border border-zinc-200 bg-zinc-100/80 p-0.5"
          >
            <button
              type="button"
              onClick={() => onToggleAdvancedMode(false)}
              aria-pressed={!advancedMode}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                !advancedMode
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              Simple
            </button>
            <button
              type="button"
              onClick={() => onToggleAdvancedMode(true)}
              aria-pressed={advancedMode}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                advancedMode
                  ? "bg-white text-zinc-950 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>Advanced</span>
            </button>
          </div>

          <Link
            href="/prompts"
            title={`${benchmarkCount} built-in scenarios · View prompt governance`}
            className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-medium text-zinc-600 transition-colors hover:border-zinc-400 hover:text-zinc-950"
          >
            <BookOpen className="h-3 w-3" aria-hidden="true" />
            <span>PROMPTS.md</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}

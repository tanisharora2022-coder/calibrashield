"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ExternalLink, ShieldCheck } from "lucide-react";
import { StatusPill } from "@/components/ui/StatusPill";

type ApiHealthState = "checking" | "operational" | "unreachable";

export interface HeaderProps {
  benchmarkCount: number;
}

const GITHUB_URL =
  process.env.NEXT_PUBLIC_GITHUB_URL || "https://github.com/calibrashield";

export function Header({ benchmarkCount }: HeaderProps) {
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
          label: serviceVersion
            ? `API Operational · v${serviceVersion}`
            : "API Operational",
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
            label: "API Unreachable",
            tone: "rose" as const,
            pulse: false,
          };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-sky-400">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-semibold tracking-tight text-slate-50 sm:text-base">
                CalibraShield
              </h1>
              <span className="hidden rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:inline-block">
                Deterministic Engine
              </span>
            </div>
            <p className="truncate text-xs text-slate-400">
              Policy Decision Intelligence
            </p>
          </div>
        </div>

        <nav
          aria-label="System status and documentation"
          className="flex flex-wrap items-center gap-2"
        >
          <StatusPill
            label={healthPill.label}
            tone={healthPill.tone}
            pulse={healthPill.pulse}
            ariaLabel={`API health status: ${healthPill.label}`}
          />
          <StatusPill
            label={`Benchmarks · ${benchmarkCount} Scenarios`}
            tone="sky"
            dot={false}
            ariaLabel={`${benchmarkCount} benchmark scenarios loaded`}
          />

          <div className="hidden h-4 w-px bg-slate-800 sm:block" aria-hidden="true" />

          <Link
            href="/prompts"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <BookOpen className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>PROMPTS.md</span>
          </Link>

          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <span>GitHub</span>
            <ExternalLink className="h-3 w-3 text-slate-400" aria-hidden="true" />
          </a>
        </nav>
      </div>
    </header>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ExternalLink, ShieldCheck } from "lucide-react";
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
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
        {/* Left Brand Wordmark */}
        <a
          href="#top"
          className="flex min-w-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-900 bg-zinc-950 text-white">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-zinc-950 sm:text-base">
              CalibraShield
            </span>
            <span className="block truncate text-[11px] text-zinc-500">
              Policy Decision Intelligence
            </span>
          </div>
        </a>

        {/* Center Editorial Links + Live Status */}
        <nav
          aria-label="System status and navigation"
          className="flex flex-wrap items-center gap-2 sm:gap-3"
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

          <Link
            href="/prompts"
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>PROMPTS.md</span>
          </Link>

          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            <span>GitHub</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>

          {/* Signature Editorial Pill Outline CTA */}
          <a
            href="#workbench"
            className="hidden items-center gap-2 rounded-full border border-zinc-900 bg-white px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-950 transition-colors hover:bg-zinc-950 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 md:inline-flex"
          >
            <span>Open Workbench</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </nav>
      </div>
    </header>
  );
}

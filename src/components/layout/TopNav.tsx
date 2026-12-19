"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileCode2,
  Film,
  MessageSquareText,
  Settings2,
  ShieldCheck,
} from "lucide-react";
import {
  loadFrontendPolicies,
  POLICY_STORAGE_KEY,
} from "@/lib/client/policyStore";

type HealthState = "checking" | "operational" | "unreachable";

const NAV_ITEMS = [
  { href: "/", index: "01", label: "Overview", icon: Film },
  { href: "/assistant", index: "02", label: "AI Assistant", icon: MessageSquareText },
  { href: "/settings", index: "03", label: "B2B Settings", icon: Settings2 },
] as const;

export function TopNav() {
  const pathname = usePathname();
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
      const overridden = policies.some((p) => p.isCustom || p.modifiedLocally);
      if (active) setHasLocalOverrides(overridden);
    };
    syncLocalFlag();

    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === POLICY_STORAGE_KEY) syncLocalFlag();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("calibrashield:policies-updated", syncLocalFlag);

    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("calibrashield:policies-updated", syncLocalFlag);
    };
  }, []);

  return (
    <>
      {/* Top Studio Header Bar */}
      <header className="relative z-30 border-b border-[#7ecee4]/12 bg-[#041017]/60 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="group flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7ecee4]"
          >
            <span className="petrol-card-soft flex h-9 w-9 items-center justify-center rounded-xl border border-[#7ecee4]/25 text-[#8fd4e6] transition-transform group-hover:scale-105">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="leading-none">
              <span className="font-display block text-lg font-bold tracking-[0.12em] text-[#f3f1ea] uppercase">
                CalibraShield
              </span>
              <span className="block font-mono text-[10px] tracking-[0.16em] text-[#84bfd1] uppercase">
                Policy Intelligence
              </span>
            </div>
          </Link>

          {/* Spacer on desktop so center area stays clear for the floating pill */}
          <div className="hidden lg:block lg:w-[340px]" aria-hidden="true" />

          <div className="flex items-center gap-2">
            {hasLocalOverrides && (
              <Link
                href="/settings"
                title="Frontend B2B policy overrides active in this browser"
                className="hidden items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wide text-amber-200 uppercase sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                <span>Local Preview</span>
              </Link>
            )}

            <span
              role="status"
              aria-label={
                health === "operational"
                  ? "API operational"
                  : health === "checking"
                    ? "Checking API status"
                    : "API unreachable"
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wide uppercase ${
                health === "operational"
                  ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                  : health === "checking"
                    ? "border-[#7ecee4]/20 bg-white/5 text-[#a9d1de]"
                    : "border-rose-400/35 bg-rose-500/15 text-rose-200"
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
                    : "API Offline"}
              </span>
            </span>

            <Link
              href="/prompts"
              className="hidden items-center gap-1 rounded-full border border-[#7ecee4]/25 bg-white/6 px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#d4ecf3] uppercase transition-colors hover:border-[#8fd4e6] hover:bg-white/12 md:inline-flex"
            >
              <FileCode2 className="h-3 w-3" aria-hidden="true" />
              <span>PROMPTS</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Fixed Floating Navigation Pill — stays floating gracefully while scrolling every page */}
      <nav
        aria-label="Primary navigation"
        className="floating-nav-pill fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full p-1.5 transition-all"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8fd4e6] ${
                active
                  ? "bg-gradient-to-r from-[#23718a] to-[#164e62] text-[#f3f1ea] shadow-[0_4px_16px_rgba(35,113,138,0.5)] ring-1 ring-[#8fd4e6]/40"
                  : "text-[#b6dae5]/85 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span
                className={`font-mono text-[10px] ${
                  active ? "text-[#a9ebfa]" : "text-[#71a9ba]"
                }`}
              >
                {item.index}
              </span>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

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
    <header className="sticky top-0 z-40 border-b border-[#0c3140]/12 bg-[#e7e6e2]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e3a4c]"
        >
          <span className="petrol-card-soft flex h-9 w-9 items-center justify-center rounded-xl text-[#f3f1ea] transition-transform group-hover:scale-105">
            <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="leading-none">
            <span className="font-display block text-lg font-bold tracking-[0.1em] text-[#071e28] uppercase">
              CalibraShield
            </span>
            <span className="block font-mono text-[10px] tracking-[0.14em] text-[#17485b] uppercase">
              Policy Intelligence
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-1 rounded-full border border-[#0c3140]/15 bg-white/75 p-1 shadow-xs"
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
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0e3a4c] ${
                  active
                    ? "bg-[#0a2d3c] text-[#f3f1ea] shadow-xs"
                    : "text-[#0d3343]/80 hover:bg-[#0a2d3c]/8 hover:text-[#071e28]"
                }`}
              >
                <span
                  className={`font-mono text-[10px] ${
                    active ? "text-[#7cc7dc]" : "text-[#1d5b70]/70"
                  }`}
                >
                  {item.index}
                </span>
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {hasLocalOverrides && (
            <Link
              href="/settings"
              title="Frontend B2B policy overrides active in this browser"
              className="hidden items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-100/80 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wide text-amber-950 uppercase sm:inline-flex"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
              <span>Local Policy Preview</span>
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
                ? "border-emerald-700/25 bg-emerald-50/90 text-emerald-900"
                : health === "checking"
                  ? "border-[#0c3140]/15 bg-white/70 text-[#0d3343]/70"
                  : "border-rose-700/25 bg-rose-50/90 text-rose-900"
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
                ? "API Live"
                : health === "checking"
                  ? "Checking"
                  : "API Offline"}
            </span>
          </span>

          <Link
            href="/prompts"
            className="hidden items-center gap-1 rounded-full border border-[#0c3140]/18 bg-white/75 px-3 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#0a2d3c] uppercase transition-colors hover:border-[#0a2d3c] hover:bg-white md:inline-flex"
          >
            <FileCode2 className="h-3 w-3" aria-hidden="true" />
            <span>PROMPTS</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

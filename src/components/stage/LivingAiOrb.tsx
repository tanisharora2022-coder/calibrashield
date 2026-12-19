"use client";

import { useEffect, useRef, useState } from "react";

export interface LivingAiOrbProps {
  onClick?: () => void;
  size?: "sm" | "lg";
  label?: string;
}

/**
 * Interactive Iridescent Glass AI Companion Orb (inspired by Video 2).
 * Eyes smoothly track pointer movement, blink naturally, and smile (^ ^) on hover/tap.
 */
export function LivingAiOrb({
  onClick,
  size = "lg",
  label = "Launch CalibraShield AI Assistant",
}: LivingAiOrbProps) {
  const orbRef = useRef<HTMLButtonElement | null>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const el = orbRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 260));
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 260));
      setLook({ x: dx * 9, y: dy * 7 });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const dim =
    size === "lg"
      ? "h-36 w-36 sm:h-44 sm:w-44 lg:h-52 lg:w-52"
      : "h-14 w-14";

  return (
    <div className="relative inline-flex items-center justify-center select-none">
      {/* Ambient iridescent floor halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgba(167,139,250,0.42)_0%,rgba(56,232,255,0.2)_45%,transparent_72%)] blur-2xl"
      />

      {/* Orbiting tiny translucent glass bubbles */}
      {size === "lg" && (
        <>
          <span
            aria-hidden="true"
            className="animate-orb-bubble pointer-events-none absolute -top-2 -right-3 h-7 w-7 rounded-full border border-white/35 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.7),rgba(167,139,250,0.22)_60%,rgba(56,232,255,0.1))] backdrop-blur-md"
          />
          <span
            aria-hidden="true"
            style={{ animationDelay: "1.6s" }}
            className="animate-orb-bubble pointer-events-none absolute bottom-1 -left-4 h-5 w-5 rounded-full border border-white/30 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.65),rgba(255,122,47,0.22)_65%,transparent)] backdrop-blur-md"
          />
        </>
      )}

      {/* Main Translucent Iridescent Glass Sphere */}
      <button
        ref={orbRef}
        type="button"
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-label={label}
        className={`animate-orb-float group relative flex cursor-pointer items-center justify-center rounded-full border border-white/40 transition-transform duration-300 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a78bfa] ${dim}`}
        style={{
          background:
            "radial-gradient(circle at 30% 24%, rgba(255,255,255,0.92) 0%, rgba(219,234,254,0.62) 22%, rgba(167,139,250,0.48) 54%, rgba(56,232,255,0.3) 78%, rgba(255,122,47,0.25) 100%)",
          boxShadow:
            "0 24px 60px -12px rgba(124, 58, 237, 0.55), inset -12px -18px 34px rgba(79, 70, 229, 0.45), inset 10px 12px 26px rgba(255, 255, 255, 0.78)",
        }}
      >
        {/* Inner specular crescent */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3 left-4 h-8 w-14 -rotate-25 rounded-full bg-white/55 blur-md"
        />

        {/* Expressive Eyes Face */}
        <div
          style={{
            transform: `translate3d(${look.x}px, ${look.y}px, 0)`,
          }}
          className="relative flex flex-col items-center justify-center transition-transform duration-150 ease-out"
        >
          {hovered ? (
            /* Happy curved ^ ^ eyes when hovered */
            <div className="flex items-center gap-5">
              <svg
                width={size === "lg" ? 26 : 12}
                height={size === "lg" ? 18 : 9}
                viewBox="0 0 26 18"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 14C6 5 20 5 23 14"
                  stroke="white"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                width={size === "lg" ? 26 : 12}
                height={size === "lg" ? 18 : 9}
                viewBox="0 0 26 18"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 14C6 5 20 5 23 14"
                  stroke="white"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          ) : (
            /* Sleek glowing pill eyes | | that blink naturally */
            <div className="animate-orb-blink flex items-center gap-5">
              <span
                className={`block rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.95)] ${
                  size === "lg" ? "h-8 w-2.5" : "h-3.5 w-1"
                }`}
              />
              <span
                className={`block rounded-full bg-white shadow-[0_0_14px_rgba(255,255,255,0.95)] ${
                  size === "lg" ? "h-8 w-2.5" : "h-3.5 w-1"
                }`}
              />
            </div>
          )}

          {size === "lg" && (
            <span
              className={`mt-2.5 block rounded-full bg-white/85 transition-all duration-200 ${
                hovered ? "h-2 w-4" : "h-1.5 w-1.5 opacity-70"
              }`}
            />
          )}
        </div>
      </button>
    </div>
  );
}

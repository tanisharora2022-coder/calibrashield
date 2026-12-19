"use client";

import { useEffect, useRef, useState } from "react";

export interface LivingAiOrbProps {
  onClick?: () => void;
  size?: "sm" | "lg";
  label?: string;
}

/**
 * Interactive Iridescent Glass AI Companion Orb (Video 2 light-pearl aesthetic).
 * Lightweight transform-only animations + pulsing sonar rings + cursor-tracking eyes.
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
    let rafPending = false;
    let lastX = 0;
    let lastY = 0;

    const update = () => {
      rafPending = false;
      const el = orbRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-1, Math.min(1, (lastX - cx) / 280));
      const dy = Math.max(-1, Math.min(1, (lastY - cy) / 280));
      setLook({ x: dx * 9, y: dy * 7 });
    };

    const onMove = (e: PointerEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const dim =
    size === "lg"
      ? "h-36 w-36 sm:h-44 sm:w-44 lg:h-48 lg:w-48"
      : "h-14 w-14";

  return (
    <div className="relative inline-flex items-center justify-center select-none">
      {/* Lightweight Pulsing Iridescent Sonar Rings (more animation, near-zero CPU!) */}
      {size === "lg" && (
        <>
          <span
            aria-hidden="true"
            className="animate-orb-ring pointer-events-none absolute inset-0 rounded-full border-2 border-indigo-400/35"
          />
          <span
            aria-hidden="true"
            style={{ animationDelay: "1.7s" }}
            className="animate-orb-ring pointer-events-none absolute inset-0 rounded-full border-2 border-sky-400/35"
          />
        </>
      )}

      {/* Soft Iridescent Floor Shadow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-5 h-7 w-32 rounded-full opacity-50"
        style={{
          background:
            "radial-gradient(ellipse, rgba(99, 102, 241, 0.42) 0%, transparent 72%)",
        }}
      />

      {/* Orbiting Floating Glass Bubbles */}
      {size === "lg" && (
        <>
          <span
            aria-hidden="true"
            className="animate-orb-bubble pointer-events-none absolute -top-2 -right-4 h-8 w-8 rounded-full border border-white/85 shadow-sm"
            style={{
              background:
                "radial-gradient(circle at 30% 28%, rgba(255,255,255,0.95) 0%, rgba(165,180,252,0.5) 60%, rgba(125,211,252,0.35) 100%)",
            }}
          />
          <span
            aria-hidden="true"
            style={{
              animationDelay: "1.5s",
              background:
                "radial-gradient(circle at 30% 28%, rgba(255,255,255,0.95) 0%, rgba(196,181,253,0.55) 65%, rgba(244,114,182,0.25) 100%)",
            }}
            className="animate-orb-bubble pointer-events-none absolute bottom-2 -left-5 h-6 w-6 rounded-full border border-white/85 shadow-sm"
          />
          <span
            aria-hidden="true"
            style={{
              animationDelay: "2.8s",
              background:
                "radial-gradient(circle at 30% 28%, rgba(255,255,255,0.95) 0%, rgba(125,211,252,0.55) 70%, transparent 100%)",
            }}
            className="animate-orb-bubble pointer-events-none absolute top-7 -left-7 h-3.5 w-3.5 rounded-full border border-white/80"
          />
        </>
      )}

      {/* Main Translucent Iridescent Pearl-Glass Sphere */}
      <button
        ref={orbRef}
        type="button"
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-label={label}
        className={`animate-orb-float group relative flex cursor-pointer items-center justify-center rounded-full border-2 border-white/85 transition-transform duration-300 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500 ${dim}`}
        style={{
          background:
            "radial-gradient(circle at 30% 24%, rgba(255,255,255,0.98) 0%, rgba(224,234,255,0.88) 26%, rgba(165,180,252,0.78) 58%, rgba(139,92,246,0.68) 84%, rgba(56,189,248,0.62) 100%)",
          boxShadow:
            "0 22px 48px -14px rgba(99, 102, 241, 0.42), inset -10px -16px 28px rgba(99, 102, 241, 0.35), inset 10px 10px 22px rgba(255, 255, 255, 0.92)",
        }}
      >
        {/* Crisp Specular Highlight */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 left-5 h-7 w-12 -rotate-25 rounded-full bg-white/75"
        />

        {/* Expressive Eyes Face */}
        <div
          style={{
            transform: `translate3d(${look.x}px, ${look.y}px, 0)`,
          }}
          className="relative flex flex-col items-center justify-center transition-transform duration-150 ease-out"
        >
          {hovered ? (
            <div className="flex items-center gap-5">
              <svg
                width={size === "lg" ? 24 : 12}
                height={size === "lg" ? 16 : 9}
                viewBox="0 0 26 18"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 14C6 5 20 5 23 14"
                  stroke="#ffffff"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </svg>
              <svg
                width={size === "lg" ? 24 : 12}
                height={size === "lg" ? 16 : 9}
                viewBox="0 0 26 18"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 14C6 5 20 5 23 14"
                  stroke="#ffffff"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          ) : (
            <div className="animate-orb-blink flex items-center gap-5">
              <span
                className={`block rounded-full bg-white shadow-[0_2px_10px_rgba(79,70,229,0.35)] ${
                  size === "lg" ? "h-8 w-2.5" : "h-3.5 w-1"
                }`}
              />
              <span
                className={`block rounded-full bg-white shadow-[0_2px_10px_rgba(79,70,229,0.35)] ${
                  size === "lg" ? "h-8 w-2.5" : "h-3.5 w-1"
                }`}
              />
            </div>
          )}

          {size === "lg" && (
            <span
              className={`mt-2.5 block rounded-full bg-white/90 transition-all duration-200 ${
                hovered ? "h-2 w-4" : "h-1.5 w-1.5 opacity-80"
              }`}
            />
          )}
        </div>
      </button>
    </div>
  );
}

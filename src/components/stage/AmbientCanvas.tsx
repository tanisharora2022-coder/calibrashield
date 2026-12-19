"use client";

export type StageTabId = "overview" | "assistant" | "settings";

interface AmbientCanvasProps {
  activeTab: StageTabId;
}

/**
 * Ultra-lightweight pure-CSS GPU ambient background (zero JS canvas loop!).
 * Runs smoothly at 60fps even on older PCs and low-end mobile devices while
 * delivering Video 2's luminous iridescent sky-pearl light studio atmosphere.
 */
export function AmbientCanvas({ activeTab }: AmbientCanvasProps) {
  const palette =
    activeTab === "overview"
      ? {
          bg: "from-[#e8f0ff] via-[#f2f4ff] to-[#f7edff]",
          orbA: "rgba(129, 140, 248, 0.34)",
          orbB: "rgba(56, 189, 248, 0.28)",
          orbC: "rgba(192, 132, 252, 0.26)",
        }
      : activeTab === "assistant"
        ? {
            bg: "from-[#edf4ff] via-[#efeaff] to-[#e6f7ff]",
            orbA: "rgba(139, 92, 246, 0.3)",
            orbB: "rgba(14, 165, 233, 0.26)",
            orbC: "rgba(99, 102, 241, 0.24)",
          }
        : {
            bg: "from-[#eef2ff] via-[#f6f1ff] to-[#fff1ec]",
            orbA: "rgba(99, 102, 241, 0.28)",
            orbB: "rgba(251, 146, 60, 0.2)",
            orbC: "rgba(167, 139, 250, 0.26)",
          };

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-br transition-colors duration-700 ${palette.bg}`}
    >
      {/* Lightweight GPU-drifting pastel aurora clouds (radial-gradient, no expensive CSS blur filters!) */}
      <div
        className="animate-cloud-a absolute -top-32 -left-24 h-[520px] w-[520px] rounded-full"
        style={{
          background: `radial-gradient(circle, ${palette.orbA} 0%, transparent 68%)`,
        }}
      />
      <div
        className="animate-cloud-b absolute -right-24 -bottom-28 h-[560px] w-[560px] rounded-full"
        style={{
          background: `radial-gradient(circle, ${palette.orbB} 0%, transparent 70%)`,
        }}
      />
      <div
        className="animate-cloud-a absolute top-1/3 left-1/2 h-[460px] w-[460px] -translate-x-1/2 rounded-full"
        style={{
          animationDelay: "3s",
          background: `radial-gradient(circle, ${palette.orbC} 0%, transparent 72%)`,
        }}
      />

      {/* Crisp lightweight SVG horizon silk waves (inspired by Video 2's luminous pastel sky horizon) */}
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-[36vh] w-full opacity-55"
      >
        <defs>
          <linearGradient id="silkWave1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#a5b4fc" stopOpacity="0.25" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.3" />
          </linearGradient>
          <linearGradient id="silkWave2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#e0e7ff" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        <path
          fill="url(#silkWave1)"
          d="M0,192 C280,120 520,260 840,180 C1120,110 1300,190 1440,160 L1440,320 L0,320 Z"
        />
        <path
          fill="url(#silkWave2)"
          d="M0,240 C360,180 640,280 980,210 C1220,165 1350,220 1440,200 L1440,320 L0,320 Z"
        />
      </svg>
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";

export type StageTabId = "overview" | "assistant" | "settings";

interface AmbientCanvasProps {
  activeTab: StageTabId;
}

interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
}

const TAB_PALETTES: Record<
  StageTabId,
  {
    primary: [number, number, number];
    secondary: [number, number, number];
    glow: [number, number, number];
  }
> = {
  overview: {
    primary: [255, 122, 47], // Radiant amber wave (Video 1)
    secondary: [96, 165, 250], // Cosmic cobalt stardust (Video 1)
    glow: [167, 139, 250], // Ethereal violet-iris (Video 2)
  },
  assistant: {
    primary: [167, 139, 250], // Iridescent violet orb aura (Video 2)
    secondary: [56, 232, 255], // Luminous cyan glass (Video 2)
    glow: [129, 140, 248],
  },
  settings: {
    primary: [56, 189, 248], // Vault cobalt laser (Video 1)
    secondary: [255, 122, 47], // Warm ember horizon (Video 1)
    glow: [139, 92, 246],
  },
};

export function AmbientCanvas({ activeTab }: AmbientCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tabRef = useRef<StageTabId>(activeTab);
  const pointerRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    tabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const isMobile = width < 768;
    const particleCount = isMobile ? 42 : 85;
    const particles: StarParticle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 1.8 + 0.5,
      alpha: Math.random() * 0.65 + 0.2,
      phase: Math.random() * Math.PI * 2,
    }));

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = {
        x: e.clientX / Math.max(1, width),
        y: e.clientY / Math.max(1, height),
      };
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", resize);

    let tick = 0;
    const render = () => {
      tick += 0.012;
      const palette = TAB_PALETTES[tabRef.current];
      const [pr, pg, pb] = palette.primary;
      const [sr, sg, sb] = palette.secondary;
      const [gr, gg, gb] = palette.glow;
      const px = pointerRef.current.x;
      const py = pointerRef.current.y;

      // Deep cosmos base
      ctx.fillStyle = "#05070e";
      ctx.fillRect(0, 0, width, height);

      // Ambient radial nebula blooms reacting gently to pointer
      const g1 = ctx.createRadialGradient(
        width * (0.18 + px * 0.12),
        height * (0.18 + py * 0.1),
        0,
        width * 0.25,
        height * 0.25,
        Math.max(width, height) * 0.65
      );
      g1.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, 0.22)`);
      g1.addColorStop(0.5, `rgba(${gr}, ${gg}, ${gb}, 0.08)`);
      g1.addColorStop(1, "rgba(5, 7, 14, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(
        width * (0.82 - px * 0.1),
        height * (0.78 - py * 0.1),
        0,
        width * 0.78,
        height * 0.75,
        Math.max(width, height) * 0.6
      );
      g2.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0.2)`);
      g2.addColorStop(1, "rgba(5, 7, 14, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Flowing Luminous Wave Ribbons (Video 1 amber/cobalt ribbon aesthetic)
      const waveLines = isMobile ? 4 : 7;
      for (let w = 0; w < waveLines; w += 1) {
        ctx.beginPath();
        const yBase = height * (0.58 + w * 0.038);
        const amp = (isMobile ? 22 : 42) + w * 6;
        for (let x = 0; x <= width; x += isMobile ? 24 : 16) {
          const norm = x / width;
          const y =
            yBase +
            Math.sin(norm * 4.5 + tick * (1.1 + w * 0.12) + w) * amp * Math.sin(norm * Math.PI) +
            (py - 0.5) * 32;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const grad = ctx.createLinearGradient(0, yBase, width, yBase);
        grad.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, 0)`);
        grad.addColorStop(0.32, `rgba(${pr}, ${pg}, ${pb}, ${0.22 - w * 0.022})`);
        grad.addColorStop(0.68, `rgba(${sr}, ${sg}, ${sb}, ${0.2 - w * 0.02})`);
        grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // Subtle Orbital Wireframe Ring behind stage (Video 1 architecture)
      ctx.save();
      ctx.translate(width * 0.5, height * 0.5);
      ctx.rotate(tick * 0.08);
      ctx.strokeStyle = `rgba(${gr}, ${gg}, ${gb}, 0.12)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        Math.min(width, height) * 0.42,
        Math.min(width, height) * 0.22,
        0.25,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();

      // Floating Stardust Particles
      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;
        }
        const twinkle = 0.5 + 0.5 * Math.sin(tick * 2.2 + p.phase);
        ctx.fillStyle = `rgba(235, 244, 255, ${p.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}

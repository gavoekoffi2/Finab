"use client";

import { useEffect, useRef } from "react";

export type OrbState = "idle" | "connecting" | "listening" | "speaking";

const COUNT = 620;
const sphere = Array.from({ length: COUNT }, (_, i) => {
  const y = 1 - (i / (COUNT - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.399963;
  return [Math.cos(a) * r, y, Math.sin(a) * r, i % 41 === 0 ? 1 : i % 37 === 0 ? 2 : 0] as const;
});

const colors: Record<OrbState, [number, number, number]> = {
  idle: [74, 222, 128],
  connecting: [148, 163, 184],
  listening: [96, 165, 250],
  speaking: [74, 222, 128],
};

interface OrbProps {
  state: OrbState;
  /** Volume instantané entre 0 et 1. */
  level: () => number;
  size: number;
  className?: string;
}

// Noyau holographique : sphère de particules, anneaux de lecture et onde sonore, animés par la voix.
export default function Orb({ state, level, size, className = "" }: OrbProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef({ state, level });
  useEffect(() => {
    current.current = { state, level };
  }, [state, level]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = el.height = size * dpr;
    ctx.scale(dpr, dpr);
    const small = size < 120;
    const step = small ? 3 : 1;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const c = size / 2;
    const R = size * 0.27;
    const mix = [...colors.idle];
    let volume = 0;
    let frame = 0;
    let t = 0;
    let last = performance.now();
    let visible = true;

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { state: s, level: read } = current.current;
      volume += (Math.min(1, read() * 1.6) - volume) * 0.22;
      const speed = s === "connecting" ? 2.4 : 0.55 + volume * 1.6;
      t += dt * speed;
      for (let i = 0; i < 3; i++) mix[i] += (colors[s][i] - mix[i]) * 0.06;
      const rgb = `${mix[0] | 0},${mix[1] | 0},${mix[2] | 0}`;
      ctx.clearRect(0, 0, size, size);

      const halo = ctx.createRadialGradient(c, c, 0, c, c, size * 0.5);
      halo.addColorStop(0, `rgba(${rgb},${0.34 + volume * 0.4})`);
      halo.addColorStop(0.45, `rgba(${rgb},${0.1 + volume * 0.14})`);
      halo.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      // Sphère de particules, déformée par la voix
      const cy = Math.cos(t * 0.7), sy = Math.sin(t * 0.7);
      const cx = Math.cos(0.42), sx = Math.sin(0.42);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < COUNT; i += step) {
        const [x, y, z, tint] = sphere[i];
        const wave = Math.sin(x * 4 + t * 2.2) * Math.cos(y * 5 - t * 1.7) * Math.sin(z * 4 + t);
        const r = R * (1 + wave * (0.07 + volume * 0.42) + volume * 0.1);
        const x1 = x * cy + z * sy;
        const z1 = z * cy - x * sy;
        const y1 = y * cx - z1 * sx;
        const z2 = z1 * cx + y * sx;
        const p = 1 / (1.9 - z2 * 0.7);
        const depth = (z2 + 1) / 2;
        const dot = (small ? 1 : 1.25) * (0.45 + depth * 1.15) * (size > 220 ? 1.15 : 1);
        ctx.fillStyle = tint === 1 ? `rgba(248,113,113,${0.35 + depth * 0.65})` : tint === 2 ? `rgba(147,197,253,${0.3 + depth * 0.6})` : `rgba(${rgb},${0.12 + depth * 0.75})`;
        ctx.beginPath();
        ctx.arc(c + x1 * r * p * 1.8, c + y1 * r * p * 1.8, dot, 0, 6.283);
        ctx.fill();
      }

      // Anneaux holographiques
      ctx.lineCap = "round";
      for (let k = 0; k < (small ? 2 : 3); k++) {
        const rr = size * (0.365 + k * 0.045);
        const dir = k % 2 ? -1 : 1;
        ctx.lineWidth = k === 1 ? 1 : small ? 1.4 : 2;
        const arcs = 2 + k;
        for (let a = 0; a < arcs; a++) {
          const start = dir * t * (0.5 + k * 0.28) + (a * 6.283) / arcs;
          ctx.strokeStyle = k === 2 && a === 0 ? "rgba(239,68,68,0.85)" : `rgba(${rgb},${0.65 - k * 0.14})`;
          ctx.beginPath();
          ctx.arc(c, c, rr, start, start + (6.283 / arcs) * (0.38 + 0.14 * Math.sin(t + k)));
          ctx.stroke();
        }
      }

      // Onde sonore circulaire
      if (!small) {
        const bars = 84;
        ctx.lineWidth = 1.4;
        for (let i = 0; i < bars; i++) {
          const a = (i / bars) * 6.283;
          const n = Math.abs(Math.sin(i * 0.6 + t * 4) * Math.cos(i * 0.23 - t * 2.6));
          const h = 2 + n * size * 0.055 * (0.12 + volume * 1.5);
          const r0 = size * 0.325;
          ctx.strokeStyle = `rgba(${rgb},${0.28 + volume * 0.55})`;
          ctx.beginPath();
          ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
          ctx.lineTo(c + Math.cos(a) * (r0 + h), c + Math.sin(a) * (r0 + h));
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = "source-over";
      if (visible && !reduced) frame = requestAnimationFrame(draw);
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [size]);

  return <canvas ref={canvas} aria-hidden="true" className={className} style={{ width: size, height: size }} />;
}

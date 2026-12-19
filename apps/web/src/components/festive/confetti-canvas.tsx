"use client";

import { useEffect, useRef } from "react";

const COLORS = ["#ffc629", "#ff2e4d", "#1fd49e", "#5c73ff", "#ff5fa2", "#ff5b1f", "#ffffff"];
/** How long new fireworks keep launching; the last pieces then fall away. */
const SHOW_MS = 7000;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds lived, and the age at which it disappears. */
  age: number;
  life: number;
  size: number;
  color: string;
  spin: number;
  angle: number;
  kind: "paper" | "spark";
}

const between = (min: number, max: number) => min + Math.random() * (max - min);
const anyColor = () => COLORS[Math.floor(Math.random() * COLORS.length)] ?? "#ffffff";

/** Paper shot from a bottom corner towards the middle of the screen. */
function cannon(width: number, height: number, side: "left" | "right", count: number): Piece[] {
  const power = Math.min(2300, height * 2.5);
  return Array.from({ length: count }, () => {
    const angle = between(50, 82) * (Math.PI / 180);
    const speed = power * between(0.55, 1);
    const reach = Math.min(1, width / 900);
    return {
      x: side === "left" ? 0 : width,
      y: height,
      vx: Math.cos(angle) * speed * (side === "left" ? 1 : -1) * Math.max(0.45, reach),
      vy: -Math.sin(angle) * speed,
      age: 0,
      life: between(3.5, 5.5),
      size: between(7, 13),
      color: anyColor(),
      spin: between(-9, 9),
      angle: between(0, 6),
      kind: "paper" as const,
    };
  });
}

/** A firework bursting somewhere in the top half. */
function firework(width: number, height: number): Piece[] {
  const x = between(width * 0.12, width * 0.88);
  const y = between(height * 0.1, height * 0.42);
  const color = anyColor();
  const speed = between(190, 330);
  return Array.from({ length: 46 }, (_, i) => {
    const angle = (i / 46) * Math.PI * 2;
    const v = speed * (i % 2 ? 1 : 0.6);
    return {
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      age: 0,
      life: between(0.9, 1.5),
      size: between(2.5, 4),
      color: i % 5 === 0 ? "#ffffff" : color,
      spin: 0,
      angle: 0,
      kind: "spark" as const,
    };
  });
}

/** Confetti cannons and fireworks over the whole parent. Stops itself when the show is over. */
export function ConfettiCanvas({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let width = 0;
    let height = 0;
    const resize = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const perCannon = width < 640 ? 70 : 130;
    let pieces = [
      ...cannon(width, height, "left", perCannon),
      ...cannon(width, height, "right", perCannon),
    ];
    let elapsed = 0;
    let nextFirework = 250;
    let nextCannon = 2400;
    let last = performance.now();
    let frame = 0;

    const draw = (now: number) => {
      // A long gap (a hidden tab) counts as one ordinary frame.
      const ms = Math.min(40, now - last);
      const dt = ms / 1000;
      last = now;
      elapsed += ms;

      if (elapsed < SHOW_MS) {
        if (elapsed > nextFirework) {
          pieces.push(...firework(width, height));
          nextFirework = elapsed + between(380, 800);
        }
        if (elapsed > nextCannon) {
          const count = Math.round(perCannon / 2);
          pieces.push(
            ...cannon(width, height, "left", count),
            ...cannon(width, height, "right", count),
          );
          nextCannon = elapsed + 2400;
        }
      }

      ctx.clearRect(0, 0, width, height);
      pieces = pieces.filter((p) => p.age < p.life && p.y < height + 40);
      for (const p of pieces) {
        const paper = p.kind === "paper";
        const drag = Math.exp(-(paper ? 1.15 : 1.9) * dt);
        p.age += dt;
        p.vx *= drag;
        p.vy = p.vy * drag + (paper ? 620 : 190) * dt;
        p.x += (p.vx + (paper ? Math.sin(p.age * 5 + p.angle) * 45 : 0)) * dt;
        p.y += p.vy * dt;

        ctx.globalAlpha = Math.max(0, Math.min(1, (p.life - p.age) * (paper ? 2 : 1.6)));
        ctx.fillStyle = p.color;
        if (paper) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle + p.spin * p.age * 0.5);
          // Squashing one side makes the paper look like it is tumbling.
          ctx.scale(1, Math.cos(p.age * p.spin));
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (pieces.length > 0 || elapsed < SHOW_MS) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}

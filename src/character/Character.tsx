import { useEffect, useRef, type RefObject } from "react";
import type { AvatarConfig } from "./avatar";
import { drawCharacter, CHARACTER_ASPECT, type DrawOptions } from "./blocky";

/** Values a parent can change every frame without re-rendering React. */
export interface Live { jump: number; mouth: number; arms: number; rings: number[]; tilt: number }
export const newLive = (): Live => ({ jump: 0, mouth: 0, arms: 0, rings: [], tilt: 0 });

interface Props {
  config: AvatarConfig;
  /** CSS height in px; width follows the app's 0.72 ratio unless `square`. */
  height: number;
  /** Breathing, swaying, glancing about and blinking, like the app's IdleBlockyCharacter. */
  animate?: boolean;
  /** Drag or flick sideways to spin the character; tap it for a wave (when animated). */
  interactive?: boolean;
  live?: RefObject<Live>;
  crop?: boolean;
  wide?: boolean;
  square?: boolean;
  shadow?: boolean;
  yaw?: number;
  pitch?: number;
  label?: string;
}

/** How closed the eyes are at `s` seconds: a quick blink every few seconds. */
const blinkAt = (s: number) => (s % 3.7 > 0.18 ? 0 : Math.sin(((s % 3.7) / 0.18) * Math.PI));

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function accent(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--color-accent").trim() || "#C7FF63";
}

export default function Character({ config, height, animate = false, interactive = false, live, crop, wide, square, shadow = true, yaw, pitch, label = "HUSS character" }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef(0);
  const spin = useRef(0);
  const waveFrom = useRef(-1e9);
  const cfg = useRef(config);
  cfg.current = config;
  const width = square ? height : Math.round(height * CHARACTER_ASPECT);
  // Headroom and room at the sides for the hop, raised arms and sound rings (live characters only).
  const room = Math.max(0, Math.floor((Math.min(window.innerWidth, 1440) - 96 - width) / 2));
  const padX = live ? Math.min(Math.round(height * 0.7), room) : 0;
  const padTop = live ? Math.round(height * 0.4) : 0;
  const padBottom = live ? Math.round(height * 0.3) : 0;
  const W = width + padX * 2, H = height + padTop + padBottom;

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const still = reduced();
    let visible = true, raf = 0, last = -1;
    const t0 = performance.now();

    const paint = (now: number) => {
      const l = live?.current;
      const idle = animate && !still;
      const s = (now - t0) / 1000, t = (s / 2.4) * Math.PI * 2;
      const breath = (Math.sin(t) + 1) / 2;
      const w = (now - waveFrom.current) / 1500, waving = idle && w >= 0 && w < 1;
      const up = waving ? Math.sin(w * Math.PI) : 0;
      const shout = l?.arms ?? 0;
      const o: DrawOptions = {
        crop, wide, shadow, pitch, ring: accent(), fit: [width, height], shiftY: (padTop - padBottom) / 2,
        jump: (idle ? breath * 0.05 + up * up * 0.35 : 0) + (l?.jump ?? 0),
        tilt: (idle ? Math.sin(t / 2) * 0.012 : 0) + (l?.tilt ?? 0),
        yaw: (yaw ?? (idle ? -0.3 + Math.sin(t / 2) * 0.1 : -0.42)) + drag.current,
        blink: idle && !waving ? blinkAt(s) : 0, look: idle && Math.sin((s * Math.PI * 2) / 7.4) > 0.86 ? 1 : 0,
        mouth: Math.max(l?.mouth ?? 0, up * 0.7), arms: Math.max(shout, up * (0.8 + 0.1 * Math.sin(w * 26))), leftArm: shout > 0 ? 1 : 0, rings: l?.rings ?? [],
      };
      drawCharacter(ctx, W, H, cfg.current, o);
    };

    const busy = () => !!live?.current && (live.current.rings.length > 0 || live.current.arms > 0 || live.current.mouth > 0 || live.current.jump > 0);
    const loop = (now: number) => {
      raf = 0;
      if (!visible) return;
      // A flick keeps turning and slows down on its own.
      const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000);
      drag.current += spin.current * dt;
      spin.current *= Math.exp(-dt * 3.2);
      if ((animate && !still) || busy() || last < 0) paint(now);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && visible) raf = requestAnimationFrame(loop); };
    paint(performance.now());
    if ((animate && !still) || live) start();

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); });
    io.observe(canvas);
    (canvas as HTMLCanvasElement & { _redraw?: () => void })._redraw = () => { paint(performance.now()); start(); };
    return () => { io.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [W, H, width, height, padTop, padBottom, animate, live, crop, wide, shadow, yaw, pitch]);

  // Redraw once when the character's parts change (the loop may be idle).
  useEffect(() => { (ref.current as (HTMLCanvasElement & { _redraw?: () => void }) | null)?._redraw?.(); }, [config]);

  const onDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    const el = e.currentTarget as HTMLCanvasElement;
    el.setPointerCapture(e.pointerId);
    let x = e.clientX, at = e.timeStamp, far = 0;
    spin.current = 0;
    const move = (m: PointerEvent) => {
      const dx = m.clientX - x, dt = Math.max(1, m.timeStamp - at) / 1000;
      drag.current += dx * 0.014; far += Math.abs(dx);
      if (animate && !reduced()) spin.current = Math.max(-14, Math.min(14, (dx / dt) * 0.01));
      x = m.clientX; at = m.timeStamp; (el as HTMLCanvasElement & { _redraw?: () => void })._redraw?.();
    };
    const up = (u: PointerEvent) => {
      if (u.timeStamp - at > 80) spin.current = 0; // held still before letting go
      if (u.type === "pointerup" && far < 6) waveFrom.current = performance.now();
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  };

  return (
    <canvas
      ref={ref} role="img" aria-label={label} onPointerDown={onDown}
      style={{ width: W, height: H, margin: `${-padTop}px ${-padX}px ${-padBottom}px`, position: live ? "relative" : undefined, touchAction: interactive ? "pan-y" : undefined, cursor: interactive ? "grab" : undefined }}
    />
  );
}

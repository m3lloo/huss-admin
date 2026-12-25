import { animate, stagger } from "animejs";
import type { Live } from "../character/Character";

/* Every Anime.js sequence. Each returns a function that stops it and leaves things as they should end up. */

type Stop = () => void;
const nothing: Stop = () => {};

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Hides `blocks` until `el` is on screen for the first time, then plays them in. */
export function whenSeen(el: Element, blocks: HTMLElement[], play: (blocks: HTMLElement[]) => Stop): Stop {
  if (reducedMotion() || blocks.length === 0) return nothing;
  let stop = nothing;
  for (const b of blocks) b.style.opacity = "0";
  const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { watch.disconnect(); stop = play(blocks); } });
  watch.observe(el);
  return () => { watch.disconnect(); stop(); for (const b of blocks) b.style.opacity = ""; };
}

/** A still character is only drawn while its `jump` is above 0, so this much keeps it drawing without lifting it. */
const AWAKE = 1e-4;

/** Puts people back on the ground and lets them be drawn there once more before they go still. */
function settle(people: Live[]) {
  for (const p of people) { p.jump = AWAKE; p.tilt = 0; }
  setTimeout(() => { for (const p of people) if (p.jump === AWAKE) p.jump = 0; }, 80);
}

/** One hop after another, like a wave through a crowd. */
export function hop(people: Live[]): Stop {
  if (reducedMotion() || people.length === 0) return nothing;
  const run = animate(people, { jump: [{ to: 1.1, duration: 190, ease: "outQuad" }, { to: AWAKE, duration: 240, ease: "inQuad" }], delay: stagger(60), onComplete: () => settle(people) });
  return () => { run.cancel(); settle(people); };
}

/** Everyone shakes their head: that was not right. */
export function shake(people: Live[]): Stop {
  if (reducedMotion()) return nothing;
  for (const p of people) p.jump = AWAKE;
  const run = animate(people, { tilt: [0, 0.09, -0.09, 0.06, -0.04, 0], duration: 520, ease: "inOutSine", onComplete: () => settle(people) });
  return () => { run.cancel(); settle(people); };
}

/** Blocks fall to the ground, the lowest first. `drop` is how high each still is. */
export function fall(blocks: { drop: number; y: number; turn: number }[], paint: () => void): Stop {
  for (const b of blocks) b.drop = 5;
  const run = animate(blocks, {
    drop: 0, duration: 760, ease: "outBounce", onUpdate: paint, onComplete: paint,
    delay: (_?: unknown, i = 0) => blocks[i].turn * 110 + blocks[i].y * 70,
  });
  return () => { run.cancel(); for (const b of blocks) b.drop = 0; };
}

/** The blocks of a chart drop into place, column by column. */
export function stack(blocks: HTMLElement[]): Stop {
  const cols = [...new Set(blocks.map((b) => b.dataset.col))];
  const at = (i: number) => cols.indexOf(blocks[i].dataset.col) * 26 + Number(blocks[i].dataset.row) * 42;
  const run = animate(blocks, { translateY: [-36, 0], opacity: [0, 1], duration: 420, ease: "outBack(1.4)", delay: (_?: unknown, i = 0) => at(i) });
  return () => { run.revert(); };
}

/** Blocks laid down from left to right. */
export function lay(blocks: HTMLElement[]): Stop {
  const run = animate(blocks, { translateX: [-14, 0], opacity: [0, 1], duration: 320, ease: "outQuart", delay: (_?: unknown, i = 0) => Number(blocks[i].dataset.col) * 22 + Number(blocks[i].dataset.row) * 34 });
  return () => { run.revert(); };
}

/** Counts from one number to the next. */
export function count(from: number, to: number, show: (n: number) => void): Stop {
  if (reducedMotion() || from === to) { show(to); return nothing; }
  const n = { at: from };
  const run = animate(n, { at: to, duration: 700, ease: "outQuart", onUpdate: () => show(Math.round(n.at)), onComplete: () => show(to) });
  return () => { run.cancel(); show(to); };
}

/** The HUSS icon calls out once: two rings leave it. */
export function shout(rings: Element[]): Stop {
  if (reducedMotion()) return nothing;
  const run = animate(rings, { scale: [1, 1.7], opacity: [0.9, 0], duration: 800, ease: "outQuart", delay: stagger(150) });
  return () => { run.revert(); };
}

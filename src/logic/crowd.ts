import type { Person } from "../data/types";
import { type Activity, activityOf, byRecency } from "./stats";

/** A stretch of the line: people who opened HUSS about equally long ago. */
export interface Stretch { show: Activity; first: number; count: number; x: number }
export interface Line { people: Person[]; stretches: Stretch[]; step: number; gap: number; width: number }

/** Everyone in one line, whoever opened HUSS last at the front. `step` is the room for one person, `gap` the space between two stretches. */
export function lineUp(everyone: Person[], now: Date, step: number, gap: number): Line {
  const people = byRecency(everyone, now);
  const stretches: Stretch[] = [];
  people.forEach((p, i) => {
    const show = activityOf(p, now);
    const last = stretches.at(-1);
    if (last?.show === show) last.count++;
    else stretches.push({ show, first: i, count: 1, x: i * step + stretches.length * gap });
  });
  return { people, stretches, step, gap, width: people.length * step + Math.max(0, stretches.length - 1) * gap };
}

const stretchOf = (line: Line, i: number) => line.stretches.findLast((s) => i >= s.first) ?? line.stretches[0];

/** The middle of the place where person `i` stands. */
export function placeOf(line: Line, i: number): number {
  const s = stretchOf(line, i);
  return s.x + (i - s.first + 0.5) * line.step;
}

/** Where a point of the line falls on the bar under it, 0 to 1. The bar has no gaps, so its parts are true shares. */
export function toBar(line: Line, x: number): number {
  const s = line.stretches.findLast((z) => x >= z.x);
  if (!s) return 0;
  return (s.first + Math.min(s.count, (x - s.x) / line.step)) / line.people.length;
}

/** The point of the line at a share of the bar. */
export function fromBar(line: Line, share: number): number {
  const i = Math.max(0, Math.min(1, share)) * line.people.length;
  const s = stretchOf(line, i);
  return s ? s.x + (i - s.first) * line.step : 0;
}

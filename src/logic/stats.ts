import type { Person, Release } from "../data/types";
import { DAY, startOfDay } from "./time";

export type Activity = "now" | "day" | "week" | "quiet" | "private";

export function activityOf(p: Person, now: Date): Activity {
  if (!p.lastSeen) return "private";
  if (p.online) return "now";
  const since = now.getTime() - p.lastSeen.getTime();
  if (since < DAY) return "day";
  return since < 7 * DAY ? "week" : "quiet";
}

/** Most recently seen first; people who hide their status stand at the back. */
export function byRecency(people: Person[], now: Date): Person[] {
  const seen = (p: Person) => (p.lastSeen ? p.lastSeen.getTime() + (activityOf(p, now) === "now" ? DAY : 0) : 0);
  return [...people].sort((a, b) => seen(b) - seen(a) || (b.joinedAt?.getTime() ?? 0) - (a.joinedAt?.getTime() ?? 0));
}

export const RANGES = ["14d", "8w", "12m"] as const;
export type Range = (typeof RANGES)[number];
export const RANGE_NAMES: Record<Range, [short: string, long: string]> = {
  "14d": ["14 days", "the last 14 days"], "8w": ["8 weeks", "the last 8 weeks"], "12m": ["12 months", "the last 12 months"],
};

export interface Bucket { start: Date; label: string; name: string; count: number; people: Person[] }

const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const month = new Intl.DateTimeFormat("en-GB", { month: "short" });
const monthYear = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });

/** New accounts per day, week or month, oldest first, with the empty ones kept. */
export function signups(people: Person[], range: Range, now: Date): Bucket[] {
  const edges: Date[] = [];
  if (range === "14d") for (let i = 13; i >= -1; i--) edges.push(startOfDay(now, -i));
  if (range === "8w") for (let i = 8; i >= 0; i--) edges.push(startOfDay(now, 1 - i * 7));
  if (range === "12m") for (let i = 11; i >= -1; i--) edges.push(new Date(now.getFullYear(), now.getMonth() - i, 1));

  return edges.slice(0, -1).map((start, i) => {
    const end = edges[i + 1];
    const last = new Date(end.getTime() - DAY / 2);
    const joined = people.filter((p) => p.joinedAt && p.joinedAt >= start && p.joinedAt < end);
    return {
      start,
      label: range === "12m" ? month.format(start) : short.format(start),
      name: range === "14d" ? short.format(start) : range === "8w" ? `${short.format(start)} to ${short.format(last)}` : monthYear.format(start),
      count: joined.length,
      people: joined,
    };
  });
}

/** Whole-number axis: 0 and up to four more round steps that cover `max`. */
export function ticks(max: number): number[] {
  const rough = Math.max(1, max) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough)!);
  return Array.from({ length: Math.ceil(Math.max(1, max) / step) + 1 }, (_, i) => i * step);
}

export const formatCount = (n: number) => n.toLocaleString("en");

export const totalDownloads = (releases: Release[]) => releases.reduce((sum, r) => sum + r.downloads, 0);

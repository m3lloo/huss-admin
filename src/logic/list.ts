import type { Person } from "../data/types";
import { score } from "./search";
import { type Activity, activityOf } from "./stats";
import { DAY } from "./time";

export const FILTERS = ["all", "now", "day", "week", "quiet", "private", "new"] as const;
export type Filter = (typeof FILTERS)[number];
export const FILTER_NAMES: Record<Filter, string> = {
  all: "Everyone", now: "Open now", day: "Opened last day", week: "Opened last 7 days", quiet: "Away over a week", private: "Not shared", new: "Joined last 7 days",
};
export const SORTS = ["joined", "seen", "friends", "name"] as const;
export type Sort = (typeof SORTS)[number];
export const PAGE_SIZES = [20, 50, 100] as const;

export const LOOKS = ["cards", "table"] as const;
export type Look = (typeof LOOKS)[number];

export interface View { q: string; show: Filter; sort: Sort | null; asc: boolean; page: number; size: number; look: Look }

const oneOf = <T extends string>(all: readonly T[], v: string | null): T | null => all.find((x) => x === v) ?? null;

/** The list's whole state lives in the address, so it survives a refresh and can be bookmarked. `look` is for an address that does not say. */
export function readView(params: URLSearchParams, look: Look = "cards"): View {
  const sort = oneOf(SORTS, params.get("sort"));
  const size = Number(params.get("size"));
  return {
    q: params.get("q") ?? "",
    show: oneOf(FILTERS, params.get("show")) ?? "all",
    sort,
    asc: params.has("dir") ? params.get("dir") === "asc" : sort === "name",
    page: Math.max(1, Math.floor(Number(params.get("page"))) || 1),
    size: PAGE_SIZES.find((s) => s === size) ?? PAGE_SIZES[0],
    look: oneOf(LOOKS, params.get("look")) ?? look,
  };
}

export function writeView(v: View): URLSearchParams {
  const p = new URLSearchParams();
  if (v.q.trim()) p.set("q", v.q);
  if (v.show !== "all") p.set("show", v.show);
  if (v.sort) p.set("sort", v.sort);
  if (v.sort && v.asc !== (v.sort === "name")) p.set("dir", v.asc ? "asc" : "desc");
  if (v.page > 1) p.set("page", String(v.page));
  if (v.size !== PAGE_SIZES[0]) p.set("size", String(v.size));
  if (v.look !== "cards") p.set("look", v.look);
  return p;
}

export function passes(p: Person, show: Filter, now: Date): boolean {
  if (show === "all") return true;
  if (show === "new") return p.joinedAt !== null && now.getTime() - p.joinedAt.getTime() <= 7 * DAY;
  const a: Activity = activityOf(p, now);
  // "In the last day" includes the people who are here right now, and so on.
  if (show === "day") return a === "now" || a === "day";
  if (show === "week") return a === "now" || a === "day" || a === "week";
  return a === show;
}

const time = (d: Date | null) => d?.getTime() ?? null;

function compare(a: Person, b: Person, sort: Sort, asc: boolean): number {
  if (sort === "name") return a.name.localeCompare(b.name, "en", { sensitivity: "base" }) * (asc ? 1 : -1);
  const key = (p: Person) => (sort === "friends" ? p.friends : time(sort === "seen" ? p.lastSeen : p.joinedAt));
  const [x, y] = [key(a), key(b)];
  // Unknown values go last whichever way the list is sorted.
  if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
  return (x - y) * (asc ? 1 : -1);
}

export interface Page { rows: Person[]; found: Person[]; page: number; pages: number }

export function applyView(people: Person[], v: View, now: Date): Page {
  const shown = people.filter((p) => passes(p, v.show, now));
  let found: Person[];
  if (v.q.trim()) {
    const ranked = shown.map((p) => ({ p, s: score(v.q, p) })).filter((r) => r.s > 0);
    // Best match first, unless a column was chosen.
    ranked.sort((a, b) => (v.sort ? compare(a.p, b.p, v.sort, v.asc) : b.s - a.s));
    found = ranked.map((r) => r.p);
  } else {
    found = [...shown].sort((a, b) => compare(a, b, v.sort ?? "joined", v.sort ? v.asc : false));
  }
  const pages = Math.max(1, Math.ceil(found.length / v.size));
  const page = Math.min(v.page, pages);
  return { rows: found.slice((page - 1) * v.size, page * v.size), found, page, pages };
}

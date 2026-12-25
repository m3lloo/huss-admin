import { describe, expect, test } from "vitest";
import { DEFAULT_AVATAR } from "../character/avatar";
import type { Person } from "../data/types";
import { applyView, readView, type View, writeView } from "./list";
import { highlight, nearly, score } from "./search";
import { activityOf, byRecency, signups, ticks, totals } from "./stats";
import { ago, DAY, HOUR, MINUTE } from "./time";

const NOW = new Date(2026, 11, 25, 12, 0, 0);
const before = (ms: number) => new Date(NOW.getTime() - ms);

function person(over: Partial<Person> = {}): Person {
  return { uid: "u", username: "user_1", name: "User", code: "555555", status: "", avatar: DEFAULT_AVATAR, friends: 0, joinedAt: before(40 * DAY), lastSeen: before(20 * DAY), online: false, ...over };
}
const view = (over: Partial<View> = {}): View => ({ ...readView(new URLSearchParams()), ...over });

describe("activity", () => {
  test("open now needs a fresh report, not just the online flag", () => {
    expect(activityOf(person({ online: true, lastSeen: before(60_000) }), NOW)).toBe("now");
    expect(activityOf(person({ online: true, lastSeen: before(10 * MINUTE) }), NOW)).toBe("day");
    expect(activityOf(person({ online: false, lastSeen: before(1000) }), NOW)).toBe("day");
  });

  test("the edges of a day and a week, and hidden people", () => {
    expect(activityOf(person({ lastSeen: before(DAY) }), NOW)).toBe("week");
    expect(activityOf(person({ lastSeen: before(7 * DAY) }), NOW)).toBe("quiet");
    expect(activityOf(person({ lastSeen: null }), NOW)).toBe("private");
  });

  test("totals count open people as part of the last day", () => {
    const people = [person({ online: true, lastSeen: before(1000), joinedAt: before(DAY) }), person({ lastSeen: before(3 * HOUR) }), person({ lastSeen: null })];
    expect(totals(people, NOW)).toEqual({ openNow: 1, lastDay: 2, joinedThisWeek: 1 });
  });

  test("the crowd puts open people first and hidden people last", () => {
    const people = [person({ uid: "hidden", lastSeen: null }), person({ uid: "closed", lastSeen: before(1000) }), person({ uid: "open", online: true, lastSeen: before(90_000) })];
    expect(byRecency(people, NOW).map((p) => p.uid)).toEqual(["open", "closed", "hidden"]);
  });
});

describe("signups", () => {
  test("daily buckets include today and drop anything older than 14 days", () => {
    const b = signups([person({ joinedAt: NOW }), person({ joinedAt: before(13 * DAY) }), person({ joinedAt: before(14 * DAY) }), person({ joinedAt: null })], "14d", NOW);
    expect(b).toHaveLength(14);
    expect(b.at(-1)?.count).toBe(1);
    expect(b[0].count).toBe(1);
    expect(b.reduce((s, x) => s + x.count, 0)).toBe(2);
  });

  test("weekly and monthly buckets end today", () => {
    const weeks = signups([person({ joinedAt: NOW }), person({ joinedAt: before(7 * DAY) })], "8w", NOW);
    expect(weeks).toHaveLength(8);
    expect(weeks.slice(-2).map((b) => b.count)).toEqual([1, 1]);
    const months = signups([person({ joinedAt: NOW })], "12m", NOW);
    expect(months.map((b) => b.label).slice(-2)).toEqual(["Nov", "Dec"]);
    expect(months.at(-1)?.count).toBe(1);
  });

  test("axis steps are whole numbers that cover the highest bar", () => {
    expect(ticks(0)).toEqual([0, 1]);
    expect(ticks(3)).toEqual([0, 1, 2, 3]);
    expect(ticks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(ticks(230).at(-1)).toBeGreaterThanOrEqual(230);
  });
});

describe("search", () => {
  const ines = person({ name: "Inês Carvalho", username: "ines_c", code: "482917" });

  test("ignores case, accents and a leading @", () => {
    expect(score("INES", ines)).toBeGreaterThan(0);
    expect(score("@ines_c", ines)).toBeGreaterThan(0);
    expect(score("carv ines", ines)).toBeGreaterThan(0);
  });

  test("allows one typo in words of four letters or more", () => {
    expect(score("carvahlo", ines)).toBeGreaterThan(0);
    expect(score("carvlho", ines)).toBeGreaterThan(0);
    expect(score("ixs", ines)).toBe(0);
    expect(nearly("abcd", "abxy")).toBe(false);
  });

  test("a code matches from its start only", () => {
    expect(score("4829", ines)).toBeGreaterThan(0);
    expect(score("2917", ines)).toBe(0);
  });

  test("highlights the original letters", () => {
    expect(highlight("Inês", "ine")).toEqual([{ text: "Inê", hit: true }, { text: "s", hit: false }]);
    expect(highlight("Theo", "")).toEqual([{ text: "Theo", hit: false }]);
  });
});

describe("list", () => {
  const people = [
    person({ uid: "a", name: "Ana", friends: 3, joinedAt: before(DAY), lastSeen: null }),
    person({ uid: "b", name: "ben", friends: 9, joinedAt: before(2 * DAY), lastSeen: before(HOUR) }),
    person({ uid: "c", name: "Cleo", friends: 1, joinedAt: null, lastSeen: before(3 * DAY) }),
  ];
  const order = (v: Partial<View>) => applyView(people, view(v), NOW).rows.map((p) => p.uid);

  test("newest account first by default, unknown dates last", () => expect(order({})).toEqual(["a", "b", "c"]));
  test("unknown values stay last in both directions", () => {
    expect(order({ sort: "seen", asc: false })).toEqual(["b", "c", "a"]);
    expect(order({ sort: "seen", asc: true })).toEqual(["c", "b", "a"]);
  });
  test("names sort without caring about capitals", () => expect(order({ sort: "name", asc: true })).toEqual(["a", "b", "c"]));
  test("filters by activity and by new accounts", () => {
    expect(order({ show: "day" })).toEqual(["b"]);
    expect(order({ show: "private" })).toEqual(["a"]);
    expect(order({ show: "new" })).toEqual(["a", "b"]);
  });
  test("a page past the end shows the last page", () => {
    const many = Array.from({ length: 45 }, (_, i) => person({ uid: `p${i}` }));
    const p = applyView(many, view({ page: 99 }), NOW);
    expect([p.page, p.pages, p.rows.length, p.found]).toEqual([3, 3, 5, 45]);
  });
  test("the address keeps the whole view and ignores junk", () => {
    const v = view({ q: "ana", show: "week", sort: "name", asc: false, page: 2, size: 50 });
    expect(readView(writeView(v))).toEqual(v);
    expect(writeView(view()).toString()).toBe("");
    expect(readView(new URLSearchParams("show=evil&sort=x&page=-4&size=9999"))).toEqual(view());
  });
});

test("ago", () => {
  expect(ago(before(-5000), NOW)).toBe("just now");
  expect(ago(before(5 * MINUTE), NOW)).toBe("5 minutes ago");
  expect(ago(before(DAY), NOW)).toBe("yesterday");
  expect(ago(before(60 * DAY), NOW)).toBe("26 Oct 2026");
});

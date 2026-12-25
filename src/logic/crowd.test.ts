import { describe, expect, test } from "vitest";
import { DEFAULT_AVATAR } from "../character/avatar";
import type { Person } from "../data/types";
import { fromBar, lineUp, placeOf, toBar } from "./crowd";
import { DAY, HOUR } from "./time";

const NOW = new Date(2026, 11, 25, 12);
const person = (uid: string, seenAgo: number | null, online = false): Person => ({
  uid, username: uid, name: uid, code: "", status: "", avatar: DEFAULT_AVATAR, friends: 0, joinedAt: null, online,
  lastSeen: seenAgo === null ? null : new Date(NOW.getTime() - seenAgo),
});
const EVERYONE = [person("hidden", null), person("old", 20 * DAY), person("today", 3 * HOUR), person("open", 1000, true), person("week", 3 * DAY), person("earlier", 5 * HOUR)];
const line = lineUp(EVERYONE, NOW, 100, 40);

describe("the line", () => {
  test("starts with open people and ends with those who hide their status", () => {
    expect(line.people.map((p) => p.uid)).toEqual(["open", "today", "earlier", "week", "old", "hidden"]);
    expect(line.stretches.map((s) => [s.show, s.count])).toEqual([["now", 1], ["day", 2], ["week", 1], ["quiet", 1], ["private", 1]]);
  });

  test("gives everyone their own place inside the line", () => {
    const xs = line.people.map((_, i) => placeOf(line, i));
    expect(xs[0]).toBe(50);
    expect(xs.at(-1)).toBe(line.width - 50);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(100);
  });

  test("is empty for nobody", () => {
    const nobody = lineUp([], NOW, 100, 40);
    expect(nobody).toMatchObject({ people: [], stretches: [], width: 0 });
    expect(toBar(nobody, 0)).toBe(0);
    expect(fromBar(nobody, 0.5)).toBe(0);
  });
});

describe("the bar under the line", () => {
  test("runs from 0 to 1 and never backwards, gaps included", () => {
    let last = 0;
    for (let x = 0; x <= line.width; x += 7) {
      const at = toBar(line, x);
      expect(at).toBeGreaterThanOrEqual(last);
      last = at;
    }
    expect(toBar(line, 0)).toBe(0);
    expect(toBar(line, line.width)).toBe(1);
  });

  test("a place found on the bar leads back to the same share", () => {
    for (const share of [0, 0.1, 0.34, 0.5, 0.92, 1]) expect(toBar(line, fromBar(line, share))).toBeCloseTo(share);
  });
});

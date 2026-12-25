import { describe, expect, test } from "vitest";
import { arrange } from "./crowd";

describe("arrange", () => {
  test("keeps everyone inside the scene at phone and desktop widths", () => {
    for (const width of [288, 343, 720, 860]) {
      for (const count of [1, 2, 3, 7, 40]) {
        for (const s of arrange(count, width).spots) {
          expect(s.x).toBeGreaterThan(0);
          expect(s.x).toBeLessThan(width);
        }
      }
    }
  });

  test("never puts two people of one row closer than the room they are given", () => {
    const { spots } = arrange(40, 860);
    for (const a of spots) for (const b of spots) {
      if (a !== b && a.row === b.row) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(a.room - 0.001);
    }
  });

  test("a short row is centred and the first person is at the front", () => {
    expect(arrange(1, 600).spots).toMatchObject([{ x: 300, row: 0 }]);
    const two = arrange(2, 600).spots.map((s) => s.x);
    expect((two[0] + two[1]) / 2).toBe(300);
  });

  test("shows fewer people on a phone, and nobody for an empty list", () => {
    expect(arrange(100, 343).spots).toHaveLength(12);
    expect(arrange(100, 860).spots).toHaveLength(21);
    expect(arrange(0, 600).spots).toEqual([]);
  });
});

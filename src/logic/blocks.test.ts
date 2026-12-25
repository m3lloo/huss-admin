import { describe, expect, test } from "vitest";
import { blocksOf, blockUnit, fitWord, GLYPH_ROWS, wordWidth } from "./blocks";

describe("letters made of blocks", () => {
  test("every digit and the letters of HUSS stand on the ground and are 5 blocks tall", () => {
    for (const letter of "0123456789HUS") {
      const rows = blocksOf(letter).map((b) => b.y);
      expect(Math.min(...rows)).toBe(0);
      expect(Math.max(...rows)).toBe(GLYPH_ROWS - 1);
    }
  });

  test("no two digits look the same", () => {
    const shapes = [..."0123456789"].map((d) => JSON.stringify(blocksOf(d)));
    expect(new Set(shapes).size).toBe(10);
  });

  test("a letter that is not in the set draws nothing", () => expect(blocksOf("?")).toEqual([]));

  test("a longer number gets shorter instead of wider", () => {
    expect(fitWord("34", 320, 500)).toBe(320);
    for (const word of ["128", "1284", "12840"]) {
      const height = fitWord(word, 320, 500);
      expect(height).toBeLessThan(320);
      expect((height / GLYPH_ROWS) * wordWidth(word)).toBeLessThanOrEqual(505);
    }
  });
});

test("one block stands for a round number and a column never needs too many", () => {
  expect(blockUnit(0, 12)).toBe(1);
  expect(blockUnit(12, 12)).toBe(1);
  expect(blockUnit(13, 12)).toBe(2);
  expect(blockUnit(60, 12)).toBe(5);
  expect(blockUnit(900, 12)).toBe(100);
});

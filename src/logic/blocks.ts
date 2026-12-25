/** Letters 3 blocks wide and 5 tall, read row by row from the top. */
const GLYPHS: Record<string, string> = {
  "0": "111101101101111", "1": "110010010010111", "2": "111001111100111", "3": "111001111001111", "4": "101101111001001",
  "5": "111100111001111", "6": "111100111101111", "7": "111001001001001", "8": "111101111101111", "9": "111101111001111",
  H: "101101111101101", U: "101101101101111", S: "111100111001111",
};
export const GLYPH_ROWS = 5;
/** From one letter to the next, and the part of that which is empty. */
export const ADVANCE = 3.75;
const SPACE = 0.5;

export interface Block { x: number; y: number }

/** The blocks of one letter: x from the left, y from the ground. Characters without a letter here stay empty. */
export function blocksOf(letter: string): Block[] {
  return [...(GLYPHS[letter] ?? "")].flatMap((on, i) => (on === "1" ? [{ x: i % 3, y: GLYPH_ROWS - 1 - Math.floor(i / 3) }] : []));
}

/** The width of a word when one block is 1 wide. */
export const wordWidth = (word: string) => Math.max(0, word.length * ADVANCE - SPACE);

/** As tall as asked, or shorter so a longer number still fits in `widest`. */
export const fitWord = (word: string, tallest: number, widest: number) =>
  Math.round(Math.min(tallest, (widest / Math.max(1, wordWidth(word))) * GLYPH_ROWS));

/** How many people or downloads one block stands for, so `top` never needs more than `most` blocks. */
export function blockUnit(top: number, most: number): number {
  for (let power = 1; ; power *= 10) {
    const unit = [1, 2, 5].map((m) => m * power).find((u) => top <= u * most);
    if (unit) return unit;
  }
}

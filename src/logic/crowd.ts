/** `room` is how wide this place is before it touches the next person. */
export interface Spot { x: number; bottom: number; height: number; row: number; room: number }
export interface Crowd { spots: Spot[]; height: number }

const MAX_HEIGHT = 200;
const MAX_GAP = 170;
const FEET = 34;

/** Where each person stands: up to three rows, the first person at the front, each row a little smaller and further back. */
export function arrange(count: number, width: number): Crowd {
  const front = Math.max(3, Math.min(6, Math.floor(width / 140)));
  const rows = [front, front + 1, front + 2];
  const tall = Math.min(MAX_HEIGHT, (width / front) * 1.35);
  const spots: Spot[] = [];
  rows.forEach((room, row) => {
    const n = Math.min(room, count - spots.length);
    const gap = Math.min(width / room, MAX_GAP);
    for (let i = 0; i < n; i++) {
      // The middle of a row fills first, then outwards, so a short row stays centred.
      const side = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) + (n % 2 === 0 ? 0.5 : 0);
      spots.push({ x: width / 2 + side * gap, bottom: FEET + row * tall * 0.4, height: Math.round(tall * (1 - row * 0.15)), row, room: gap });
    }
  });
  const used = Math.max(1, new Set(spots.map((s) => s.row)).size);
  return { spots, height: Math.round(FEET + tall * (1 + (used - 1) * 0.27) + 28) };
}

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { addBox, buildTree, type Poly, type V, v3, visit } from "../character/solid";
import { ADVANCE, type Block, blocksOf, GLYPH_ROWS, wordWidth } from "../logic/blocks";
import { onResize } from "./hooks";
import { fall, reducedMotion } from "./moves";

/* The same camera as the characters, so letters and people share one world. */
const CAMERA = 16;
const TURN = -0.42;
const LOOK_DOWN = 0.1;
const SEAM = 0.025;

/** What stands under each name, so coming back to a page does not build it again. */
const standing = new Map<string, string>();

interface Falling extends Block { drop: number; turn: number }
interface Tones { front: string; top: string; side: string }

function drawLetter(ctx: CanvasRenderingContext2D, blocks: Falling[], left: number, ground: number, unit: number, tones: Tones) {
  const [sy, cy, sp, cp] = [Math.sin(TURN), Math.cos(TURN), Math.sin(LOOK_DOWN), Math.cos(LOOK_DOWN)];
  const place = (p: V): V => {
    const x = p.x * cy + p.z * sy, z = p.z * cy - p.x * sy, y = p.y - GLYPH_ROWS / 2;
    return v3(x, y * cp - z * sp, y * sp + z * cp);
  };
  const middle = left + (ADVANCE / 2 - 0.25) * unit;
  const project = (p: V): [number, number] => {
    const f = (CAMERA * unit) / (CAMERA - p.z);
    return [middle + p.x * f, ground - (GLYPH_ROWS / 2 + p.y) * f];
  };

  const faces: Poly[] = [];
  for (const b of blocks) {
    const y = b.y + b.drop;
    addBox(faces, v3(b.x - 1.5 + SEAM, y + SEAM, -0.5), v3(b.x - 0.5 - SEAM, y + 1 - SEAM, 0.5), [0, 0, 0], 1, place);
  }
  // Seen from the height of the ground, like `project` draws it.
  visit(buildTree(faces), v3(0, -GLYPH_ROWS / 2, CAMERA), ({ n, pts }) => {
    ctx.fillStyle = n.y > 0.7 ? tones.top : n.y < -0.7 || Math.abs(n.x) > Math.abs(n.z) ? tones.side : tones.front;
    ctx.beginPath();
    for (const p of pts) ctx.lineTo(...project(p));
    ctx.fill();
  });
}

function drawShadow(ctx: CanvasRenderingContext2D, x: number, ground: number, unit: number, strength: number) {
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * 2.3);
  shade.addColorStop(0.4, `rgba(0,0,0,${0.5 * strength})`);
  shade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(1, 0.2);
  ctx.fillStyle = shade;
  ctx.fillRect(-unit * 2.3, -unit * 2.3, unit * 4.6, unit * 4.6);
  ctx.restore();
}

/** A word or number standing on the ground, built from the same blocks as the people. The words beside it say the same, so it is hidden from screen readers.
 *  The colours are the element's own: `color` for the front, `border-top-color` for the top, `border-right-color` for the side. */
export default function Blocks({ text, height, name }: { text: string; height: number; name?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shown = useRef(name ? standing.get(name) ?? "" : "");
  // Changes when the page is zoomed.
  const sharp = useSyncExternalStore(onResize, () => Math.min(devicePixelRatio || 1, 2));
  const unit = height / GLYPH_ROWS;
  const width = Math.ceil(wordWidth(text) * unit);
  // Room around the word for its shadow and the nearer corners.
  const [head, side, foot] = [Math.ceil(unit * 1.5), Math.ceil(unit * 0.9), Math.ceil(unit * 0.55)];

  useLayoutEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    canvas.width = (width + 2 * side) * sharp;
    canvas.height = (head + height + foot) * sharp;
    ctx.setTransform(sharp, 0, 0, sharp, side * sharp, 0);

    const { color: front, borderTopColor: top, borderRightColor } = getComputedStyle(canvas);
    const before = shown.current;
    const letters = [...text].map((letter, turn) => blocksOf(letter).map((b): Falling => ({ ...b, turn, drop: 0 })));
    const paint = () => {
      ctx.clearRect(-side, 0, width + 2 * side, canvas.height);
      letters.forEach((blocks, i) => {
        if (!blocks.length) return;
        const left = i * ADVANCE * unit;
        const landed = 1 - Math.min(1, Math.min(...blocks.map((b) => b.drop)) / 5);
        drawShadow(ctx, left + (ADVANCE / 2 - 0.25) * unit, head + height, unit, landed);
        drawLetter(ctx, blocks, left, head + height, unit, { front, top, side: borderRightColor });
      });
    };

    // Only the digits that changed are built again.
    const fresh = letters.flatMap((blocks, i) => (before.length === text.length && before[i] === text[i] ? [] : blocks));
    const built = () => { shown.current = text; if (name) standing.set(name, text); };
    if (!fresh.length || reducedMotion()) { built(); return paint(); }
    const stop = fall(fresh, () => { if (fresh.every((b) => b.drop === 0)) built(); paint(); });
    paint();
    return stop;
  }, [text, name, sharp, unit, width, height, head, side, foot]);

  return <canvas ref={ref} className="blocks" aria-hidden="true" style={{ width: width + 2 * side, height: head + height + foot, margin: `${-head}px ${-side}px ${-foot}px` }} />;
}

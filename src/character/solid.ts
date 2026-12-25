/* Port of the app's lib/core/graphics/solid.dart: a binary space partition of flat faces.
 * Drawing order comes from which side of each face the eye is on, and faces that cross are cut where
 * they meet, so the picture is exact from every angle and nothing flickers as a figure turns. */

export type V = { x: number; y: number; z: number };
export type RGB = [number, number, number];

export const v3 = (x: number, y: number, z: number): V => ({ x, y, z });
export const add = (a: V, b: V): V => v3(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a: V, b: V): V => v3(a.x - b.x, a.y - b.y, a.z - b.z);
export const dot = (a: V, b: V): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V, b: V): V => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const unit = (a: V): V => { const l = Math.hypot(a.x, a.y, a.z) || 1; return v3(a.x / l, a.y / l, a.z / l); };

/** One flat convex face. `flat` faces (eyes, mouths) keep exactly their own colour; others take the light. */
export interface Poly { pts: V[]; n: V; d: number; color: RGB; alpha: number; flat: boolean }

const EPS = 1e-5;

/** Null when the corners do not span an area. The normal points away from `inside`. */
export function poly(pts: V[], inside: V, color: RGB, alpha = 1, flat = false): Poly | null {
  let n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[1]));
  if (Math.hypot(n.x, n.y, n.z) < 1e-9) return null;
  n = unit(n);
  if (dot(n, sub(pts[0], inside)) < 0) n = v3(-n.x, -n.y, -n.z);
  return { pts, n, d: dot(n, pts[0]), color, alpha, flat };
}

const facing = (q: Poly, eye: V) => dot(q.n, eye) > q.d;

/** -1 behind the plane, 1 in front, 0 in it, 2 crossing it. */
function sideOf(q: Poly, n: V, d: number): number {
  let pos = false, neg = false;
  for (const p of q.pts) {
    const s = dot(n, p) - d;
    if (s > EPS) pos = true; else if (s < -EPS) neg = true;
  }
  return pos ? (neg ? 2 : 1) : neg ? -1 : 0;
}

function split(q: Poly, n: V, d: number, same: Poly[], front: Poly[], back: Poly[]) {
  const side = sideOf(q, n, d);
  if (side === 0) same.push(q);
  else if (side === 1) front.push(q);
  else if (side === -1) back.push(q);
  else {
    const f: V[] = [], b: V[] = [];
    q.pts.forEach((a, i) => {
      const c = q.pts[(i + 1) % q.pts.length];
      const sa = dot(n, a) - d, sc = dot(n, c) - d;
      if (sa >= -EPS) f.push(a);
      if (sa <= EPS) b.push(a);
      if ((sa > EPS && sc < -EPS) || (sa < -EPS && sc > EPS)) {
        const t = sa / (sa - sc);
        const m = v3(a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t, a.z + (c.z - a.z) * t);
        f.push(m); b.push(m);
      }
    });
    if (f.length >= 3) front.push({ ...q, pts: f });
    if (b.length >= 3) back.push({ ...q, pts: b });
  }
}

/** `same` holds the faces lying in this plane in the order they were added, so a later one
 *  (an eye on a head) always sits on an earlier one. */
export interface Tree { n: V; d: number; same: Poly[]; front: Tree | null; back: Tree | null }

/** The tree does not depend on the camera, so a still pose is built once and only looked at again. */
export function buildTree(polys: Poly[]): Tree | null {
  if (!polys.length) return null;
  // Try a few faces as the cutting plane; prefer few cuts and even halves.
  let best = polys[0];
  if (polys.length > 3) {
    let bestScore = Infinity;
    const step = Math.max(1, Math.floor(polys.length / (polys.length > 40 ? 7 : 4)));
    const sample = Math.max(1, Math.floor(polys.length / 160));
    for (let c = 0; c < polys.length; c += step) {
      let f = 0, b = 0, cuts = 0;
      for (let i = 0; i < polys.length; i += sample) {
        const s = sideOf(polys[i], polys[c].n, polys[c].d);
        if (s === 2) cuts++; else if (s === 1) f++; else if (s === -1) b++;
      }
      const score = cuts * 5 + Math.abs(f - b);
      if (score < bestScore) { bestScore = score; best = polys[c]; }
    }
  }
  const same: Poly[] = [], front: Poly[] = [], back: Poly[] = [];
  for (const q of polys) if (q === best) same.push(q); else split(q, best.n, best.d, same, front, back);
  return { n: best.n, d: best.d, same, front: buildTree(front), back: buildTree(back) };
}

/** Visits every face that looks at `eye`, far to near. */
export function visit(node: Tree | null, eye: V, draw: (q: Poly) => void): void {
  if (!node) return;
  const near = dot(node.n, eye) > node.d;
  visit(near ? node.back : node.front, eye, draw);
  for (const q of node.same) if (facing(q, eye)) draw(q);
  visit(near ? node.front : node.back, eye, draw);
}

const BOX_FACES = [[4, 5, 7, 6], [0, 2, 3, 1], [1, 3, 7, 5], [0, 4, 6, 2], [2, 3, 7, 6], [0, 1, 5, 4]];

/** The six faces of a box from two opposite corners, each corner passed through `place`. */
export function addBox(out: Poly[], lo: V, hi: V, color: RGB, alpha: number, place?: (p: V) => V): void {
  const v: V[] = [];
  for (let i = 0; i < 8; i++) {
    const p = v3(i & 1 ? hi.x : lo.x, i & 2 ? hi.y : lo.y, i & 4 ? hi.z : lo.z);
    v.push(place ? place(p) : p);
  }
  const mid = v3((v[0].x + v[7].x) / 2, (v[0].y + v[7].y) / 2, (v[0].z + v[7].z) / 2);
  for (const f of BOX_FACES) {
    const q = poly(f.map((i) => v[i]), mid, color, alpha);
    if (q) out.push(q);
  }
}

import type { Person } from "../data/types";

/** Lower case without accents, one character for each original one so matches can be highlighted. */
export function fold(s: string): string {
  return Array.from({ length: s.length }, (_, i) => s[i].normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()[0] ?? s[i]).join("");
}

export const tokens = (q: string) => fold(q).split(/[\s@]+/).filter(Boolean);

/** At most one typo: a wrong, missing, extra or swapped letter. */
export function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

function fieldScore(token: string, field: string): number {
  const f = fold(field);
  if (!f) return 0;
  if (f === token) return 100;
  if (f.startsWith(token)) return 80;
  const words = f.split(/[\s_]+/);
  if (words.some((w) => w.startsWith(token))) return 60;
  if (f.includes(token)) return 40;
  const typo = token.length >= 4 && words.some((w) => nearly(token, w) || nearly(token, w.slice(0, token.length)));
  return typo ? 15 : 0;
}

/** 0 when any word of the search matches nothing. */
export function score(query: string, p: Person): number {
  let sum = 0;
  for (const t of tokens(query)) {
    // A HUSS code only matches from its start, so "12" does not find every code with 12 in it.
    const code = p.code.startsWith(t) ? 70 : 0;
    const best = Math.max(fieldScore(t, p.name) + 2, fieldScore(t, p.username) + 1, code);
    if (best <= 2) return 0;
    sum += best;
  }
  return sum;
}

export interface Piece { text: string; hit: boolean }

export function highlight(value: string, query: string): Piece[] {
  const f = fold(value);
  const hit = new Array<boolean>(value.length).fill(false);
  for (const t of tokens(query)) {
    for (let at = f.indexOf(t); at !== -1; at = f.indexOf(t, at + t.length)) hit.fill(true, at, at + t.length);
  }
  const out: Piece[] = [];
  for (let i = 0; i < value.length; i++) {
    const last = out.at(-1);
    if (last && last.hit === hit[i]) last.text += value[i];
    else out.push({ text: value[i], hit: hit[i] });
  }
  return out;
}

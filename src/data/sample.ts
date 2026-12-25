import { type AvatarConfig, ACCESSORY_SLOTS, BOTTOMS, DEFAULT_AVATAR, FACES, HAIR_COLORS, HAIR_STYLES, PANTS_COLORS, SHIRT_COLORS, SHOES, TOPS } from "../character/avatar";
import { DAY, HOUR, MINUTE } from "../logic/time";
import { type Backend, type Person, type Release, ReadableError } from "./types";

/** Made-up people for local development and the README picture. Never part of the published site. */
const NAMES = [
  "Ines", "Theo", "Sam", "Mika", "Oskar", "Lupe", "Hana", "Bruno", "Yuki", "Noor", "Felix", "Anouk", "Kofi", "Ravi", "Greta", "Tomas",
  "Zuri", "Emil", "Priya", "Marlo", "Suki", "Dara", "Ilan", "Wren", "Nico", "Freya", "Omar", "Lotte", "Kai", "Bea", "Ziggy", "Paloma", "Arlo", "Mei",
];

/** Small seeded generator, so screenshots look the same every time. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function person(name: string, i: number, now: number, openEvery = 9): Person {
  const r = random(i * 977 + 11);
  const n = (count: number) => Math.floor(r() * count);
  const avatar: AvatarConfig = {
    ...DEFAULT_AVATAR, skin: n(7), hair: n(HAIR_STYLES.length), hairColor: n(HAIR_COLORS.length), shirt: n(SHIRT_COLORS.length),
    pants: n(PANTS_COLORS.length), body: n(3), face: n(FACES.length), top: n(TOPS.length), bottom: n(BOTTOMS.length), shoes: n(SHOES.length),
    accessories: ACCESSORY_SLOTS.slice(0, 4).filter(() => r() < 0.3).map((slot) => slot[n(slot.length)]).filter((a) => a !== 26),
  };
  const age = i * i * 0.032 * DAY + (i % 5) * HOUR + 20 * MINUTE;
  const open = i % openEvery === 1;
  const hidden = i % 11 === 6;
  const idle = open ? 40_000 : Math.min(age, (1 + ((i * 7) % 23)) ** 2 * 0.6 * HOUR);
  return {
    uid: `sample${String(i).padStart(3, "0")}`,
    username: `${name.toLowerCase()}_${10 + i}`,
    name,
    code: String(204_131 + i * 7_919),
    status: i % 3 === 0 ? "somewhere in the little world" : "",
    avatar,
    friends: n(9),
    joinedAt: new Date(now - age),
    lastSeen: hidden ? null : new Date(now - idle),
    // Someone whose clock was set back was here long ago.
    online: open && !hidden && Date.now() - now < MINUTE,
  };
}

/** Versions, dates, counts and sizes read from GitHub on 25 December 2026. */
const RELEASES: [string, string, number, number][] = [
  ["1.4.0", "2026-12-24", 6, 96], ["1.3.0", "2026-12-24", 4, 95], ["1.2.0", "2026-12-22", 4, 83], ["1.1.0", "2026-12-17", 4, 83],
  ["1.0.5", "2026-12-16", 5, 81], ["1.0.4", "2026-12-15", 3, 78], ["1.0.3", "2026-12-14", 9, 76], ["1.0.2", "2026-12-14", 3, 76], ["1.0.1", "2026-12-11", 15, 76],
];

/** Older made-up versions, for looking at a long list and at large numbers. */
const OLDER = Array.from({ length: 27 }, (_, i): (typeof RELEASES)[number] => [`0.${27 - i}.0`, `2026-${i < 15 ? "10" : "09"}-${String(28 - (i % 15)).padStart(2, "0")}`, 40 + ((i * 317) % 1900), 70 - i]);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The longest name (30), username (20) and status (60) the Firestore rules accept. */
const LONGEST: Partial<Person>[] = [
  { name: "Maximiliana Wolfeschlegelstein", username: "maximiliana_wolfesch", status: "counting the days until we are back in our own little world!" },
  { name: "Wolfeschlegelsteinhausenberger", username: "wolfeschlegelsteinha" },
];

/** Modes for looking at each state: "" (full), "few", "many", "cut" (more accounts than are loaded), "busy", "empty", "error", "slow", "signin", "denied". */
export function sampleBackend(mode: string): Backend {
  const load = async <T>(value: T): Promise<T> => {
    await wait(mode === "slow" ? 600_000 : 250);
    if (mode === "error") throw new ReadableError("Could not reach Firestore. Check your connection and try again.");
    return value;
  };
  const people = (): Person[] => {
    const now = Date.now();
    if (mode === "empty") return [];
    if (mode === "few") return NAMES.slice(0, 3).map((name, i) => person(name, i, now));
    if (mode === "busy") return NAMES.map((name, i) => ({ ...person(name, i, now, 4), ...LONGEST[(i - 1) / 4] }));
    const count = mode === "many" ? 240 : NAMES.length;
    return Array.from({ length: count }, (_, i) => person(NAMES[i % NAMES.length], i, now - Math.max(0, i - NAMES.length) * HOUR));
  };
  let listener: ((a: { uid: string; label: string } | null) => void) | null = null;
  const account = { uid: "sampleAdmin", label: "you@huss.example" };
  return {
    watchAccount(onChange) {
      listener = onChange;
      queueMicrotask(() => onChange(mode === "signin" ? null : account));
      return () => { listener = null; };
    },
    async signInWithGoogle() { await wait(500); listener?.(account); },
    async signInWithEmail() { await wait(500); throw new ReadableError("That email and password do not match an account."); },
    async signOut() { listener?.(null); },
    async isAdmin() { await wait(100); return mode !== "denied"; },
    loadPeople: async () => { const p = people(); return load({ people: p, total: mode === "cut" ? 6000 : p.length }); },
    loadReleases: () => load(mode === "empty" ? [] : (mode === "many" ? [...RELEASES, ...OLDER] : RELEASES).map(([version, date, downloads, sizeMb]): Release =>
      ({ version, publishedAt: new Date(`${date}T09:00:00`), downloads, sizeMb, url: `https://github.com/m3lloo/huss/releases/tag/v${version}` }))),
  };
}

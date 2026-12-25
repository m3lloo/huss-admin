import {
  type AvatarConfig, ACCESSORIES, BODIES, BOTTOMS, DEFAULT_AVATAR, FACES, HAIR_COLORS, HAIR_STYLES,
  PANTS_COLORS, SHIRT_COLORS, SHOES, SKIN_TONES, TOPS,
} from "../character/avatar";
import type { Person } from "./types";

type Fields = Record<string, unknown>;

/** The app reports every 90 seconds while open; two missed reports mean it was closed (Presence.staleAfter). */
const STALE_AFTER = 200_000;

const isFields = (v: unknown): v is Fields => typeof v === "object" && v !== null;
const text = (v: unknown) => (typeof v === "string" ? v : "");

function date(v: unknown): Date | null {
  return isFields(v) && typeof v.toDate === "function" ? (v.toDate as () => Date)() : null;
}

/** Same rule as the app's AvatarConfig.fromMap: anything out of range becomes 0. */
export function decodeAvatar(raw: unknown): AvatarConfig {
  if (!isFields(raw)) return DEFAULT_AVATAR;
  const pick = (key: string, count: number) => {
    const v = raw[key];
    return Number.isInteger(v) && (v as number) >= 0 && (v as number) < count ? (v as number) : 0;
  };
  const extras = Number.isSafeInteger(raw.extras) && (raw.extras as number) > 0 ? (raw.extras as number) : 0;
  const first = pick("accessory", ACCESSORIES.length);
  // Division, not `>>`: the mask is wider than JavaScript's 32-bit operators.
  const accessories = ACCESSORIES.map((_, i) => i).filter((i) => i > 0 && (i === first || Math.floor(extras / 2 ** i) % 2 === 1));
  return {
    skin: pick("skin", SKIN_TONES.length), hair: pick("hair", HAIR_STYLES.length), hairColor: pick("hairColor", HAIR_COLORS.length),
    shirt: pick("shirt", SHIRT_COLORS.length), pants: pick("pants", PANTS_COLORS.length), accessories,
    body: pick("body", BODIES.length), face: pick("face", FACES.length), top: pick("top", TOPS.length),
    bottom: pick("bottom", BOTTOMS.length), shoes: pick("shoes", SHOES.length),
  };
}

export function toPerson(uid: string, profile: Fields, presence?: Fields, loadedAt = Date.now()): Person {
  const lastSeen = presence && presence.hidden !== true ? date(presence.lastSeen) : null;
  const friends = Number(profile.connectionCount);
  return {
    uid,
    username: text(profile.username),
    name: text(profile.displayName) || text(profile.username) || "No name",
    code: text(profile.hussCode),
    status: text(profile.status),
    avatar: decodeAvatar(profile.avatar),
    friends: Number.isFinite(friends) && friends > 0 ? Math.floor(friends) : 0,
    joinedAt: date(profile.createdAt),
    lastSeen,
    online: lastSeen !== null && presence?.online === true && loadedAt - lastSeen.getTime() < STALE_AFTER,
  };
}

/** What they are wearing, in the app's own words. A dress or gown covers the bottoms. */
export function outfit(a: AvatarConfig): string[] {
  const coversLegs = ["Dress", "Wedding gown", "Sequin gown", "Kimono", "Bear onesie"].includes(TOPS[a.top]);
  return [TOPS[a.top], ...(coversLegs ? [] : [BOTTOMS[a.bottom]]), SHOES[a.shoes], ...a.accessories.map((i) => ACCESSORIES[i])];
}

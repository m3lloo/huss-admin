import { describe, expect, test } from "vitest";
import { decodeAvatar, outfit, toPerson } from "./person";
import { toReleases } from "./releases";

const stamp = (iso: string) => ({ toDate: () => new Date(iso) });

describe("decodeAvatar", () => {
  test("reads every accessory from the mask, past bit 31", () => {
    const a = decodeAvatar({ skin: 3, extras: 2 ** 2 + 2 ** 33 + 2 ** 40 });
    expect(a.skin).toBe(3);
    expect(a.accessories).toEqual([2, 33, 40]);
  });

  test("keeps the single accessory older app versions wrote", () => {
    expect(decodeAvatar({ accessory: 4 }).accessories).toEqual([4]);
    expect(decodeAvatar({ accessory: 4, extras: 2 ** 4 + 2 ** 18 }).accessories).toEqual([4, 18]);
  });

  test("turns broken values into the default instead of crashing", () => {
    const a = decodeAvatar({ skin: 99, hair: -1, top: "x", shoes: 1.5, extras: Number.NaN });
    expect([a.skin, a.hair, a.top, a.shoes, a.accessories]).toEqual([0, 0, 0, 0, []]);
    expect(decodeAvatar(undefined).accessories).toEqual([]);
  });
});

describe("toPerson", () => {
  const profile = { username: "ines_1", displayName: "Ines", hussCode: "123456", status: "hi", connectionCount: 2, createdAt: stamp("2026-12-20T10:00:00Z") };

  test("joins a profile with its presence", () => {
    const p = toPerson("u1", profile, { online: true, hidden: false, lastSeen: stamp("2026-12-25T10:00:00Z") }, Date.parse("2026-12-25T10:01:00Z"));
    expect(p).toMatchObject({ uid: "u1", name: "Ines", friends: 2, online: true });
    expect(p.lastSeen?.toISOString()).toBe("2026-12-25T10:00:00.000Z");
  });

  test("open now needs a fresh report, not just the online flag", () => {
    const online = (at: string, over = {}) => toPerson("u1", profile, { online: true, hidden: false, lastSeen: stamp("2026-12-25T10:00:00Z"), ...over }, Date.parse(at)).online;
    expect(online("2026-12-25T10:03:00Z")).toBe(true);
    expect(online("2026-12-25T10:04:00Z")).toBe(false);
    expect(online("2026-12-25T10:00:10Z", { online: false })).toBe(false);
    expect(online("2026-12-25T10:00:10Z", { lastSeen: null })).toBe(false);
  });

  test("never shows when a person who hides their status was here", () => {
    const p = toPerson("u1", profile, { online: true, hidden: true, lastSeen: stamp("2026-12-25T10:00:00Z") });
    expect(p.lastSeen).toBeNull();
    expect(p.online).toBe(false);
  });

  test("survives a profile with missing fields", () => {
    expect(toPerson("u1", {})).toMatchObject({ name: "No name", friends: 0, joinedAt: null, lastSeen: null });
  });
});

test("outfit leaves out bottoms that a gown covers", () => {
  expect(outfit(decodeAvatar({ top: 16, bottom: 3, shoes: 9, accessory: 27 }))).toEqual(["Wedding gown", "Bridal heels", "Wedding veil"]);
  expect(outfit(decodeAvatar({}))).toEqual(["Tee", "Jeans", "Sneakers"]);
});

test("toReleases counts the apk only and skips drafts", () => {
  const release = (draft: boolean) => ({
    tag_name: "v1.4.0", published_at: "2026-12-24T00:00:00Z", html_url: "https://example.com", draft,
    assets: [{ name: "huss-v1.4.0.apk", size: 95_400_000, download_count: 6 }, { name: "huss-v1.4.0.apk.sha256", size: 80, download_count: 4 }],
  });
  const out = toReleases([release(true), release(false)]);
  expect(out).toHaveLength(1);
  expect(out[0]).toMatchObject({ version: "1.4.0", downloads: 6, sizeMb: 95 });
});

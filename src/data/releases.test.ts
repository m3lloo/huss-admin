import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fetchReleases, savedReleases } from "./releases";

const ANSWER = [{ tag_name: "v1.5.0", published_at: "2026-12-25T04:00:00Z", html_url: "https://example.com", draft: false, assets: [{ name: "huss.apk", size: 96_000_000, download_count: 7 }] }];
const ask = vi.fn<typeof fetch>();
const store = new Map<string, string>();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-25T05:00:00Z") });
  store.clear();
  ask.mockReset().mockImplementation(async () => Response.json(ANSWER));
  vi.stubGlobal("fetch", ask);
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test("asks GitHub again only after three minutes, and gives back the same counts until then", async () => {
  const first = await fetchReleases();
  vi.advanceTimersByTime(2 * 60_000);
  expect(await fetchReleases()).toEqual(first);
  expect(ask).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(2 * 60_000);
  await fetchReleases();
  expect(ask).toHaveBeenCalledTimes(2);
});

test("keeps the last counts when GitHub refuses, and says when it works again", async () => {
  await fetchReleases();
  vi.advanceTimersByTime(10 * 60_000);
  const reset = String(Date.now() / 1000 + 600);
  ask.mockResolvedValue(new Response("", { status: 403, headers: { "x-ratelimit-reset": reset } }));
  await expect(fetchReleases()).rejects.toThrow(/works again at \d\d:\d\d/);
  expect(savedReleases()?.releases[0]).toMatchObject({ version: "1.5.0", downloads: 7, publishedAt: new Date("2026-12-25T04:00:00Z") });
});

test("counts every version when there are more than fit in one answer", async () => {
  const full = Array.from({ length: 100 }, () => ANSWER[0]);
  ask.mockImplementationOnce(async () => Response.json(full)).mockImplementationOnce(async () => Response.json(ANSWER));
  expect(await fetchReleases()).toHaveLength(101);
  expect(ask.mock.calls.map(([url]) => String(url).match(/&page=(\d+)/)?.[1])).toEqual(["1", "2"]);
});

test("a broken or missing memory is ignored", async () => {
  for (const junk of ["", "nonsense", "{}", '{"at":1,"releases":5}']) {
    store.set("huss-admin:releases", junk);
    expect(savedReleases()).toBeNull();
  }
  expect(await fetchReleases()).toHaveLength(1);
});

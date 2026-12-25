import { GITHUB_REPO } from "../config";
import { MINUTE } from "../logic/time";
import { ReadableError, type Release } from "./types";

interface GithubAsset { name: string; size: number; download_count: number }
interface GithubRelease { tag_name: string; published_at: string | null; html_url: string; draft: boolean; assets: GithubAsset[] }

/** Counts only the .apk, not the checksum file beside it. */
export function toReleases(raw: GithubRelease[]): Release[] {
  return raw
    .filter((r) => !r.draft)
    .map((r) => {
      const apks = r.assets.filter((a) => a.name.endsWith(".apk"));
      return {
        version: r.tag_name.replace(/^v/, ""),
        publishedAt: r.published_at ? new Date(r.published_at) : null,
        downloads: apks.reduce((sum, a) => sum + a.download_count, 0),
        sizeMb: apks[0] ? Math.round(apks[0].size / 1_000_000) : null,
        url: r.html_url,
      };
    });
}

/** GitHub answers 60 times an hour for a whole connection, so this page asks at most 20 times. */
const ASK_AGAIN_AFTER = 3 * MINUTE;
const KEY = "huss-admin:releases";

/** The last answer, kept in this browser. Public numbers only. */
export function savedReleases(): { at: number; releases: Release[] } | null {
  try {
    const { at, releases } = JSON.parse(localStorage.getItem(KEY) ?? "") as { at: number; releases: (Omit<Release, "publishedAt"> & { publishedAt: string | null })[] };
    return { at, releases: releases.map((r) => ({ ...r, publishedAt: r.publishedAt ? new Date(r.publishedAt) : null })) };
  } catch {
    return null;
  }
}

function save(releases: Release[]) {
  try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), releases })); } catch { /* A browser without storage just asks again. */ }
}

/** "at 13:41", from the time GitHub sends along with a refusal. */
function untilReset(header: string | null): string {
  const at = new Date(Number(header) * 1000);
  return header && at.getTime() > Date.now() ? `at ${at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "in an hour";
}

/** The most versions GitHub puts in one answer. */
const PER_PAGE = 100;

async function ask(page: number): Promise<GithubRelease[]> {
  let res: Response;
  try {
    res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=${PER_PAGE}&page=${page}`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ReadableError("GitHub did not answer. Check your connection and try again.");
  }
  if (res.status === 403 || res.status === 429) throw new ReadableError(`GitHub allows 60 requests an hour from one connection and they are used up. It works again ${untilReset(res.headers.get("x-ratelimit-reset"))}.`);
  if (!res.ok) throw new ReadableError(`GitHub answered with an error (${res.status}). Try again in a few minutes.`);
  return (await res.json()) as GithubRelease[];
}

export async function fetchReleases(): Promise<Release[]> {
  const last = savedReleases();
  if (last && Math.abs(Date.now() - last.at) < ASK_AGAIN_AFTER) return last.releases;
  const raw: GithubRelease[] = [];
  // Goes on for as long as every answer was full.
  for (let page = 1; raw.length === (page - 1) * PER_PAGE; page++) raw.push(...(await ask(page)));
  const releases = toReleases(raw);
  save(releases);
  return releases;
}

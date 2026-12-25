import { GITHUB_REPO } from "../config";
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

export async function fetchReleases(): Promise<Release[]> {
  let res: Response;
  try {
    res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=100`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ReadableError("GitHub did not answer. Check your connection and try again.");
  }
  if (res.status === 403 || res.status === 429) throw new ReadableError("GitHub allows 60 requests an hour and they are used up. Try again in an hour.");
  if (!res.ok) throw new ReadableError(`GitHub answered with an error (${res.status}). Try again in a few minutes.`);
  return toReleases((await res.json()) as GithubRelease[]);
}

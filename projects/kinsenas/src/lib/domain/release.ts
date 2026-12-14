/**
 * Kinsenas releases on GitHub: which one is newest and which file to download. The repository holds other projects
 * too, so only releases tagged `kinsenas-v<version>` count (for example kinsenas-v0.1.1).
 */

export const RELEASE_TAG_PREFIX = "kinsenas-v";
/** The file names each release carries: the standard edition and the one with payment-notification capture. */
export const APK_ASSET = "kinsenas.apk";
export const CAPTURE_APK_ASSET = "kinsenas-capture.apk";

/** The parts of a GitHub release (GET /repos/{owner}/{repo}/releases) that are used here. */
export type GitHubRelease = {
  tag_name: string;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  assets: { name: string; browser_download_url: string; size: number }[];
};

export type AppRelease = {
  version: string;
  pageUrl: string;
  publishedAt: string | null;
  apk: { url: string; size: number } | null;
  captureApk: { url: string; size: number } | null;
};

/** "0.1.2" (an optional "v" and a "-suffix" are ignored) as numbers; null when it isn't a version. */
export function parseVersion(text: string): [number, number, number] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(text.trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** Whether `candidate` is a later version than `current`. Unreadable versions are never newer. */
export function isNewerVersion(candidate: string, current: string): boolean {
  const next = parseVersion(candidate);
  const now = parseVersion(current);
  if (!next || !now) return false;
  for (let index = 0; index < 3; index += 1) {
    if (next[index] !== now[index]) return next[index] > now[index];
  }
  return false;
}

/** The newest published Kinsenas release that has an APK attached, or null. */
export function latestAppRelease(releases: GitHubRelease[]): AppRelease | null {
  let best: AppRelease | null = null;
  for (const release of releases) {
    if (release.draft || release.prerelease || !release.tag_name.startsWith(RELEASE_TAG_PREFIX)) continue;
    const version = release.tag_name.slice(RELEASE_TAG_PREFIX.length);
    if (!parseVersion(version)) continue;
    const asset = (name: string) => {
      const found = release.assets.find((item) => item.name === name);
      return found ? { url: found.browser_download_url, size: found.size } : null;
    };
    const apk = asset(APK_ASSET);
    if (!apk) continue;
    if (best && !isNewerVersion(version, best.version)) continue;
    best = { version, pageUrl: release.html_url, publishedAt: release.published_at, apk, captureApk: asset(CAPTURE_APK_ASSET) };
  }
  return best;
}

/** "10.3 MB" */
export function formatFileSize(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

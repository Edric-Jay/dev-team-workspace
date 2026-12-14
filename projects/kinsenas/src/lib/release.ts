/**
 * Looks up the newest Kinsenas release on GitHub. Uses the GitHub API rather than a file in the release: the API
 * allows requests from the app (CORS), and a release file download does not. Unauthenticated calls are limited to
 * 60 an hour per network, so a lookup is reused for six hours.
 */
import { Capacitor } from "@capacitor/core";
import { latestAppRelease, type AppRelease, type GitHubRelease } from "@/lib/domain/release";

export const RELEASE_REPO = "Edric-Jay/dev-team-workspace";
export const RELEASES_PAGE = `https://github.com/${RELEASE_REPO}/releases`;
/** This build's version, from package.json (set in next.config.ts). */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0";

const CACHE_KEY = "kinsenas:latest-release";
const CACHE_MS = 6 * 60 * 60 * 1000;

type Cached = { checkedAt: number; release: AppRelease | null };

function readCached(): Cached | null {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as Cached | null;
    return cached && typeof cached.checkedAt === "number" ? cached : null;
  } catch {
    return null;
  }
}

/** The newest release with an APK; null when there is none yet. Throws when GitHub can't be reached. */
export async function fetchLatestRelease({ fresh = false } = {}): Promise<AppRelease | null> {
  const cached = fresh ? null : readCached();
  if (cached && Date.now() - cached.checkedAt < CACHE_MS) return cached.release;
  const response = await fetch(`https://api.github.com/repos/${RELEASE_REPO}/releases?per_page=30`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!response.ok) throw new Error(response.status === 403 ? "GitHub is limiting checks right now. Try again later." : "Couldn't check for updates.");
  const release = latestAppRelease((await response.json()) as GitHubRelease[]);
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ checkedAt: Date.now(), release } satisfies Cached));
  } catch {
    // Storage full or blocked: check again next time.
  }
  return release;
}

/** Running as the installed Android app (the APK). */
export function isAndroidApp(): boolean {
  return Capacitor.isNativePlatform();
}

/** Which APK this is: the capture edition has the notification-capture plugin. */
export function isCaptureEdition(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("NotificationCapture");
}

/** An Android phone or tablet using the website or the installed web app (PWA), not the APK. */
export function isAndroidWeb(): boolean {
  return !Capacitor.isNativePlatform() && typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
}

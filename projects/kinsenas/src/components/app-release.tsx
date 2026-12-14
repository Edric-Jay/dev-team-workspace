"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Download, RefreshCw, Smartphone, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, Card, SectionTitle } from "@/components/ui";
import { formatFileSize, isNewerVersion, type AppRelease } from "@/lib/domain/release";
import { APP_VERSION, RELEASES_PAGE, fetchLatestRelease, isAndroidApp, isAndroidWeb, isCaptureEdition } from "@/lib/release";

const HIDE_GET_APP_KEY = "kinsenas:hide-get-app";
const SKIPPED_UPDATE_KEY = "kinsenas:skipped-update";

type Where = "android-app" | "android-web" | "other";

function whereRunning(): Where {
  if (isAndroidApp()) return "android-app";
  if (isAndroidWeb()) return "android-web";
  return "other";
}

const noSubscribe = () => () => undefined;

/** Where the app is running (null while rendering on the server) and the newest release; quiet when GitHub can't be reached. */
function useAppRelease() {
  const where = useSyncExternalStore<Where | null>(noSubscribe, whereRunning, () => null);
  const [release, setRelease] = useState<AppRelease | null>(null);
  useEffect(() => {
    if (where !== "android-app" && where !== "android-web") return;
    let cancel = false;
    fetchLatestRelease()
      .then((latest) => {
        if (!cancel) setRelease(latest);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [where]);
  return { where, release, setRelease };
}

function readFlag(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeFlag(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not stored: the banner returns next time.
  }
}

/** The file this phone should get: the capture APK updates the capture edition, the standard one everything else. */
function apkFor(release: AppRelease) {
  return isCaptureEdition() && release.captureApk ? release.captureApk : release.apk;
}

/**
 * Above every page: in the Android app, "Update available" when a newer release is out (until it is installed or
 * skipped); on an Android browser or the web app, an offer of the Android app (until dismissed).
 */
export function AppReleaseBanner() {
  const { where, release } = useAppRelease();
  const [dismissed, setDismissed] = useState<string | null>(null);
  // Read only once a release has loaded, which is always after the first render in the browser.
  const stored = release ? readFlag(where === "android-app" ? SKIPPED_UPDATE_KEY : HIDE_GET_APP_KEY) : null;
  const hidden = dismissed ?? stored;
  const file = release ? apkFor(release) : null;
  const update = where === "android-app" && release && file && isNewerVersion(release.version, APP_VERSION) && hidden !== release.version;
  const offer = where === "android-web" && release && file && hidden !== "yes";
  const show = Boolean(update || offer);

  return (
    <AnimatePresence initial={false}>
      {show && release && file ? (
        <motion.div
          key="app-release"
          role="status"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary-soft px-4 py-3 text-sm">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              {update ? <RefreshCw aria-hidden="true" className="h-4 w-4" /> : <Smartphone aria-hidden="true" className="h-4 w-4" />}
            </span>
            <div className="grid min-w-0 flex-1 gap-2">
              <div>
                <p className="font-semibold">{update ? `Kinsenas ${release.version} is available` : "Get the Kinsenas Android app"}</p>
                <p className="text-xs text-muted-foreground">
                  {update
                    ? isCaptureEdition()
                      ? `You have ${APP_VERSION}. This edition installs over USB (adb install -r), so your data stays.`
                      : `You have ${APP_VERSION}. Install it over this one; your data stays.`
                    : "Home screen widget, receipt sharing and payday reminders."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <a href={file.url} target="_blank" rel="noopener noreferrer">
                    <Download aria-hidden="true" /> {update ? "Download update" : "Download APK"} ({formatFileSize(file.size)})
                  </a>
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <a href={release.pageUrl} target="_blank" rel="noopener noreferrer">What&apos;s new</a>
                </Button>
              </div>
            </div>
            <button
              type="button"
              aria-label={update ? `Skip version ${release.version}` : "Don't show again"}
              className="-m-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => {
                const value = update ? release.version : "yes";
                writeFlag(update ? SKIPPED_UPDATE_KEY : HIDE_GET_APP_KEY, value);
                setDismissed(value);
              }}
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Settings → App: this version and an update check in the Android app; the download everywhere else. */
export function AndroidAppCard() {
  const { where, release, setRelease } = useAppRelease();
  const [checked, setChecked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function checkNow() {
    setError(null);
    try {
      const latest = await fetchLatestRelease({ fresh: true });
      setRelease(latest);
      setChecked(!latest || !isNewerVersion(latest.version, APP_VERSION) ? "You have the latest version." : null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't check for updates.");
    }
  }
  // Off Android the card still loads the release once, so the link shows the real file.
  useEffect(() => {
    if (where !== "other") return;
    fetchLatestRelease().then(setRelease).catch(() => undefined);
  }, [where, setRelease]);

  if (!where) return null;
  const file = release ? apkFor(release) : null;
  const newer = Boolean(release && isNewerVersion(release.version, APP_VERSION));

  return (
    <Card aria-labelledby="android-app-title">
      <SectionTitle id="android-app-title">Android app</SectionTitle>
      {where === "android-app" ? (
        <>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Version {APP_VERSION}{isCaptureEdition() ? " (payment notifications edition)" : ""}.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {newer && release && file ? (
              <Button asChild>
                <a href={file.url} target="_blank" rel="noopener noreferrer">
                  <Download aria-hidden="true" /> Download {release.version} ({formatFileSize(file.size)})
                </a>
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={checkNow}>
              <RefreshCw aria-hidden="true" /> Check for updates
            </Button>
          </div>
          <p role="status" className="mt-2 text-xs text-muted-foreground">{checked}</p>
          {error ? <p role="alert" className="mt-1 text-xs text-negative">{error}</p> : null}
        </>
      ) : (
        <>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {where === "android-web"
              ? "Adds a home screen widget, receipt sharing and payday reminders. Your workspace syncs when you sign in."
              : "For Android phones. Open this page on your phone to download it there."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild variant={where === "android-web" ? "default" : "outline"}>
              <a href={file?.url ?? RELEASES_PAGE} target="_blank" rel="noopener noreferrer">
                <Download aria-hidden="true" /> {file && release ? `Download APK ${release.version} (${formatFileSize(file.size)})` : "Get the APK"}
              </a>
            </Button>
          </div>
          <details className="mt-3 text-xs text-muted-foreground">
            <summary className="cursor-pointer font-medium text-foreground">How to install</summary>
            <ol className="mt-2 grid list-decimal gap-1 pl-4">
              <li>Tap Download APK, then open the file when it finishes.</li>
              <li>If Android asks, allow installs from your browser (&quot;Install unknown apps&quot;).</li>
              <li>If Play Protect asks to scan the app, scan it or tap &quot;Install anyway&quot;.</li>
              <li>Open Kinsenas and sign in, or restore a backup from Settings → Data.</li>
            </ol>
          </details>
        </>
      )}
    </Card>
  );
}

"use client";

/**
 * Android-only work for a signed-in (or sample) workspace: keeps bill and payday notifications in step with
 * the data, opens the page a tapped notification points to, and opens files shared to Kinsenas. Renders
 * nothing; in a browser every call is a no-op.
 */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/components/workspace";
import { onReminderTapped, REMINDERS_CHANGED, syncReminders } from "@/lib/native/reminders";
import { onShared, sharedKind, takeSharedFiles } from "@/lib/native/share";

export function NativeBridge() {
  const { mode, data, openDialog } = useWorkspace();
  const router = useRouter();
  const ready = (mode === "user" || mode === "sample") && data !== null;
  const [settingsVersion, setSettingsVersion] = useState(0);

  useEffect(() => {
    const changed = () => setSettingsVersion((value) => value + 1);
    window.addEventListener(REMINDERS_CHANGED, changed);
    return () => window.removeEventListener(REMINDERS_CHANGED, changed);
  }, []);

  // Planned again whenever the data or the settings change (debounced: saving several rows is one sync).
  useEffect(() => {
    if (!ready || !data) return;
    const timer = window.setTimeout(() => void syncReminders(data).catch(() => undefined), 800);
    return () => window.clearTimeout(timer);
  }, [ready, data, settingsVersion]);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    void onReminderTapped((route) => router.push(route)).then((off) => (cancelled ? off() : (stop = off)));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [router]);

  useEffect(() => {
    if (!ready) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    const open = async () => {
      const files = await takeSharedFiles().catch(() => [] as File[]);
      if (cancelled || files.length === 0) return;
      openDialog(sharedKind(files) === "images" ? { kind: "shared", files } : { kind: "import", files });
    };
    // A share that launched the app waits until the workspace is ready; later shares arrive as events.
    void open();
    void onShared(() => void open()).then((off) => (cancelled ? off() : (stop = off)));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [ready, openDialog]);

  return null;
}

/**
 * Notification capture through the app's own NotificationCapture plugin (NotificationCapturePlugin.java). Only
 * in the Android app; everything stays on the phone.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import type { CapturedNotification } from "@/lib/domain/notification-parse";

export type CaptureStatus = { access: boolean; enabled: boolean; ignored: string[] };

const Capture = registerPlugin<{
  status(): Promise<CaptureStatus>;
  setEnabled(options: { enabled: boolean }): Promise<void>;
  openSettings(): Promise<void>;
  list(): Promise<{ items: CapturedNotification[] }>;
  remove(options: { id: string }): Promise<void>;
  ignoreApp(options: { pkg: string }): Promise<void>;
  unignoreApp(options: { pkg: string }): Promise<void>;
  addListener(event: "captured", listener: () => void): Promise<PluginListenerHandle>;
}>("NotificationCapture");

export const CAPTURE_CHANGED = "kinsenas-capture-changed";

export function captureSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("NotificationCapture");
}

const changed = () => window.dispatchEvent(new Event(CAPTURE_CHANGED));

export async function captureStatus(): Promise<CaptureStatus | null> {
  return captureSupported() ? Capture.status() : null;
}

export async function setCaptureEnabled(enabled: boolean) {
  await Capture.setEnabled({ enabled });
  changed();
}

export async function openCaptureSettings() {
  await Capture.openSettings();
}

export async function listCaptured(): Promise<CapturedNotification[]> {
  if (!captureSupported()) return [];
  const { items } = await Capture.list();
  return Array.isArray(items) ? [...items].sort((a, b) => b.postedAt - a.postedAt) : [];
}

export async function removeCaptured(id: string) {
  if (!captureSupported()) return;
  await Capture.remove({ id });
  changed();
}

export async function ignoreCaptureApp(pkg: string) {
  await Capture.ignoreApp({ pkg });
  changed();
}

export async function unignoreCaptureApp(pkg: string) {
  await Capture.unignoreApp({ pkg });
  changed();
}

export async function onCaptured(listener: () => void): Promise<() => void> {
  if (!captureSupported()) return () => undefined;
  const handle = await Capture.addListener("captured", listener);
  return () => void handle.remove();
}

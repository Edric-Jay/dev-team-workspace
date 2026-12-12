/**
 * Files shared to Kinsenas from other Android apps, through the app's own ShareInbox plugin
 * (android/app/src/main/java/app/kinsenas/ShareInboxPlugin.java). The plugin copies each file into the app's
 * cache; it is read here and the copies deleted. In a browser there is nothing to receive.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

type SharedEntry = { path: string; name: string; type: string; size: number };

type ShareInboxPlugin = {
  take(): Promise<{ files: SharedEntry[] }>;
  clear(): Promise<void>;
  addListener(event: "shared", listener: () => void): Promise<PluginListenerHandle>;
};

const ShareInbox = registerPlugin<ShareInboxPlugin>("ShareInbox");

export function shareSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("ShareInbox");
}

const TYPES: Record<string, string> = { pdf: "application/pdf", csv: "text/csv", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

/** The files waiting since the last call, as File objects; empty when there are none. */
export async function takeSharedFiles(): Promise<File[]> {
  if (!shareSupported()) return [];
  const { files } = await ShareInbox.take();
  if (files.length === 0) return [];
  const read: File[] = [];
  for (const entry of files) {
    try {
      const response = await fetch(Capacitor.convertFileSrc(`file://${entry.path}`));
      const blob = await response.blob();
      const extension = entry.name.split(".").pop()?.toLowerCase() ?? "";
      read.push(new File([blob], entry.name, { type: entry.type || TYPES[extension] || blob.type }));
    } catch {
      // A file that can't be read is left out; the others still open.
    }
  }
  await ShareInbox.clear().catch(() => undefined);
  return read;
}

export async function onShared(listener: () => void): Promise<() => void> {
  if (!shareSupported()) return () => undefined;
  const handle = await ShareInbox.addListener("shared", listener);
  return () => void handle.remove();
}

export type SharedKind = "statement" | "images" | "mixed";

/** What was shared: one PDF or CSV (a statement), only images (receipt or screenshots), or a mix. */
export function sharedKind(files: File[]): SharedKind {
  const image = (file: File) => /^image\//.test(file.type) || /\.(png|jpe?g|webp|heic)$/i.test(file.name);
  if (files.length > 0 && files.every(image)) return "images";
  if (files.length === 1) return "statement";
  return "mixed";
}

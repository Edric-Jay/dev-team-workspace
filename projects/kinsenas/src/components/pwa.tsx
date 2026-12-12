"use client";

import { Download } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/* The browser fires beforeinstallprompt once, often before Settings opens, so it is kept here. */
let pendingPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function setPrompt(next: InstallPromptEvent | null) {
  pendingPrompt = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True inside the Android app, where the page is bundled and needs no service worker. */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const bridge = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(bridge?.isNativePlatform?.());
}

/** Registers the service worker in production web builds and remembers the install prompt. */
export function PwaSetup() {
  useEffect(() => {
    if (isNativeApp()) return;
    const capture = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const installed = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
        /* The app works without it; it only loses offline start and install. */
      });
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return null;
}

/** Shows "Install app" only when the browser offers installation. */
export function InstallAppButton() {
  const prompt = useSyncExternalStore(subscribe, () => pendingPrompt, () => null);
  if (!prompt) return null;
  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  }
  return (
    <Button type="button" variant="outline" onClick={install}>
      <Download aria-hidden="true" /> Install app
    </Button>
  );
}

/** Sends the widget summary to the Android home screen widget (KinsenasWidget.java). No-op in a browser. */
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import type { WidgetSummary } from "@/lib/domain/widget";

export type WidgetAction = "expense" | "scan";

const HomeWidget = registerPlugin<{
  update(summary: WidgetSummary): Promise<void>;
  takeAction(): Promise<{ action: WidgetAction | null }>;
  addListener(event: "action", listener: () => void): Promise<PluginListenerHandle>;
}>("HomeWidget");

const supported = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("HomeWidget");

/** The widget button that opened the app ("+ Expense" or "Scan receipt"), once; null when there is none. */
export async function takeWidgetAction(): Promise<WidgetAction | null> {
  if (!supported()) return null;
  const { action } = await HomeWidget.takeAction();
  return action === "expense" || action === "scan" ? action : null;
}

export async function onWidgetAction(listener: () => void): Promise<() => void> {
  if (!supported()) return () => undefined;
  const handle = await HomeWidget.addListener("action", listener);
  return () => void handle.remove();
}

let last = "";

export async function updateWidget(summary: WidgetSummary): Promise<void> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("HomeWidget")) return;
  const json = JSON.stringify(summary);
  if (json === last) return;
  last = json;
  await HomeWidget.update(summary);
}

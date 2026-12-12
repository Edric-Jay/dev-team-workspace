/**
 * Bill and payday notifications in the Android app, through @capacitor/local-notifications. Settings are kept
 * on this device (notifications are per device). In a browser nothing is scheduled.
 */
import { Capacitor } from "@capacitor/core";
import { cleanReminderSettings, planReminders, type ReminderSettings } from "@/lib/domain/reminders";
import type { WorkspaceData } from "@/lib/domain/types";

const KEY = "kinsenas.reminders";
export const REMINDERS_CHANGED = "kinsenas-reminders-changed";

export function remindersSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("LocalNotifications");
}

export function readReminderSettings(): ReminderSettings {
  try {
    return cleanReminderSettings(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    return cleanReminderSettings({});
  }
}

export function writeReminderSettings(settings: ReminderSettings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event(REMINDERS_CHANGED));
}

/** Asks Android for permission to show notifications; true when allowed. */
export async function allowNotifications(): Promise<boolean> {
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  let status = await LocalNotifications.checkPermissions();
  if (status.display === "prompt" || status.display === "prompt-with-rationale") status = await LocalNotifications.requestPermissions();
  return status.display === "granted";
}

function localNow(): { date: string; time: string } {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return { date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, time: `${pad(now.getHours())}:${pad(now.getMinutes())}` };
}

/** "YYYY-MM-DDTHH:MM" as a local Date. */
function localDate(at: string): Date {
  const [date, time] = at.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

/** Replaces every scheduled Kinsenas notification with the current plan. Returns how many were scheduled. */
export async function syncReminders(data: WorkspaceData): Promise<number> {
  if (!remindersSupported()) return 0;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const settings = readReminderSettings();
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) {
    await LocalNotifications.cancel({ notifications: pending.notifications.map((item) => ({ id: item.id })) });
  }
  if (!settings.enabled) return 0;
  const status = await LocalNotifications.checkPermissions();
  if (status.display !== "granted") return 0;
  const plan = planReminders(data, settings, localNow());
  if (plan.length === 0) return 0;
  await LocalNotifications.schedule({
    notifications: plan.map((item) => ({
      id: item.id,
      title: item.title,
      body: item.body,
      schedule: { at: localDate(item.at), allowWhileIdle: true },
      extra: { route: item.route },
    })),
  });
  return plan.length;
}

/** Calls `open` with the page a tapped notification points to. */
export async function onReminderTapped(open: (route: string) => void): Promise<() => void> {
  if (!remindersSupported()) return () => undefined;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const handle = await LocalNotifications.addListener("localNotificationActionPerformed", (event) => {
    const route = (event.notification.extra as { route?: unknown } | undefined)?.route;
    if (typeof route === "string" && route.startsWith("/")) open(route);
  });
  return () => void handle.remove();
}

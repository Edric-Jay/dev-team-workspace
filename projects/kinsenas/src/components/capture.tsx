"use client";

import { BellDot, Settings2 } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { useCallback, useEffect, useId, useState, useSyncExternalStore } from "react";
import { Badge, Button, Card, SectionTitle, Switch } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { formatMoney } from "@/lib/domain/money";
import { parseNotification, type CapturedNotification } from "@/lib/domain/notification-parse";
import {
  CAPTURE_CHANGED,
  captureStatus,
  captureSupported,
  ignoreCaptureApp,
  listCaptured,
  onCaptured,
  openCaptureSettings,
  removeCaptured,
  setCaptureEnabled,
  unignoreCaptureApp,
  type CaptureStatus,
} from "@/lib/native/capture";

/** Re-reads `load` on mount, when capture changes, when a notification is captured, and when the app returns to the screen. */
function useCaptureData<T>(load: () => Promise<T>, initial: T): T {
  const [value, setValue] = useState<T>(initial);
  const refresh = useCallback(() => void load().then(setValue).catch(() => undefined), [load]);
  useEffect(() => {
    refresh();
    const visible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener(CAPTURE_CHANGED, refresh);
    document.addEventListener("visibilitychange", visible);
    let stop: (() => void) | undefined;
    let cancelled = false;
    void onCaptured(refresh).then((off) => (cancelled ? off() : (stop = off)));
    return () => {
      cancelled = true;
      stop?.();
      window.removeEventListener(CAPTURE_CHANGED, refresh);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh]);
  return value;
}

const useSupported = () => useSyncExternalStore(() => () => undefined, captureSupported, () => false);

/** Settings card: opt in to reading payment notifications, on this phone only. */
export function CaptureSettingsCard() {
  const formId = useId();
  const supported = useSupported();
  const native = useSyncExternalStore(() => () => undefined, () => Capacitor.isNativePlatform(), () => false);
  const status = useCaptureData<CaptureStatus | null>(captureStatus, null);
  const items = useCaptureData<CapturedNotification[]>(listCaptured, []);
  const appNames = new Map(items.map((item) => [item.pkg, item.app]));
  return (
    <Card aria-labelledby={`${formId}-title`}>
      <SectionTitle id={`${formId}-title`}>Payment notifications</SectionTitle>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Kinsenas can read payment notifications from GCash, your bank and other apps (&ldquo;You paid ₱120.00 to…&rdquo;) and list each one on Transactions for you to add with one tap. Only notifications with a peso amount are kept, never codes or OTPs, and they stay on this phone. Nothing is added until you confirm it.
      </p>
      {!supported ? (
        <p className="mt-3 rounded-xl bg-surface-muted px-3 py-2 text-sm text-muted-foreground">
          {native
            ? "This edition of the app leaves it out, because Android blocks apps that read notifications from installing from a file. It is in the capture edition (kinsenas-capture-debug.apk), installed from a computer over USB."
            : "This works in the Kinsenas Android app (capture edition)."}
        </p>
      ) : status ? (
        <div className="mt-3 grid gap-3">
          <Switch
            checked={status.enabled}
            onCheckedChange={(checked) => void setCaptureEnabled(checked)}
            label="Capture payment notifications"
          />
          {status.enabled && !status.access ? (
            <div className="grid gap-2 rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning">
              <p>Android needs to let Kinsenas read notifications. In the list that opens, turn on &ldquo;Kinsenas payment capture&rdquo;, then come back.</p>
              <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={() => void openCaptureSettings()}>
                <Settings2 aria-hidden="true" /> Open Android settings
              </Button>
            </div>
          ) : null}
          {status.enabled && status.access ? <Badge tone="positive" className="w-fit">On: listening for payment notifications</Badge> : null}
          {!status.enabled && status.access ? (
            <div className="grid gap-2 text-sm text-muted-foreground">
              <p>Capture is off and nothing is kept. Android still lets Kinsenas see notifications; you can take that away too.</p>
              <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={() => void openCaptureSettings()}>
                <Settings2 aria-hidden="true" /> Turn off notification access
              </Button>
            </div>
          ) : null}
          {status.ignored.length > 0 ? (
            <div className="grid gap-1.5">
              <h3 className="text-xs font-semibold text-muted-foreground">Ignored apps</h3>
              <ul className="grid gap-1">
                {status.ignored.map((pkg) => (
                  <li key={pkg} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">{appNames.get(pkg) ?? pkg}</span>
                    <Button type="button" size="sm" variant="ghost" onClick={() => void unignoreCaptureApp(pkg)}>Capture again</Button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function timeLabel(postedAt: number): string {
  return new Date(postedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Transactions page: captured payment notifications waiting to be added. */
export function CapturedList() {
  const workspace = useWorkspace();
  const supported = useSupported();
  const items = useCaptureData<CapturedNotification[]>(listCaptured, []);
  const currency = workspace.data?.currency ?? "PHP";
  if (!supported || items.length === 0) return null;
  return (
    <Card aria-labelledby="captured-title">
      <div className="flex items-center gap-2">
        <BellDot aria-hidden="true" className="h-4 w-4 text-primary" />
        <SectionTitle id="captured-title">From notifications ({items.length})</SectionTitle>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">Payments seen in your notifications. Add opens the form filled in; nothing is saved until you confirm.</p>
      <ul className="mt-2">
        {items.slice(0, 20).map((item) => {
          const draft = parseNotification(item);
          return (
            <li key={item.id} className="grid gap-2 border-b border-border py-2.5 last:border-b-0">
              <div className="flex min-w-0 items-start gap-2">
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <span className="truncate text-sm font-medium">{draft?.payee || item.title || item.app}</span>
                  <span className="truncate text-xs text-muted-foreground">{item.app} · {timeLabel(item.postedAt)}</span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">{item.text}</span>
                </div>
                {draft ? (
                  <span className={draft.type === "income" ? "amount shrink-0 text-sm font-semibold text-positive" : "amount shrink-0 text-sm font-semibold"}>
                    {draft.type === "income" ? "+" : "−"}{formatMoney(draft.amount, currency)}
                  </span>
                ) : null}
              </div>
              {draft?.unsure ? <p className="text-xs font-semibold text-warning">Money in or out wasn&apos;t clear; check the type.</p> : null}
              <div className="flex flex-wrap gap-1">
                {draft ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      workspace.openDialog({
                        kind: draft.type,
                        captureId: item.id,
                        prefill: { amount: draft.amount, date: draft.date, payee: draft.payee, note: `From ${item.app} notification` },
                      })
                    }
                  >
                    Add
                  </Button>
                ) : null}
                <Button type="button" size="sm" variant="ghost" onClick={() => void removeCaptured(item.id)}>Dismiss</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => void ignoreCaptureApp(item.pkg)}>Ignore {item.app}</Button>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

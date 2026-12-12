"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { DatabaseBackup, FileText, Upload } from "lucide-react";
import { backupCounts, isEmptyWorkspace, parseBackup, serializeBackup, type Backup } from "@/lib/domain/backup";
import { todayISO } from "@/lib/domain/dates";
import type { WorkspaceData } from "@/lib/domain/types";
import { Button } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";

const COUNT_LABELS: Record<keyof ReturnType<typeof backupCounts>, string> = {
  paydays: "Paydays",
  accounts: "Accounts",
  categories: "Categories",
  buckets: "Budget buckets",
  bucketSettings: "Bucket limits",
  transactions: "Transactions",
  splits: "Split lines",
  savedExpenses: "Pinned expenses",
  bills: "Bills",
  billPayments: "Bill payment marks",
  plans: "Payday plans",
  goals: "Savings goals",
};

function download(data: WorkspaceData) {
  const blob = new Blob([serializeBackup(data, new Date().toISOString())], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `kinsenas-backup-${todayISO()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Period report link, backup download, and restore with a preview that writes nothing until confirmed. */
export function BackupActions({ data }: { data: WorkspaceData }) {
  const workspace = useWorkspace();
  const inputId = useId();
  const [pending, setPending] = useState<Backup | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const empty = isEmptyWorkspace(data);

  async function choose(file: File | undefined) {
    setPending(null);
    setMessage(null);
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (parsed.ok) setPending(parsed.backup);
    else setMessage(parsed.error);
  }

  async function restore() {
    if (!pending) return;
    setBusy(true);
    const result = await workspace.restoreBackup(pending);
    setBusy(false);
    if (result.ok) {
      setPending(null);
      setMessage("Backup restored.");
    } else setMessage(result.error);
  }

  return (
    <div className="mt-4 grid gap-3 border-t border-border pt-4">
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/report"><FileText aria-hidden="true" /> Export period report</Link>
        </Button>
        <Button type="button" variant="outline" onClick={() => download(data)}><DatabaseBackup aria-hidden="true" /> Download backup</Button>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={inputId} className="inline-flex items-center gap-2 text-sm font-medium">
          <Upload aria-hidden="true" className="h-4 w-4" /> Restore backup
        </label>
        <input
          id={inputId}
          type="file"
          accept="application/json,.json"
          disabled={!empty}
          aria-describedby={`${inputId}-hint`}
          className="text-sm file:mr-3 file:rounded-xl file:border file:border-border file:bg-surface file:px-3 file:py-2 file:text-sm disabled:opacity-50"
          onChange={(event) => void choose(event.target.files?.[0])}
        />
        <p id={`${inputId}-hint`} className="text-xs text-muted-foreground">
          {empty
            ? "Restore works only into an empty workspace in this version. You see what the file holds before anything is written."
            : "Restore works only into an empty workspace in this version, and this workspace already has records."}
        </p>
      </div>
      {pending ? (
        <div className="grid gap-2 rounded-lg border border-border p-3">
          <p className="text-sm font-medium">
            Backup from {pending.exportedAt ? new Date(pending.exportedAt).toLocaleString() : "an unknown date"} · {pending.data.currency}
          </p>
          <ul className="grid grid-cols-2 gap-x-4 text-xs text-muted-foreground">
            {Object.entries(backupCounts(pending.data)).map(([key, count]) => (
              <li key={key}>{COUNT_LABELS[key as keyof typeof COUNT_LABELS]}: {count}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void restore()}>Restore these records</Button>
            <Button type="button" variant="ghost" onClick={() => setPending(null)}>Cancel</Button>
          </div>
        </div>
      ) : null}
      {message ? <p role="status" className="text-sm">{message}</p> : null}
    </div>
  );
}

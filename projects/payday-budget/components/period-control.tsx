"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthYear, formatPeriodLabel, todayISO } from "@/lib/domain/dates";
import { nextPeriod, paydayWorkspaceState, previousPeriod } from "@/lib/domain/periods";
import { Button } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";

export function PeriodControl() {
  const workspace = useWorkspace();
  const period = workspace.period;
  const paydays = workspace.data?.paydays ?? [];
  const canGoNext = period ? nextPeriod(paydays, period) !== null : false;
  const canGoPrevious = period ? previousPeriod(paydays, period) !== null : false;
  const emptyPayday = period ? null : paydayWorkspaceState(paydays, todayISO());

  function movePeriod(direction: -1 | 1) {
    if (!period) return;
    const next = direction < 0 ? previousPeriod(paydays, period) : nextPeriod(paydays, period);
    if (next) workspace.setPeriodStart(next.start);
  }

  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="flex min-w-0 flex-nowrap items-center gap-2">
        <div className="flex h-10 min-w-0 flex-1 items-center rounded-xl border border-border bg-surface md:flex-none">
          <button
            type="button"
            aria-label="Previous payday period"
            title="Previous payday period"
            disabled={!canGoPrevious}
            onClick={() => movePeriod(-1)}
            className="inline-flex h-full w-10 shrink-0 items-center justify-center rounded-l-xl text-muted-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          </button>
          <p aria-live="polite" className="amount min-w-0 flex-1 truncate border-x border-border px-3 text-center text-sm font-medium md:min-w-48">
            {period ? formatPeriodLabel(period.start, period.end) : "No payday yet"}
          </p>
          <button
            type="button"
            aria-label="Next payday period"
            title="Next payday period"
            disabled={!canGoNext}
            onClick={() => movePeriod(1)}
            className="inline-flex h-full w-10 shrink-0 items-center justify-center rounded-r-xl text-muted-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
          >
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <Button type="button" variant="outline" className="w-10 px-0 sm:w-auto sm:px-4" aria-label="Edit paydays" title="Edit paydays" onClick={() => workspace.openDialog({ kind: "schedule" })}>
          <CalendarDays aria-hidden="true" />
          <span className="hidden sm:inline">Edit paydays</span>
        </Button>
      </div>
      {emptyPayday && emptyPayday.kind !== "ready" ? (
        <p className="text-xs text-muted-foreground">
          {emptyPayday.kind === "set-next"
            ? `Add a ${formatMonthYear(emptyPayday.year, emptyPayday.month)} payday to close this period.`
            : `Save a payday for ${formatMonthYear(emptyPayday.year, emptyPayday.month)}.`}
        </p>
      ) : null}
    </div>
  );
}

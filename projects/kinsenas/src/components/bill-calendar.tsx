"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, CircleAlert, CircleDashed, CircleDot, SkipForward, type LucideIcon } from "lucide-react";
import { billCalendar, type CalendarState } from "@/lib/domain/bills";
import { addMonths, formatDisplayDate, formatMonthYear, parseISODate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import type { WorkspaceData } from "@/lib/domain/types";
import { Button } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { cn } from "@/lib/utils";

const WEEKDAYS = [
  { short: "S", long: "Sunday" },
  { short: "M", long: "Monday" },
  { short: "T", long: "Tuesday" },
  { short: "W", long: "Wednesday" },
  { short: "T", long: "Thursday" },
  { short: "F", long: "Friday" },
  { short: "S", long: "Saturday" },
];

/** Each state has an icon and a word as well as a color, so it never relies on color alone. */
export const CALENDAR_STATES: Record<CalendarState, { label: string; icon: LucideIcon; className: string }> = {
  overdue: { label: "Overdue", icon: CircleAlert, className: "bg-negative-soft text-negative" },
  partly: { label: "Partly paid", icon: CircleDot, className: "bg-warning-soft text-warning" },
  upcoming: { label: "Upcoming", icon: CircleDashed, className: "bg-primary-soft text-primary" },
  paid: { label: "Paid", icon: Check, className: "bg-positive-soft text-positive" },
  skipped: { label: "Skipped", icon: SkipForward, className: "bg-surface-muted text-muted-foreground" },
};

export function BillCalendar({ data, today }: { data: WorkspaceData; today: string }) {
  const workspace = useWorkspace();
  const start = parseISODate(today);
  const [month, setMonth] = useState({ year: start.y, month: start.m });
  const days = billCalendar(data, month.year, month.month, today);
  const firstWeekday = new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay();
  const cells: (typeof days[number] | null)[] = [...Array.from({ length: firstWeekday }, () => null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
  const title = formatMonthYear(month.year, month.month);
  const captionId = `bill-calendar-${month.year}-${month.month}`;

  function shift(offset: number) {
    setMonth((current) => addMonths(current.year, current.month, offset));
  }

  return (
    <div className="mt-3 grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="icon" aria-label="Previous month" onClick={() => shift(-1)}>
          <ChevronLeft aria-hidden="true" />
        </Button>
        <p id={captionId} className="text-sm font-medium" aria-live="polite">{title}</p>
        <Button type="button" variant="ghost" size="icon" aria-label="Next month" onClick={() => shift(1)}>
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <table className="w-full table-fixed border-collapse text-xs" aria-labelledby={captionId}>
        <thead>
          <tr>
            {WEEKDAYS.map((day) => (
              <th key={day.long} scope="col" className="py-1 font-medium text-muted-foreground">
                <abbr title={day.long} className="no-underline">{day.short}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, index) => (
            <tr key={index}>
              {week.map((cell, column) => {
                if (!cell) return <td key={`empty-${column}`} className="h-16 border border-border bg-surface-muted/40" />;
                const day = parseISODate(cell.date).d;
                return (
                  <td key={cell.date} className={cn("h-16 border border-border p-0.5 align-top", cell.date === today && "bg-primary-soft/40")}>
                    <span className={cn("block px-0.5 text-[11px]", cell.date === today ? "font-semibold text-primary" : "text-muted-foreground")}>
                      {day}
                      {cell.date === today ? <span className="sr-only"> (today)</span> : null}
                    </span>
                    <ul className="grid gap-0.5">
                      {cell.items.map((item) => {
                        const state = CALENDAR_STATES[item.state];
                        const Icon = state.icon;
                        const label = `${item.bill.name}, ${formatMoney(item.bill.expectedAmount, data.currency)}, ${state.label}, due ${formatDisplayDate(item.date)}`;
                        return (
                          <li key={item.bill.id}>
                            <button
                              type="button"
                              aria-label={label}
                              title={label}
                              className={cn(
                                "flex min-h-6 w-full min-w-0 items-center gap-0.5 rounded px-0.5 text-left text-[10px] leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                state.className,
                              )}
                              onClick={() =>
                                item.state === "skipped"
                                  ? workspace.openDialog({ kind: "bill", id: item.bill.id })
                                  : workspace.openDialog({ kind: "link-bill", billId: item.bill.id, occurrenceDate: item.date })
                              }
                            >
                              <Icon aria-hidden="true" className="h-3 w-3 shrink-0" />
                              <span className="hidden truncate sm:inline">{item.bill.name}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
        {(Object.keys(CALENDAR_STATES) as CalendarState[]).map((key) => {
          const state = CALENDAR_STATES[key];
          const Icon = state.icon;
          return (
            <li key={key} className="inline-flex items-center gap-1">
              <span className={cn("inline-flex h-4 w-4 items-center justify-center rounded", state.className)}>
                <Icon aria-hidden="true" className="h-3 w-3" />
              </span>
              {state.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

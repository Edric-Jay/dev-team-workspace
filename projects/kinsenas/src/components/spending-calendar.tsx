"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui";
import { addMonths, formatDisplayDate, formatMonthYear, parseISODate, todayISO } from "@/lib/domain/dates";
import { currencySymbol, formatMoney } from "@/lib/domain/money";
import { monthSpending, spendingLevel } from "@/lib/domain/spending-calendar";
import type { Transaction } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LEVELS = ["", "bg-primary/10", "bg-primary/20", "bg-primary/35", "bg-primary/50"];

/** Short money for a small cell: ₱1.2k, ₱860. */
function compact(amount: number, currency: string): string {
  const symbol = currencySymbol(currency);
  if (amount >= 1000) return `${symbol}${(Math.round(amount / 100) / 10).toLocaleString("en-US")}k`;
  return `${symbol}${Math.round(amount).toLocaleString("en-US")}`;
}

/**
 * A month of spending, one cell a day, shaded by how much was spent (the amount is always written too). Tapping a
 * day shows that day's transactions. `rows` are the transactions after the page's other filters.
 */
export function SpendingCalendar({ rows, currency, onPickDay }: { rows: Transaction[]; currency: string; onPickDay: (date: string) => void }) {
  const today = todayISO();
  const start = parseISODate(today);
  const [month, setMonth] = useState({ year: start.y, month: start.m });
  const { days, total, busiest } = monthSpending(rows, month.year, month.month);
  const firstWeekday = new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay();
  const cells = [...Array.from({ length: firstWeekday }, () => null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
  const title = formatMonthYear(month.year, month.month);
  const captionId = `spending-${month.year}-${month.month}`;
  const elapsed = month.year === start.y && month.month === start.m ? start.d : days.length;
  const spendingDays = days.filter((day) => day.spent > 0).length;

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="icon" aria-label="Previous month" onClick={() => setMonth((current) => addMonths(current.year, current.month, -1))}>
          <ChevronLeft aria-hidden="true" />
        </Button>
        <p id={captionId} className="text-sm font-medium" aria-live="polite">{title}</p>
        <Button type="button" variant="ghost" size="icon" aria-label="Next month" onClick={() => setMonth((current) => addMonths(current.year, current.month, 1))}>
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-surface-muted px-2 py-1.5"><dt className="text-[11px] text-muted-foreground">Spent</dt><dd className="amount text-sm font-semibold">{formatMoney(total, currency)}</dd></div>
        <div className="rounded-xl bg-surface-muted px-2 py-1.5"><dt className="text-[11px] text-muted-foreground">Per day</dt><dd className="amount text-sm font-semibold">{formatMoney(elapsed > 0 ? total / elapsed : 0, currency)}</dd></div>
        <div className="rounded-xl bg-surface-muted px-2 py-1.5"><dt className="text-[11px] text-muted-foreground">No-spend days</dt><dd className="text-sm font-semibold">{Math.max(0, elapsed - spendingDays)}</dd></div>
      </dl>
      <table className="w-full table-fixed border-collapse text-xs" aria-labelledby={captionId}>
        <thead>
          <tr>
            {WEEKDAYS.map((day) => (
              <th key={day} scope="col" className="py-1 font-medium text-muted-foreground"><abbr title={day} className="no-underline">{day[0]}</abbr></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, index) => (
            <tr key={index}>
              {week.map((day, column) => {
                if (!day) return <td key={`empty-${column}`} className="h-14 border border-border bg-surface-muted/40" />;
                const level = spendingLevel(day.spent, busiest);
                const future = day.date > today;
                const label = `${formatDisplayDate(day.date)}: ${day.spent > 0 ? `${formatMoney(day.spent, currency)} spent, ${day.count} ${day.count === 1 ? "expense" : "expenses"}` : future ? "upcoming" : "nothing spent"}`;
                return (
                  <td key={day.date} className="h-14 border border-border p-0">
                    <button
                      type="button"
                      aria-label={label}
                      title={label}
                      disabled={future}
                      onClick={() => onPickDay(day.date)}
                      className={cn(
                        "flex h-full min-h-14 w-full flex-col items-start justify-between p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50",
                        LEVELS[level],
                        day.date === today && "ring-2 ring-inset ring-primary",
                      )}
                    >
                      <span className={cn("text-[11px]", day.date === today ? cn("font-semibold", level >= 2 ? "text-foreground" : "text-primary") : level >= 2 ? "text-foreground" : "text-muted-foreground")}>{Number(day.date.slice(8))}</span>
                      {day.spent > 0 ? <span className="amount w-full truncate text-[10px] font-semibold sm:text-xs">{compact(day.spent, currency)}</span> : null}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-muted-foreground">Expenses only. Darker days had more spending. Tap a day to see its transactions.</p>
    </div>
  );
}

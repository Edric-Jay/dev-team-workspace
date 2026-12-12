import { addDays, addMonths, isValidISODate, parseISODate } from "./dates";
import type { Period } from "./types";

function sortedPaydays(paydays: string[]): string[] {
  return [...new Set(paydays.filter(isValidISODate))].sort();
}

export function paydaysInMonth(paydays: string[], year: number, month: number): string[] {
  return sortedPaydays(paydays).filter((date) => {
    const parts = parseISODate(date);
    return parts.y === year && parts.m === month;
  });
}

export function periodContaining(paydays: string[], date: string): Period | null {
  const dates = sortedPaydays(paydays);
  let start: string | null = null;
  for (const payday of dates) {
    if (payday <= date) start = payday;
    else break;
  }
  if (!start) return null;
  const next = dates.find((payday) => payday > start);
  if (!next) return null;
  const end = addDays(next, -1);
  if (end < start) return null;
  return { start, end };
}

export function nextPeriod(paydays: string[], period: Period): Period | null {
  return periodContaining(paydays, addDays(period.end, 1));
}

export function previousPeriod(paydays: string[], period: Period): Period | null {
  return periodContaining(paydays, addDays(period.start, -1));
}

/** Prefer a stored period, then the one containing today, then this month's next completable payday. */
export function resolveSelectedPeriod(paydays: string[], today: string, storedStart?: string | null): Period | null {
  if (storedStart && isValidISODate(storedStart)) {
    const stored = periodContaining(paydays, storedStart);
    if (stored) return stored;
  }
  const current = periodContaining(paydays, today);
  if (current) return current;
  const parts = parseISODate(today);
  const upcoming = paydaysInMonth(paydays, parts.y, parts.m).find((date) => date > today);
  return upcoming ? periodContaining(paydays, upcoming) : null;
}

export function validateMonthPaydays(
  year: number,
  month: number,
  dates: string[],
): { ok: true; dates: string[] } | { ok: false; error: string } {
  const filled = dates.map((date) => date.trim()).filter(Boolean);
  if (filled.length > 2) return { ok: false, error: "A month can have at most two paydays." };
  if (filled.length === 0) return { ok: false, error: "Enter a payday date." };
  if (new Set(filled).size !== filled.length) return { ok: false, error: "Choose two different days." };
  for (const date of filled) {
    if (!isValidISODate(date)) {
      return { ok: false, error: "Enter a real calendar date. That day does not exist in this month." };
    }
    const parts = parseISODate(date);
    if (parts.y !== year || parts.m !== month) return { ok: false, error: "That date is outside this month." };
  }
  return { ok: true, dates: [...filled].sort() };
}

export type PaydayWorkspaceState =
  | { kind: "ready"; period: Period }
  | { kind: "set-month"; year: number; month: number }
  | { kind: "set-next"; year: number; month: number };

export function paydayWorkspaceState(paydays: string[], today: string): PaydayWorkspaceState {
  const period = resolveSelectedPeriod(paydays, today, null);
  if (period) return { kind: "ready", period };
  const dates = sortedPaydays(paydays);
  const onOrBefore = dates.filter((date) => date <= today);
  if (onOrBefore.length === 0) {
    const parts = parseISODate(today);
    if (paydaysInMonth(paydays, parts.y, parts.m).length === 0) {
      return { kind: "set-month", year: parts.y, month: parts.m };
    }
    const next = addMonths(parts.y, parts.m, 1);
    return { kind: "set-next", year: next.year, month: next.month };
  }
  const last = parseISODate(onOrBefore[onOrBefore.length - 1]);
  const next = addMonths(last.y, last.m, 1);
  return { kind: "set-next", year: next.year, month: next.month };
}

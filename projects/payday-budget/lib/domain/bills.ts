import { addDays, addMonths, clampDay, diffDays, parseISODate } from "./dates";
import type { Bill, BillPayment } from "./types";

export function occurrenceDates(bill: Pick<Bill, "firstDueDate" | "repeat">, from: string, to: string): string[] {
  if (to < from) return [];
  if (bill.repeat === "once") {
    return bill.firstDueDate >= from && bill.firstDueDate <= to ? [bill.firstDueDate] : [];
  }
  if (bill.repeat === "weekly") {
    let cursor = bill.firstDueDate;
    if (cursor < from) {
      const steps = Math.floor(diffDays(from, cursor) / 7);
      cursor = addDays(cursor, steps * 7);
      if (cursor < from) cursor = addDays(cursor, 7);
    }
    const dates: string[] = [];
    while (cursor <= to) {
      if (cursor >= from && cursor >= bill.firstDueDate) dates.push(cursor);
      cursor = addDays(cursor, 7);
    }
    return dates;
  }

  const { y, m, d } = parseISODate(bill.firstDueDate);
  const step = bill.repeat === "monthly" ? 1 : 12;
  let year = y;
  let month = m;
  const dates: string[] = [];
  for (let guard = 0; guard < 2400; guard += 1) {
    const due = clampDay(year, month, d);
    if (due > to) break;
    if (due >= from && due >= bill.firstDueDate) dates.push(due);
    const next = addMonths(year, month, step);
    year = next.year;
    month = next.month;
  }
  return dates;
}

export function unpaidOverdue(bill: Bill, payments: BillPayment[], today: string): string[] {
  const paid = new Set(
    payments.filter((payment) => payment.billId === bill.id).map((payment) => payment.occurrenceDate),
  );
  return occurrenceDates(bill, bill.firstDueDate, addDays(today, -1)).filter((date) => !paid.has(date));
}

export function dueWithin30Days(bill: Bill, payments: BillPayment[], today: string): string[] {
  const paid = new Set(
    payments.filter((payment) => payment.billId === bill.id).map((payment) => payment.occurrenceDate),
  );
  return occurrenceDates(bill, today, addDays(today, 30)).filter((date) => !paid.has(date));
}

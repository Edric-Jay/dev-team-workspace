import { addDays, addMonths, clampDay, diffDays, formatDisplayDate, isValidISODate, parseISODate } from "./dates";
import { BILL_MAX_EVERY, BILL_MAX_PAYMENTS, BILL_UNIT_LABELS, type Bill, type BillPayment, type BillSchedule } from "./types";

/** The due date of occurrence `index` (0 = the first due date). Monthly and yearly days clamp to short months. */
function dueAt(bill: BillSchedule, index: number): string {
  if (bill.unit === "once") return bill.firstDueDate;
  if (bill.unit === "week") return addDays(bill.firstDueDate, index * 7 * bill.every);
  const { y, m, d } = parseISODate(bill.firstDueDate);
  const step = (bill.unit === "month" ? 1 : 12) * bill.every;
  const next = addMonths(y, m, index * step);
  return clampDay(next.year, next.month, d);
}

/** The first occurrence index whose due date could be on or after `from`, without walking from the start. */
function firstIndexFrom(bill: BillSchedule, from: string): number {
  if (bill.unit === "once" || from <= bill.firstDueDate) return 0;
  if (bill.unit === "week") return Math.floor(diffDays(from, bill.firstDueDate) / (7 * bill.every));
  const start = parseISODate(bill.firstDueDate);
  const target = parseISODate(from);
  const months = (target.y - start.y) * 12 + (target.m - start.m);
  const step = (bill.unit === "month" ? 1 : 12) * bill.every;
  return Math.max(0, Math.floor(months / step) - 1);
}

function lastIndex(bill: BillSchedule): number {
  if (bill.unit === "once") return 0;
  return bill.endAfter !== null ? bill.endAfter - 1 : Number.POSITIVE_INFINITY;
}

/** Due dates between `from` and `to`, inclusive, that the bill's schedule and end condition allow. */
export function occurrenceDates(bill: BillSchedule, from: string, to: string): string[] {
  if (to < from) return [];
  const dates: string[] = [];
  const last = lastIndex(bill);
  for (let index = firstIndexFrom(bill, from), guard = 0; index <= last && guard < 5000; index += 1, guard += 1) {
    const due = dueAt(bill, index);
    if (due > to) break;
    if (bill.endDate !== null && due > bill.endDate) break;
    if (due >= from) dates.push(due);
  }
  return dates;
}

/** True when `date` is one of the bill's due dates. */
export function isOccurrence(bill: BillSchedule, date: string): boolean {
  return isValidISODate(date) && occurrenceDates(bill, date, date).length === 1;
}

/** The next `count` due dates on or after `from`. */
export function nextOccurrences(bill: BillSchedule, from: string, count: number): string[] {
  const dates: string[] = [];
  const last = lastIndex(bill);
  for (let index = firstIndexFrom(bill, from); index <= last && dates.length < count && index < 5000; index += 1) {
    const due = dueAt(bill, index);
    if (bill.endDate !== null && due > bill.endDate) break;
    if (due >= from) dates.push(due);
  }
  return dates;
}

/** The final due date of a bill that ends, or null for one that repeats forever. */
export function finalOccurrence(bill: BillSchedule): string | null {
  if (bill.unit === "once") return bill.firstDueDate;
  if (bill.endAfter !== null) {
    const due = dueAt(bill, bill.endAfter - 1);
    if (bill.endDate === null || due <= bill.endDate) return due;
  }
  if (bill.endDate !== null) {
    const dates = occurrenceDates(bill, bill.firstDueDate, bill.endDate);
    return dates.at(-1) ?? null;
  }
  return null;
}

/** "Every 2 weeks · 12 payments, last Dec 1, 2027" and similar, for lists and previews. */
export function describeSchedule(bill: BillSchedule): string {
  if (bill.unit === "once") return `Once on ${formatDisplayDate(bill.firstDueDate)}`;
  const label = BILL_UNIT_LABELS[bill.unit];
  const cadence = bill.every === 1 ? `Every ${label.one}` : `Every ${bill.every} ${label.many}`;
  const final = finalOccurrence(bill);
  if (bill.endAfter !== null) return `${cadence} · ${bill.endAfter} payments${final ? `, last ${formatDisplayDate(final)}` : ""}`;
  if (bill.endDate !== null) return `${cadence} · until ${formatDisplayDate(bill.endDate)}`;
  return cadence;
}

/** Returns an error message, or null when the schedule can be saved. */
export function scheduleError(bill: BillSchedule): string | null {
  if (!isValidISODate(bill.firstDueDate)) return "Enter a first due date.";
  if (bill.unit === "once") return null;
  if (!Number.isInteger(bill.every) || bill.every < 1 || bill.every > BILL_MAX_EVERY) {
    return `Repeat every 1 to ${BILL_MAX_EVERY}.`;
  }
  if (bill.endAfter !== null && (!Number.isInteger(bill.endAfter) || bill.endAfter < 1 || bill.endAfter > BILL_MAX_PAYMENTS)) {
    return `Number of payments must be 1 to ${BILL_MAX_PAYMENTS}.`;
  }
  if (bill.endAfter !== null && bill.endDate !== null) return "Choose one end: a number of payments or an end date.";
  if (bill.endDate !== null) {
    if (!isValidISODate(bill.endDate)) return "Enter a valid end date.";
    if (bill.endDate < bill.firstDueDate) return "The end date must be on or after the first due date.";
  }
  return null;
}

function handled(bill: Bill, payments: BillPayment[]): Set<string> {
  return new Set(payments.filter((payment) => payment.billId === bill.id).map((payment) => payment.occurrenceDate));
}

/** Past due dates with no payment and no skip. */
export function unpaidOverdue(bill: Bill, payments: BillPayment[], today: string): string[] {
  const done = handled(bill, payments);
  return occurrenceDates(bill, bill.firstDueDate, addDays(today, -1)).filter((date) => !done.has(date));
}

export function dueWithin30Days(bill: Bill, payments: BillPayment[], today: string): string[] {
  const done = handled(bill, payments);
  return occurrenceDates(bill, today, addDays(today, 30)).filter((date) => !done.has(date));
}

/** The next due date on or after today that has no payment and no skip, or null when the bill has ended. */
export function nextUnpaid(bill: Bill, payments: BillPayment[], today: string): string | null {
  const done = handled(bill, payments);
  return nextOccurrences(bill, today, 60).find((date) => !done.has(date)) ?? null;
}

/** "Monthly", "Every 2 weeks", "One time" and similar: the cadence alone, for compact rows. */
export function frequencyLabel(bill: BillSchedule): string {
  if (bill.unit === "once") return "One time";
  if (bill.every === 1) return { week: "Weekly", month: "Monthly", year: "Yearly" }[bill.unit];
  return `Every ${bill.every} ${BILL_UNIT_LABELS[bill.unit].many}`;
}

/** How many payments the bill has in all, or null when it repeats with no end. */
export function totalPayments(bill: BillSchedule): number | null {
  if (bill.unit === "once") return 1;
  if (bill.endAfter !== null) {
    if (bill.endDate === null) return bill.endAfter;
    return Math.min(bill.endAfter, occurrenceDates(bill, bill.firstDueDate, bill.endDate).length);
  }
  if (bill.endDate !== null) return occurrenceDates(bill, bill.firstDueDate, bill.endDate).length;
  return null;
}

/** "3/9 paid" for a bill that ends, "3 paid" for one that repeats with no end. Skipped due dates do not count. */
export function paymentProgress(bill: Bill, payments: BillPayment[]): string {
  const paid = payments.filter((payment) => payment.billId === bill.id && payment.status === "paid").length;
  const total = totalPayments(bill);
  return total === null ? `${paid} paid` : `${paid}/${total} paid`;
}

import { addDays, addMonths, clampDay, diffDays, formatDisplayDate, formatISODate, isValidISODate, lastDayOfMonth, parseISODate } from "./dates";
import { roundMoney } from "./money";
import { BILL_MAX_EVERY, BILL_MAX_PAYMENTS, BILL_UNIT_LABELS, type Bill, type BillPayment, type BillSchedule, type WorkspaceData } from "./types";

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

/** What the bill helpers read: the payment marks, and the transactions whose amounts pay them. */
export type BillLedger = Pick<WorkspaceData, "billPayments" | "transactions">;

export type OccurrenceState = "unpaid" | "partly" | "paid" | "skipped";

export type OccurrenceInfo = {
  state: OccurrenceState;
  /** Sum of the linked expenses. */
  paid: number;
  expected: number;
  /** True when a "Mark as fully paid" row closed the due date below the expected amount. */
  settled: boolean;
  rows: BillPayment[];
};

/**
 * A due date is skipped when a skip row exists; paid when a settled row exists or the linked expenses add up to the
 * expected amount; partly paid when they add up to less; otherwise unpaid.
 */
export function occurrenceInfo(bill: Bill, date: string, ledger: BillLedger): OccurrenceInfo {
  const rows = ledger.billPayments.filter((payment) => payment.billId === bill.id && payment.occurrenceDate === date);
  const amounts = new Map(ledger.transactions.map((transaction) => [transaction.id, transaction.amount]));
  const paid = roundMoney(
    rows
      .filter((row) => row.status === "paid" && row.transactionId)
      .reduce((sum, row) => sum + (amounts.get(row.transactionId!) ?? 0), 0),
  );
  const settled = rows.some((row) => row.status === "settled");
  let state: OccurrenceState = "unpaid";
  if (rows.some((row) => row.status === "skipped")) state = "skipped";
  else if (settled || (paid > 0 && paid >= bill.expectedAmount)) state = "paid";
  else if (paid > 0) state = "partly";
  return { state, paid, expected: bill.expectedAmount, settled, rows };
}

/** Due dates that need no more money: paid, settled or skipped. A debt that is paid off closes every date. */
function closedDates(bill: Bill, ledger: BillLedger): Set<string> {
  const dates = new Set(ledger.billPayments.filter((payment) => payment.billId === bill.id).map((payment) => payment.occurrenceDate));
  const closed = new Set<string>();
  for (const date of dates) {
    const { state } = occurrenceInfo(bill, date, ledger);
    if (state === "paid" || state === "skipped") closed.add(date);
  }
  return closed;
}

function openFilter(bill: Bill, ledger: BillLedger): (date: string) => boolean {
  if (isPaidOff(bill, ledger)) return () => false;
  const closed = closedDates(bill, ledger);
  return (date) => !closed.has(date);
}

/** Past due dates that are unpaid or partly paid. */
export function unpaidOverdue(bill: Bill, ledger: BillLedger, today: string): string[] {
  return occurrenceDates(bill, bill.firstDueDate, addDays(today, -1)).filter(openFilter(bill, ledger));
}

/** Due dates from `from` to `to` (inclusive) that still need money. */
export function openDueDates(bill: Bill, ledger: BillLedger, from: string, to: string): string[] {
  return occurrenceDates(bill, from, to).filter(openFilter(bill, ledger));
}

export function dueWithin30Days(bill: Bill, ledger: BillLedger, today: string): string[] {
  return occurrenceDates(bill, today, addDays(today, 30)).filter(openFilter(bill, ledger));
}

/** The next due date on or after today that still needs money, or null when the bill has ended or is paid off. */
export function nextUnpaid(bill: Bill, ledger: BillLedger, today: string): string | null {
  return nextOccurrences(bill, today, 60).find(openFilter(bill, ledger)) ?? null;
}

export type DebtStatus = {
  principal: number;
  /** Linked paid expenses; skipped and settled dates add nothing. */
  paid: number;
  remaining: number;
  /** 0 to 1. */
  progress: number;
  /** Payments left at the expected amount, rounded up. */
  paymentsLeft: number;
  paidOff: boolean;
};

/** Balance of a bill in debt mode, or null for an ordinary bill. */
export function debtStatus(bill: Bill, ledger: BillLedger): DebtStatus | null {
  if (bill.principal === null || bill.principal === undefined) return null;
  const linked = new Set(
    ledger.billPayments.filter((payment) => payment.billId === bill.id && payment.status === "paid").map((payment) => payment.transactionId),
  );
  const paid = roundMoney(
    ledger.transactions.filter((transaction) => linked.has(transaction.id)).reduce((sum, transaction) => sum + transaction.amount, 0),
  );
  const remaining = roundMoney(Math.max(0, bill.principal - paid));
  return {
    principal: bill.principal,
    paid,
    remaining,
    progress: Math.min(1, paid / bill.principal),
    paymentsLeft: remaining === 0 ? 0 : Math.ceil(remaining / bill.expectedAmount - 1e-9),
    paidOff: remaining === 0,
  };
}

export function isPaidOff(bill: Bill, ledger: BillLedger): boolean {
  return debtStatus(bill, ledger)?.paidOff ?? false;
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

/** "3/9 paid" for a bill that ends, "3 paid" for one that repeats with no end. Only fully paid due dates count. */
export function paymentProgress(bill: Bill, ledger: BillLedger): string {
  const dates = new Set(ledger.billPayments.filter((payment) => payment.billId === bill.id).map((payment) => payment.occurrenceDate));
  let paid = 0;
  for (const date of dates) if (occurrenceInfo(bill, date, ledger).state === "paid") paid += 1;
  const total = totalPayments(bill);
  return total === null ? `${paid} paid` : `${paid}/${total} paid`;
}

export type CalendarState = "paid" | "partly" | "skipped" | "overdue" | "upcoming";
export type CalendarItem = { bill: Bill; date: string; state: CalendarState; paid: number };
export type CalendarDay = { date: string; items: CalendarItem[] };

/**
 * Every day of a month with its bill due dates and their state. A paid-off debt keeps its paid and skipped
 * dates but shows no open ones.
 */
export function billCalendar(data: Pick<WorkspaceData, "bills" | "billPayments" | "transactions">, year: number, month: number, today: string): CalendarDay[] {
  const first = formatISODate(year, month, 1);
  const last = formatISODate(year, month, lastDayOfMonth(year, month));
  const byDate = new Map<string, CalendarItem[]>();
  for (const bill of data.bills) {
    const paidOff = isPaidOff(bill, data);
    for (const date of occurrenceDates(bill, first, last)) {
      const info = occurrenceInfo(bill, date, data);
      let state: CalendarState;
      if (info.state === "paid" || info.state === "skipped" || info.state === "partly") state = info.state;
      else state = date < today ? "overdue" : "upcoming";
      if (paidOff && (state === "overdue" || state === "upcoming" || state === "partly")) continue;
      const items = byDate.get(date) ?? [];
      items.push({ bill, date, state, paid: info.paid });
      byDate.set(date, items);
    }
  }
  const days: CalendarDay[] = [];
  for (let day = 1; day <= lastDayOfMonth(year, month); day += 1) {
    const date = formatISODate(year, month, day);
    days.push({ date, items: (byDate.get(date) ?? []).sort((a, b) => a.bill.name.localeCompare(b.bill.name)) });
  }
  return days;
}

/** Due dates that still need money and are overdue or due within the next 3 days. */
export function dueSoonCount(data: Pick<WorkspaceData, "bills" | "billPayments" | "transactions">, today: string): number {
  let count = 0;
  for (const bill of data.bills) {
    count += unpaidOverdue(bill, data, today).length;
    count += dueWithin30Days(bill, data, today).filter((date) => date <= addDays(today, 3)).length;
  }
  return count;
}

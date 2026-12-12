import { describe, expect, it } from "vitest";
import {
  describeSchedule,
  dueWithin30Days,
  finalOccurrence,
  frequencyLabel,
  isOccurrence,
  nextOccurrences,
  nextUnpaid,
  occurrenceDates,
  paymentProgress,
  scheduleError,
  totalPayments,
  unpaidOverdue,
} from "../lib/domain/bills";
import type { Bill, BillPayment, BillSchedule, Transaction } from "../lib/domain/types";

/** Payment marks plus one expense per linked transaction id, each for `amount`. */
function ledger(payments: BillPayment[], amount = 100) {
  const ids = payments.map((payment) => payment.transactionId).filter((value): value is string => Boolean(value));
  const transactions = ids.map((id) => ({ id, type: "expense", amount }) as Transaction);
  return { billPayments: payments, transactions };
}

function schedule(overrides: Partial<BillSchedule>): BillSchedule {
  return { firstDueDate: "2026-01-31", unit: "month", every: 1, endAfter: null, endDate: null, ...overrides };
}

function bill(overrides: Partial<Bill>): Bill {
  return {
    id: "bill",
    name: "Rent",
    expectedAmount: 100,
    accountId: null,
    categoryId: null,
    bucketId: null,
    principal: null,
    ...schedule({}),
    ...overrides,
  };
}

describe("bill dates", () => {
  it("clamps a monthly day 31 due date in February and restores it in March", () => {
    expect(occurrenceDates(schedule({}), "2026-01-01", "2026-03-31")).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
  });

  it("repeats every 2 weeks from the first due date", () => {
    const every2 = schedule({ firstDueDate: "2026-01-02", unit: "week", every: 2 });
    expect(occurrenceDates(every2, "2026-01-01", "2026-02-28")).toEqual(["2026-01-02", "2026-01-16", "2026-01-30", "2026-02-13", "2026-02-27"]);
    expect(occurrenceDates(every2, "2026-03-01", "2026-03-20")).toEqual(["2026-03-13"]);
  });

  it("repeats every 3 months and every 2 years, clamping short months", () => {
    expect(occurrenceDates(schedule({ firstDueDate: "2025-11-30", every: 3 }), "2025-11-01", "2026-12-31")).toEqual([
      "2025-11-30",
      "2026-02-28",
      "2026-05-30",
      "2026-08-30",
      "2026-11-30",
    ]);
    expect(occurrenceDates(schedule({ firstDueDate: "2024-02-29", unit: "year", every: 2 }), "2024-01-01", "2030-12-31")).toEqual([
      "2024-02-29",
      "2026-02-28",
      "2028-02-29",
      "2030-02-28",
    ]);
  });

  it("stops after a number of payments", () => {
    const loan = schedule({ firstDueDate: "2026-01-15", endAfter: 12 });
    const all = occurrenceDates(loan, "2026-01-01", "2030-01-01");
    expect(all).toHaveLength(12);
    expect(all.at(-1)).toBe("2026-12-15");
    expect(finalOccurrence(loan)).toBe("2026-12-15");
    expect(occurrenceDates(loan, "2027-01-01", "2027-12-31")).toEqual([]);
    expect(describeSchedule(loan)).toBe("Every month · 12 payments, last Dec 15, 2026");
  });

  it("stops on an end date", () => {
    const weekly = schedule({ firstDueDate: "2026-01-05", unit: "week", every: 1, endDate: "2026-01-26" });
    expect(occurrenceDates(weekly, "2026-01-01", "2026-12-31")).toEqual(["2026-01-05", "2026-01-12", "2026-01-19", "2026-01-26"]);
    expect(finalOccurrence(weekly)).toBe("2026-01-26");
    expect(nextOccurrences(weekly, "2026-01-20", 5)).toEqual(["2026-01-26"]);
  });

  it("treats a once bill as one due date with no interval", () => {
    const once = schedule({ firstDueDate: "2026-04-01", unit: "once" });
    expect(occurrenceDates(once, "2026-01-01", "2026-12-31")).toEqual(["2026-04-01"]);
    expect(isOccurrence(once, "2026-04-01")).toBe(true);
    expect(isOccurrence(once, "2026-05-01")).toBe(false);
    expect(describeSchedule(once)).toBe("Once on Apr 1, 2026");
  });

  it("rejects schedules that cannot be saved", () => {
    expect(scheduleError(schedule({ every: 0 }))).not.toBeNull();
    expect(scheduleError(schedule({ every: 53 }))).not.toBeNull();
    expect(scheduleError(schedule({ endAfter: 0 }))).not.toBeNull();
    expect(scheduleError(schedule({ endAfter: 3, endDate: "2026-12-31" }))).not.toBeNull();
    expect(scheduleError(schedule({ endDate: "2025-12-31" }))).not.toBeNull();
    expect(scheduleError(schedule({ every: 2, endAfter: 6 }))).toBeNull();
  });

  it("leaves paid and skipped due dates out of overdue and upcoming", () => {
    const rent = bill({ firstDueDate: "2026-01-10" });
    const payments = [
      { id: "p1", billId: "bill", occurrenceDate: "2026-01-10", status: "paid" as const, transactionId: "tx", periodStart: "2026-01-02" },
      { id: "p2", billId: "bill", occurrenceDate: "2026-02-10", status: "skipped" as const, transactionId: null, periodStart: null },
    ];
    expect(unpaidOverdue(rent, ledger(payments), "2026-04-01")).toEqual(["2026-03-10"]);
    expect(dueWithin30Days(rent, ledger(payments), "2026-04-01")).toEqual(["2026-04-10"]);
    expect(nextUnpaid(rent, ledger(payments), "2026-01-01")).toBe("2026-03-10");
    expect(nextUnpaid(bill({ firstDueDate: "2026-01-10", endAfter: 1 }), ledger(payments), "2026-01-01")).toBeNull();
  });

  it("labels the cadence and counts paid against total payments", () => {
    expect(frequencyLabel(schedule({ unit: "month" }))).toBe("Monthly");
    expect(frequencyLabel(schedule({ unit: "week" }))).toBe("Weekly");
    expect(frequencyLabel(schedule({ unit: "year" }))).toBe("Yearly");
    expect(frequencyLabel(schedule({ unit: "week", every: 2 }))).toBe("Every 2 weeks");
    expect(frequencyLabel(schedule({ unit: "once" }))).toBe("One time");

    expect(totalPayments(schedule({ endAfter: 9 }))).toBe(9);
    expect(totalPayments(schedule({ firstDueDate: "2026-01-05", unit: "week", endDate: "2026-01-26" }))).toBe(4);
    expect(totalPayments(schedule({ unit: "once" }))).toBe(1);
    expect(totalPayments(schedule({}))).toBeNull();

    const payments = [
      { id: "p1", billId: "bill", occurrenceDate: "2026-01-31", status: "paid" as const, transactionId: "t1", periodStart: "2026-01-02" },
      { id: "p2", billId: "bill", occurrenceDate: "2026-02-28", status: "paid" as const, transactionId: "t2", periodStart: "2026-02-02" },
      { id: "p3", billId: "bill", occurrenceDate: "2026-03-31", status: "skipped" as const, transactionId: null, periodStart: null },
      { id: "p4", billId: "other", occurrenceDate: "2026-01-31", status: "paid" as const, transactionId: "t3", periodStart: "2026-01-02" },
    ];
    expect(paymentProgress(bill({ endAfter: 9 }), ledger(payments))).toBe("2/9 paid");
    expect(paymentProgress(bill({}), ledger(payments))).toBe("2 paid");
  });
});

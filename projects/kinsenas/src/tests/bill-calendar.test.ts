import { describe, expect, it } from "vitest";
import { billCalendar, dueSoonCount } from "../lib/domain/bills";
import type { Bill, BillPayment, Transaction, WorkspaceData } from "../lib/domain/types";

function bill(overrides: Partial<Bill>): Bill {
  return {
    id: "gym",
    name: "Gym",
    expectedAmount: 100,
    firstDueDate: "2026-03-02",
    unit: "week",
    every: 1,
    endAfter: null,
    endDate: null,
    accountId: null,
    categoryId: null,
    bucketId: null,
    principal: null,
    ...overrides,
  };
}

const paid = (id: string, date: string, transactionId: string): BillPayment => ({ id, billId: "gym", occurrenceDate: date, status: "paid", transactionId, periodStart: "2026-03-01" });
const tx = (id: string, amount: number) => ({ id, type: "expense", amount }) as Transaction;

function data(overrides: Partial<Pick<WorkspaceData, "bills" | "billPayments" | "transactions">> = {}) {
  return { bills: [bill({})], billPayments: [], transactions: [], ...overrides };
}

function states(days: ReturnType<typeof billCalendar>) {
  return days.flatMap((day) => day.items.map((item) => `${day.date}:${item.state}`));
}

describe("bills calendar", () => {
  it("lists every day of the month and marks paid, partly paid, skipped, overdue and upcoming", () => {
    const calendar = billCalendar(
      data({
        billPayments: [
          paid("p1", "2026-03-02", "t1"),
          paid("p2", "2026-03-09", "t2"),
          { id: "p3", billId: "gym", occurrenceDate: "2026-03-16", status: "skipped", transactionId: null, periodStart: null },
        ],
        transactions: [tx("t1", 100), tx("t2", 40)],
      }),
      2026,
      3,
      "2026-03-24",
    );
    expect(calendar).toHaveLength(31);
    expect(states(calendar)).toEqual([
      "2026-03-02:paid",
      "2026-03-09:partly",
      "2026-03-16:skipped",
      "2026-03-23:overdue",
      "2026-03-30:upcoming",
    ]);
  });

  it("stops at a bill that ends mid-month", () => {
    const calendar = billCalendar(data({ bills: [bill({ endDate: "2026-03-12" })] }), 2026, 3, "2026-03-01");
    expect(states(calendar)).toEqual(["2026-03-02:upcoming", "2026-03-09:upcoming"]);
    const counted = billCalendar(data({ bills: [bill({ endAfter: 3 })] }), 2026, 3, "2026-03-01");
    expect(states(counted)).toHaveLength(3);
  });

  it("hides the open dates of a paid-off debt and keeps its paid ones", () => {
    const debt = bill({ principal: 100 });
    const calendar = billCalendar(
      data({ bills: [debt], billPayments: [paid("p1", "2026-03-02", "t1")], transactions: [tx("t1", 100)] }),
      2026,
      3,
      "2026-03-24",
    );
    expect(states(calendar)).toEqual(["2026-03-02:paid"]);
  });
});

describe("due-soon count", () => {
  it("counts overdue dates and open dates in the next 3 days", () => {
    // Overdue: Mar 2, 9, 16. Due within 3 days of Mar 20: Mar 23.
    expect(dueSoonCount(data(), "2026-03-20")).toBe(4);
    expect(dueSoonCount(data({ billPayments: [paid("p1", "2026-03-02", "t1")], transactions: [tx("t1", 100)] }), "2026-03-20")).toBe(3);
    expect(dueSoonCount(data({ bills: [bill({ firstDueDate: "2026-04-01" })] }), "2026-03-20")).toBe(0);
  });
});

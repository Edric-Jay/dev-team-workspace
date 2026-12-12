import { describe, expect, it } from "vitest";
import { debtStatus, dueWithin30Days, nextUnpaid, unpaidOverdue } from "../lib/domain/bills";
import { saveBill } from "../lib/domain/mutate";
import { emptyWorkspace, type Bill, type BillPayment, type Transaction } from "../lib/domain/types";

function loan(overrides: Partial<Bill> = {}): Bill {
  return {
    id: "loan",
    name: "Laptop",
    expectedAmount: 200,
    firstDueDate: "2026-01-15",
    unit: "month",
    every: 1,
    endAfter: null,
    endDate: null,
    accountId: null,
    categoryId: null,
    bucketId: null,
    principal: 1000,
    ...overrides,
  };
}

function ledger(entries: [string, number, BillPayment["status"]?][]) {
  const billPayments: BillPayment[] = entries.map(([date, , status = "paid"], index) => ({
    id: `p${index}`,
    billId: "loan",
    occurrenceDate: date,
    status,
    transactionId: status === "paid" ? `t${index}` : null,
    periodStart: status === "paid" ? "2026-01-01" : null,
  }));
  const transactions = entries
    .map(([, amount, status = "paid"], index) => (status === "paid" ? ({ id: `t${index}`, type: "expense", amount }) as Transaction : null))
    .filter((value): value is Transaction => value !== null);
  return { billPayments, transactions };
}

describe("debts and installments", () => {
  it("is null for an ordinary bill", () => {
    expect(debtStatus(loan({ principal: null }), ledger([]))).toBeNull();
  });

  it("reports paid, remaining and payments left, rounded up", () => {
    expect(debtStatus(loan(), ledger([["2026-01-15", 200], ["2026-02-15", 150]]))).toEqual({
      principal: 1000,
      paid: 350,
      remaining: 650,
      progress: 0.35,
      paymentsLeft: 4,
      paidOff: false,
    });
  });

  it("ignores skipped and settled dates, which repay nothing", () => {
    const status = debtStatus(loan(), ledger([["2026-01-15", 100], ["2026-01-15", 0, "settled"], ["2026-02-15", 0, "skipped"]]));
    expect(status).toMatchObject({ paid: 100, remaining: 900 });
  });

  it("is paid off at zero, even when overpaid, and leaves overdue and upcoming", () => {
    const paidOff = ledger([["2026-01-15", 600], ["2026-02-15", 500]]);
    expect(debtStatus(loan(), paidOff)).toMatchObject({ paid: 1100, remaining: 0, progress: 1, paymentsLeft: 0, paidOff: true });
    expect(unpaidOverdue(loan(), paidOff, "2026-06-01")).toEqual([]);
    expect(dueWithin30Days(loan(), paidOff, "2026-06-01")).toEqual([]);
    expect(nextUnpaid(loan(), paidOff, "2026-06-01")).toBeNull();
  });

  it("works together with ends after N payments", () => {
    const installment = loan({ endAfter: 5 });
    const twoPaid = ledger([["2026-01-15", 200], ["2026-02-15", 200]]);
    expect(debtStatus(installment, twoPaid)).toMatchObject({ remaining: 600, paymentsLeft: 3 });
    expect(unpaidOverdue(installment, twoPaid, "2026-12-31")).toEqual(["2026-03-15", "2026-04-15", "2026-05-15"]);
  });

  it("saves the amount owed and rejects a non-positive one", () => {
    const base = { name: "Laptop", expectedAmount: 200, firstDueDate: "2026-01-15", unit: "month" as const, every: 1, endAfter: null, endDate: null };
    const saved = saveBill(emptyWorkspace(), { ...base, principal: 1000 });
    expect(saved.ok && saved.data.bills[0].principal).toBe(1000);
    expect(saveBill(emptyWorkspace(), { ...base, principal: 0 }).ok).toBe(false);
    const plain = saveBill(emptyWorkspace(), base);
    expect(plain.ok && plain.data.bills[0].principal).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { dueWithin30Days, occurrenceInfo, paymentProgress, unpaidOverdue } from "../lib/domain/bills";
import { linkBillPayment, payBill, removeBillPayment, saveTransaction, settleBillOccurrence, skipBillOccurrence } from "../lib/domain/mutate";
import { emptyWorkspace, type WorkspaceData } from "../lib/domain/types";

function workspace(): WorkspaceData {
  return {
    ...emptyWorkspace(),
    paydays: ["2026-01-02", "2026-02-02", "2026-03-02"],
    accounts: [{ id: "checking", name: "Checking", type: "debit", openingBalance: 0, archived: false }],
    categories: [{ id: "housing", name: "Housing", kind: "expense", archived: false }],
    buckets: [{ id: "needs", name: "Needs", archived: false }],
    bills: [
      {
        id: "rent",
        name: "Rent",
        expectedAmount: 500,
        firstDueDate: "2026-01-10",
        unit: "month",
        every: 1,
        endAfter: null,
        endDate: null,
        accountId: "checking",
        categoryId: "housing",
        bucketId: "needs",
        principal: null,
      },
    ],
  };
}

const due = { billId: "rent", occurrenceDate: "2026-01-10", periodStart: "2026-01-02" };
const expense = (amount: number) => ({ type: "expense" as const, amount, date: "2026-01-10", accountId: "checking", categoryId: "housing", bucketId: "needs" });

function pay(data: WorkspaceData, amount: number) {
  const result = payBill(data, { ...due, expense: expense(amount) });
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

describe("partial bill payments", () => {
  it("is partly paid below the expected amount, and paid once the expenses add up", () => {
    const partly = pay(workspace(), 200);
    const bill = partly.bills[0];
    expect(occurrenceInfo(bill, "2026-01-10", partly)).toMatchObject({ state: "partly", paid: 200, expected: 500 });
    expect(unpaidOverdue(bill, partly, "2026-01-20")).toEqual(["2026-01-10"]);
    expect(paymentProgress(bill, partly)).toBe("0 paid");

    const full = pay(partly, 300);
    expect(occurrenceInfo(bill, "2026-01-10", full)).toMatchObject({ state: "paid", paid: 500 });
    expect(unpaidOverdue(bill, full, "2026-01-20")).toEqual([]);
    expect(paymentProgress(bill, full)).toBe("1 paid");
  });

  it("counts an overpayment as paid and refuses more expenses for that due date", () => {
    const over = pay(workspace(), 650);
    expect(occurrenceInfo(over.bills[0], "2026-01-10", over)).toMatchObject({ state: "paid", paid: 650 });
    expect(payBill(over, { ...due, expense: expense(10) }).ok).toBe(false);
  });

  it("settles a partly paid due date, and only a partly paid one", () => {
    expect(settleBillOccurrence(workspace(), due).ok).toBe(false);
    const partly = pay(workspace(), 450);
    const settled = settleBillOccurrence(partly, due);
    expect(settled.ok).toBe(true);
    expect(occurrenceInfo(settled.data.bills[0], "2026-01-10", settled.data)).toMatchObject({ state: "paid", paid: 450, settled: true });
    expect(dueWithin30Days(settled.data.bills[0], settled.data, "2026-01-05")).toEqual([]);
    expect(settleBillOccurrence(settled.data, due).ok).toBe(false);
    expect(payBill(settled.data, { ...due, expense: expense(50) }).ok).toBe(false);
  });

  it("refuses to skip a due date with linked expenses, and to link to a skipped one", () => {
    const partly = pay(workspace(), 100);
    const skip = skipBillOccurrence(partly, due);
    expect(skip.ok).toBe(false);
    expect(skip.ok ? "" : skip.error).toContain("linked");
    const skipped = skipBillOccurrence(workspace(), due);
    if (!skipped.ok) throw new Error(skipped.error);
    expect(payBill(skipped.data, { ...due, expense: expense(500) }).ok).toBe(false);
  });

  it("still lets one expense pay only one due date", () => {
    const saved = saveTransaction(workspace(), expense(100));
    if (!saved.ok) throw new Error(saved.error);
    const id = saved.data.transactions[0].id;
    const first = linkBillPayment(saved.data, { ...due, transactionId: id });
    if (!first.ok) throw new Error(first.error);
    expect(linkBillPayment(first.data, { ...due, transactionId: id }).ok).toBe(false);
  });

  it("undoes one payment or the settle mark, reopening the due date", () => {
    const partly = pay(pay(workspace(), 200), 100);
    const settled = settleBillOccurrence(partly, due);
    if (!settled.ok) throw new Error(settled.error);
    const settleRow = settled.data.billPayments.find((row) => row.status === "settled")!;
    const reopened = removeBillPayment(settled.data, settleRow.id);
    expect(reopened.ok && occurrenceInfo(reopened.data.bills[0], "2026-01-10", reopened.data).state).toBe("partly");
    const firstPaid = reopened.data.billPayments.find((row) => row.status === "paid")!;
    const less = removeBillPayment(reopened.data, firstPaid.id);
    expect(less.ok && occurrenceInfo(less.data.bills[0], "2026-01-10", less.data).paid).toBe(100);
    expect(less.data.transactions).toHaveLength(2);
  });
});

describe("migration for partial payments", () => {
  it("drops the one-row-per-due-date rule and enforces the state rules on the server", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("supabase/migrations/20261213120000_features_2_to_8.sql", "utf8").toLowerCase();
    expect(sql).toContain("drop constraint if exists bill_payments_bill_id_occurrence_date_key");
    expect(sql).toContain("status in ('skipped', 'settled') and transaction_id is null");
    expect(sql).toContain("on public.bill_payments (bill_id, occurrence_date) where status in ('skipped', 'settled')");
    expect(sql).toContain("expenses are linked to that due date");
    expect(sql).toContain("that due date is already paid");
    expect(sql).toContain("for update");
  });
});

describe("sample data", () => {
  it("shows a partly paid bill and a debt with one payment, whatever today is", async () => {
    const { buildFilledSample } = await import("../lib/domain/sample");
    for (const today of ["2026-01-01", "2026-01-02", "2026-03-15", "2026-03-31"]) {
      const sample = buildFilledSample(today);
      const internet = sample.bills.find((bill) => bill.id === "bill-internet")!;
      expect(occurrenceInfo(internet, internet.firstDueDate, sample).state).toBe("partly");
      expect(sample.billPayments.find((row) => row.id === "pay-laptop-1")).toBeTruthy();
    }
  });
});

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCsvImport, sampleCsvTemplate } from "../lib/domain/csv";
import {
  deleteBill,
  importParsedRows,
  linkBillPayment,
  payBill,
  removeBillPayment,
  saveBill,
  saveCategory,
  saveTransaction,
  skipBillOccurrence,
} from "../lib/domain/mutate";
import { buildEmptySample, buildFilledSample } from "../lib/domain/sample";
import { emptyWorkspace, SEEDED_INCOME_CATEGORIES, type WorkspaceData } from "../lib/domain/types";

function workspace(): WorkspaceData {
  return {
    ...emptyWorkspace(),
    paydays: ["2026-01-02", "2026-01-16", "2026-02-02", "2026-02-16", "2026-03-02"],
    accounts: [{ id: "checking", name: "Checking", type: "debit", openingBalance: 0, archived: false }],
    categories: [
      { id: "housing", name: "Housing", kind: "expense", archived: false },
      { id: "other", name: "Other", kind: "expense", archived: false },
      { id: "salary", name: "Salary", kind: "income", archived: false },
    ],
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

const expense = { type: "expense" as const, amount: 500, date: "2026-01-10", accountId: "checking", categoryId: "housing", bucketId: "needs", payee: "Landlord" };

function withExpense(data = workspace(), input = expense) {
  const saved = saveTransaction(data, input);
  if (!saved.ok) throw new Error(saved.error);
  return { data: saved.data, id: saved.data.transactions.at(-1)!.id };
}

describe("income and expense categories", () => {
  it("files income under income categories and expenses under expense categories", () => {
    const data = workspace();
    expect(saveTransaction(data, { type: "income", amount: 1000, date: "2026-01-02", accountId: "checking", categoryId: "salary" }).ok).toBe(true);
    const wrongIncome = saveTransaction(data, { type: "income", amount: 1000, date: "2026-01-02", accountId: "checking", categoryId: "other" });
    expect(wrongIncome.ok).toBe(false);
    expect(wrongIncome.ok ? "" : wrongIncome.error).toContain("income category");
    expect(saveTransaction(data, { ...expense, categoryId: "salary" }).ok).toBe(false);
    expect(
      saveTransaction(data, { ...expense, categoryId: null, splits: [{ categoryId: "salary", bucketId: "needs", amount: 500 }] }).ok,
    ).toBe(false);
  });

  it("allows the same name once per kind", () => {
    const data = workspace();
    expect(saveCategory(data, "Other", "income").ok).toBe(true);
    expect(saveCategory(data, "Other", "expense").ok).toBe(false);
    const added = saveCategory(data, "Bonus", "income");
    expect(added.ok && added.data.categories.at(-1)).toMatchObject({ name: "Bonus", kind: "income" });
  });

  it("seeds income categories in both samples and files the sample salary as income", () => {
    for (const sample of [buildEmptySample(), buildFilledSample("2026-01-15")]) {
      const income = sample.categories.filter((category) => category.kind === "income").map((category) => category.name);
      expect(income).toEqual([...SEEDED_INCOME_CATEGORIES]);
    }
    const filled = buildFilledSample("2026-01-15");
    const pay = filled.transactions.find((transaction) => transaction.type === "income");
    expect(filled.categories.find((category) => category.id === pay?.categoryId)?.kind).toBe("income");
  });

  it("matches CSV categories by kind, and the downloadable sample imports cleanly", () => {
    const lookup = {
      accounts: [{ name: "Checking" }, { name: "Savings" }],
      categories: [
        { name: "Groceries", kind: "expense" as const },
        { name: "Salary", kind: "income" as const },
      ],
      buckets: [{ name: "Needs" }],
    };
    expect(parseCsvImport(sampleCsvTemplate(), lookup).ok).toBe(true);
    const header = "date,type,amount,account,destination_account,category,budget_bucket,payee,note";
    expect(parseCsvImport(`${header}\n2026-01-05,income,10.00,Checking,,Groceries,,,`, lookup).ok).toBe(false);
    expect(parseCsvImport(`${header}\n2026-01-05,expense,10.00,Checking,,Salary,Needs,,`, lookup).ok).toBe(false);
  });

  it("imports CSV income into the income category when an expense category shares the name", () => {
    const data = { ...workspace(), categories: [...workspace().categories, { id: "other-income", name: "Other", kind: "income" as const, archived: false }] };
    const imported = importParsedRows(data, [
      { date: "2026-01-05", type: "income", amount: 10, account: "Checking", destinationAccount: null, category: "Other", budgetBucket: null, payee: "", note: "" },
      { date: "2026-01-05", type: "expense", amount: 5, account: "Checking", destinationAccount: null, category: "Other", budgetBucket: "Needs", payee: "", note: "" },
    ]);
    expect(imported.ok).toBe(true);
    expect(imported.data.transactions.map((transaction) => transaction.categoryId)).toEqual(["other-income", "other"]);
  });
});

describe("pinned expenses", () => {
  it("keeps one saved expense when the same expense is pinned twice", () => {
    const once = saveTransaction(workspace(), { ...expense, pin: true });
    const twice = once.ok ? saveTransaction(once.data, { ...expense, pin: true }) : once;
    expect(twice.ok && twice.data.savedExpenses).toHaveLength(1);
  });
});

describe("bill payments", () => {
  it("lets one expense pay only one bill due date", () => {
    const { data, id } = withExpense();
    const first = linkBillPayment(data, { billId: "rent", occurrenceDate: "2026-01-10", transactionId: id, periodStart: "2026-01-02" });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = linkBillPayment(first.data, { billId: "rent", occurrenceDate: "2026-02-10", transactionId: id, periodStart: "2026-02-02" });
    expect(second.ok).toBe(false);
  });

  it("rejects a date that is not a due date, a wrong period and a non-expense", () => {
    const { data, id } = withExpense();
    expect(linkBillPayment(data, { billId: "rent", occurrenceDate: "2026-01-11", transactionId: id, periodStart: "2026-01-02" }).ok).toBe(false);
    expect(linkBillPayment(data, { billId: "rent", occurrenceDate: "2026-01-10", transactionId: id, periodStart: "2026-01-16" }).ok).toBe(false);
    const income = saveTransaction(data, { type: "income", amount: 9, date: "2026-01-10", accountId: "checking", categoryId: "salary" });
    if (!income.ok) throw new Error(income.error);
    const incomeId = income.data.transactions.at(-1)!.id;
    expect(linkBillPayment(income.data, { billId: "rent", occurrenceDate: "2026-01-10", transactionId: incomeId, periodStart: "2026-01-02" }).ok).toBe(false);
  });

  it("drops the bill link when a linked expense is edited into income", () => {
    const { data, id } = withExpense();
    const linked = linkBillPayment(data, { billId: "rent", occurrenceDate: "2026-01-10", transactionId: id, periodStart: "2026-01-02" });
    if (!linked.ok) throw new Error(linked.error);
    const edited = saveTransaction(linked.data, { type: "income", amount: 500, date: "2026-01-10", accountId: "checking", categoryId: "salary" }, id);
    expect(edited.ok).toBe(true);
    expect(edited.data.billPayments).toEqual([]);
  });

  it("saves a new expense and its link together, or neither", () => {
    const paid = payBill(workspace(), { billId: "rent", occurrenceDate: "2026-01-10", periodStart: "2026-01-02", expense });
    expect(paid.ok).toBe(true);
    expect(paid.data.transactions).toHaveLength(1);
    expect(paid.data.billPayments[0]).toMatchObject({ status: "paid", transactionId: paid.data.transactions[0].id });

    const failed = payBill(workspace(), { billId: "rent", occurrenceDate: "2026-01-10", periodStart: "2026-01-16", expense });
    expect(failed.ok).toBe(false);
    expect(failed.data.transactions).toHaveLength(0);
    expect(failed.data.billPayments).toHaveLength(0);
  });

  it("skips a due date without an expense, and undo brings it back", () => {
    const skipped = skipBillOccurrence(workspace(), { billId: "rent", occurrenceDate: "2026-01-10" });
    expect(skipped.ok).toBe(true);
    expect(skipped.data.billPayments[0]).toMatchObject({ status: "skipped", transactionId: null, periodStart: null });
    expect(skipBillOccurrence(skipped.data, { billId: "rent", occurrenceDate: "2026-01-10" }).ok).toBe(false);
    const undone = removeBillPayment(skipped.data, skipped.data.billPayments[0].id);
    expect(undone.ok && undone.data.billPayments).toEqual([]);
  });

  it("deletes a bill with its marks and keeps the expense", () => {
    const paid = payBill(workspace(), { billId: "rent", occurrenceDate: "2026-01-10", periodStart: "2026-01-02", expense });
    const deleted = deleteBill(paid.data, "rent");
    expect(deleted.ok).toBe(true);
    expect(deleted.data.bills).toEqual([]);
    expect(deleted.data.billPayments).toEqual([]);
    expect(deleted.data.transactions).toHaveLength(1);
  });
});

describe("saving bills", () => {
  const input = { name: "Loan", expectedAmount: 1500, firstDueDate: "2026-01-15", unit: "month" as const, every: 1, endAfter: 12, endDate: null };

  it("saves frequency, duration and defaults, and edits in place", () => {
    const saved = saveBill(workspace(), { ...input, accountId: "checking", categoryId: "housing", bucketId: "needs" });
    expect(saved.ok).toBe(true);
    const loan = saved.data.bills.at(-1)!;
    expect(loan).toMatchObject({ unit: "month", every: 1, endAfter: 12, endDate: null, categoryId: "housing" });
    const edited = saveBill(saved.data, { ...input, id: loan.id, every: 2, endAfter: null, endDate: "2027-01-15" });
    expect(edited.ok && edited.data.bills.find((bill) => bill.id === loan.id)).toMatchObject({ every: 2, endAfter: null, endDate: "2027-01-15" });
  });

  it("clears interval and end on a once bill, and rejects bad input", () => {
    const once = saveBill(workspace(), { ...input, unit: "once", every: 5, endAfter: 3 });
    expect(once.ok && once.data.bills.at(-1)).toMatchObject({ unit: "once", every: 1, endAfter: null, endDate: null });
    expect(saveBill(workspace(), { ...input, every: 0 }).ok).toBe(false);
    expect(saveBill(workspace(), { ...input, endAfter: 3, endDate: "2027-01-01" }).ok).toBe(false);
    expect(saveBill(workspace(), { ...input, categoryId: "salary" }).ok).toBe(false);
  });
});

describe("migration for categories and bills", () => {
  const sql = readFileSync(
    path.join(process.cwd(), "supabase/migrations/20261212120000_income_categories_and_bill_schedules.sql"),
    "utf8",
  ).toLowerCase();

  it("adds category kinds, bill schedules, skipped payments and the one-step pay function", () => {
    expect(sql).toContain("add column if not exists kind text not null default 'expense'");
    expect(sql).toContain("on public.categories (user_id, kind, lower(name)) where archived = false");
    expect(sql).toContain("interval_unit in ('once', 'week', 'month', 'year')");
    expect(sql).toContain("interval_count between 1 and 52");
    expect(sql).toContain("drop column if exists repeat");
    expect(sql).toContain("status = 'skipped' and transaction_id is null");
    expect(sql).toContain("create unique index if not exists bill_payments_transaction_unique");
    expect(sql).toContain("create or replace function public.pay_bill(payload jsonb)");
    expect(sql).toContain("grant execute on function public.pay_bill(jsonb) to authenticated");
    expect(sql).toContain("revoke all on function public.pay_bill(jsonb) from public, anon");
  });

  it("checks bill-payment ownership, expense type and period on the server", () => {
    const guard = sql.slice(sql.indexOf("function private.assert_bill_payment"), sql.indexOf("create trigger bill_payments_assert"));
    expect(guard).toContain("auth.uid()");
    expect(guard).toContain("b.user_id = new.user_id");
    expect(guard).toContain("t.user_id = new.user_id");
    expect(guard).toContain("a bill is paid with an expense");
    expect(guard).toContain("period does not contain this due date");
  });
});

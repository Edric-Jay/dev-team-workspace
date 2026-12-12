import { describe, expect, it } from "vitest";
import { categoryTotals, periodIncomeSummary } from "../lib/domain/reports";
import { emptyWorkspace, type Transaction, type WorkspaceData } from "../lib/domain/types";

const period = { start: "2026-02-01", end: "2026-02-28" };

function tx(id: string, type: Transaction["type"], amount: number, date: string, categoryId: string | null): Transaction {
  return {
    id,
    type,
    amount,
    date,
    accountId: "checking",
    destinationAccountId: type === "transfer" ? "savings" : null,
    categoryId,
    bucketId: type === "expense" ? "needs" : null,
    payee: "",
    note: "",
    savingsGoalId: null,
    paydaySalary: false,
    createdAt: `${date}T00:00:00.000Z`,
  };
}

function workspace(): WorkspaceData {
  return {
    ...emptyWorkspace(),
    paydays: ["2026-01-01", "2026-02-01", "2026-03-01"],
    categories: [
      { id: "groceries", name: "Groceries", kind: "expense", archived: false },
      { id: "dining", name: "Dining", kind: "expense", archived: false },
      { id: "old", name: "Old", kind: "expense", archived: true },
      { id: "salary", name: "Salary", kind: "income", archived: false },
      { id: "gift", name: "Gift", kind: "income", archived: false },
    ],
    transactions: [
      tx("jan-food", "expense", 50, "2026-01-10", "groceries"),
      tx("food", "expense", 80, "2026-02-03", "groceries"),
      tx("split", "expense", 60, "2026-02-04", null),
      tx("archived", "expense", 20, "2026-02-05", "old"),
      tx("move", "transfer", 500, "2026-02-06", null),
      tx("outside", "expense", 999, "2026-03-02", "groceries"),
      tx("pay", "income", 2000, "2026-02-01", "salary"),
      tx("present", "income", 500, "2026-02-14", "gift"),
    ],
    splits: [
      { id: "s1", transactionId: "split", categoryId: "groceries", bucketId: "needs", amount: 40 },
      { id: "s2", transactionId: "split", categoryId: "dining", bucketId: "needs", amount: 20 },
    ],
  };
}

describe("category totals", () => {
  it("counts split lines by their own category, keeps archived categories, and ignores transfers and other periods", () => {
    const totals = categoryTotals(workspace(), period, "expense");
    expect(totals.total).toBe(160);
    expect(totals.rows.map((row) => [row.name, row.total])).toEqual([
      ["Groceries", 120],
      ["Dining", 20],
      ["Old", 20],
    ]);
    expect(totals.rows[0].share).toBeCloseTo(0.75);
    expect(totals.rows[0]).toMatchObject({ previous: 50, change: 70 });
    expect(totals.rows.find((row) => row.name === "Old")?.archived).toBe(true);
  });

  it("totals income by income category", () => {
    expect(categoryTotals(workspace(), period, "income").rows.map((row) => [row.name, row.total])).toEqual([
      ["Salary", 2000],
      ["Gift", 500],
    ]);
  });

  it("has no change figures without a previous period, and handles an empty period", () => {
    const first = categoryTotals(workspace(), { start: "2026-01-01", end: "2026-01-31" }, "expense");
    expect(first.rows[0]).toMatchObject({ total: 50, previous: null, change: null });
    const empty = categoryTotals({ ...workspace(), transactions: [] }, period, "expense");
    expect(empty).toMatchObject({ total: 0, rows: [] });
  });
});

describe("planned versus actual take-home", () => {
  it("reports actual income with no plan", () => {
    expect(periodIncomeSummary(workspace(), period)).toMatchObject({ planned: null, actual: 2500, difference: null });
  });

  it("reports under and over plan, ignoring transfers and income outside the period", () => {
    const under = periodIncomeSummary({ ...workspace(), plans: [{ periodStart: "2026-02-01", plannedTakeHome: 3000 }] }, period);
    expect(under).toMatchObject({ planned: 3000, actual: 2500, difference: -500 });
    const over = periodIncomeSummary({ ...workspace(), plans: [{ periodStart: "2026-02-01", plannedTakeHome: 2200 }] }, period);
    expect(over.difference).toBe(300);
    expect(over.byCategory.map((row) => row.name)).toEqual(["Salary", "Gift"]);
  });
});

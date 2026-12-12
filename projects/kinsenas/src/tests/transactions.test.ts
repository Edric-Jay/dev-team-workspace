import { describe, expect, it } from "vitest";
import { periodCashFlow, spentForBucket } from "../lib/domain/ledger";
import { deleteTransaction, saveTransaction } from "../lib/domain/mutate";
import { emptyWorkspace, type WorkspaceData } from "../lib/domain/types";
import { canSaveTransaction, leftToAssign } from "../lib/domain/validation";
import { periodContaining } from "../lib/domain/periods";

const base = {
  amount: 25,
  date: "2026-01-02",
  accountId: "checking",
  destinationAccountId: null,
  categoryId: null,
  bucketId: null,
  savingsContribution: false,
  savingsGoalId: null,
  splits: [],
};

function workspace(): WorkspaceData {
  return {
    ...emptyWorkspace(),
    accounts: [
      { id: "checking", name: "Checking", type: "debit", openingBalance: 0, archived: false },
      { id: "savings", name: "Savings", type: "debit", openingBalance: 0, archived: false },
    ],
    categories: [
      { id: "groceries", name: "Groceries", kind: "expense", archived: false },
      { id: "salary", name: "Salary", kind: "income", archived: false },
    ],
    buckets: [
      { id: "bucket-a", name: "Groceries", archived: false },
      { id: "bucket-b", name: "Dining", archived: false },
    ],
    goals: [{ id: "goal", name: "Emergency", targetAmount: 100, savedAmount: 10, targetDate: null }],
    paydays: ["2026-01-02", "2026-01-09"],
  };
}

describe("transaction rules", () => {
  it("requires a category and a budget bucket for an expense only", () => {
    expect(canSaveTransaction({ ...base, type: "expense", categoryId: null, bucketId: "bucket-a" }).ok).toBe(false);
    expect(canSaveTransaction({ ...base, type: "expense", categoryId: "groceries", bucketId: null }).ok).toBe(false);
    expect(canSaveTransaction({ ...base, type: "income", categoryId: "groceries", bucketId: null }).ok).toBe(true);
    expect(
      canSaveTransaction({
        ...base,
        type: "transfer",
        destinationAccountId: "savings",
        categoryId: null,
        bucketId: null,
      }).ok,
    ).toBe(true);
  });

  it("adds a marked savings transfer to the goal and leaves income and expenses unchanged", () => {
    const marked = saveTransaction(workspace(), {
      type: "transfer",
      amount: 25,
      date: "2026-01-02",
      accountId: "checking",
      destinationAccountId: "savings",
      savingsContribution: true,
      savingsGoalId: "goal",
    });
    expect(marked.ok).toBe(true);
    if (!marked.ok) return;
    expect(marked.data.goals[0]?.savedAmount).toBe(35);
    expect(periodCashFlow(marked.data.transactions)).toEqual({ income: 0, expenses: 0, net: 0 });

    const unmarked = saveTransaction(workspace(), {
      type: "transfer",
      amount: 25,
      date: "2026-01-02",
      accountId: "checking",
      destinationAccountId: "savings",
      savingsContribution: false,
    });
    expect(unmarked.ok).toBe(true);
    if (!unmarked.ok) return;
    expect(unmarked.data.goals[0]?.savedAmount).toBe(10);

    const created = saveTransaction(workspace(), {
      type: "transfer",
      amount: 25,
      date: "2026-01-02",
      accountId: "checking",
      destinationAccountId: "savings",
      savingsContribution: true,
      savingsGoalId: "goal",
    });
    if (!created.ok) return;
    const entryId = created.data.transactions[0]?.id ?? "";
    const edited = saveTransaction(
      created.data,
      {
        type: "transfer",
        amount: 40,
        date: "2026-01-02",
        accountId: "checking",
        destinationAccountId: "savings",
        savingsContribution: true,
        savingsGoalId: "goal",
      },
      entryId,
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.data.goals[0]?.savedAmount).toBe(50);
    const removed = deleteTransaction(edited.data, entryId);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.data.goals[0]?.savedAmount).toBe(10);
  });

  it("keeps a partial split unsaved and applies each saved line to its bucket", () => {
    const partial = [
      { categoryId: "groceries", bucketId: "bucket-a", amount: 20 },
      { categoryId: "groceries", bucketId: "bucket-b", amount: 20 },
    ];
    expect(leftToAssign(50, partial)).toBe(10);
    expect(canSaveTransaction({ ...base, type: "expense", amount: 50, splits: partial }).ok).toBe(false);

    const saved = saveTransaction(workspace(), {
      type: "expense",
      amount: 50,
      date: "2026-01-02",
      accountId: "checking",
      splits: [
        { categoryId: "groceries", bucketId: "bucket-a", amount: 20 },
        { categoryId: "groceries", bucketId: "bucket-b", amount: 30 },
      ],
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const period = periodContaining(["2026-01-02", "2026-01-09"], "2026-01-02");
    if (!period) throw new Error("Expected a completable period.");
    expect(spentForBucket(saved.data, "bucket-a", period)).toBe(20);
    expect(spentForBucket(saved.data, "bucket-b", period)).toBe(30);
  });
});

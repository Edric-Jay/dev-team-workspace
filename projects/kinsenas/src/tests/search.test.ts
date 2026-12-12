import { describe, expect, it } from "vitest";
import { filterTransactions } from "../lib/domain/ledger";
import { payeeSuggestions, queryAmount, searchTransactions } from "../lib/domain/search";
import { emptyWorkspace, type Transaction, type WorkspaceData } from "../lib/domain/types";

function tx(id: string, overrides: Partial<Transaction>): Transaction {
  return {
    id,
    type: "expense",
    amount: 10,
    date: "2026-02-01",
    accountId: "checking",
    destinationAccountId: null,
    categoryId: "dining",
    bucketId: "wants",
    payee: "",
    note: "",
    savingsGoalId: null,
    paydaySalary: false,
    createdAt: "2026-02-01T00:00:00.000Z",
    ...overrides,
  };
}

function workspace(): WorkspaceData {
  return {
    ...emptyWorkspace(),
    categories: [
      { id: "dining", name: "Dining", kind: "expense", archived: false },
      { id: "transport", name: "Transport", kind: "expense", archived: false },
      { id: "groceries", name: "Groceries", kind: "expense", archived: false },
      { id: "old", name: "Old", kind: "expense", archived: true },
      { id: "salary", name: "Salary", kind: "income", archived: false },
    ],
    buckets: [
      { id: "needs", name: "Needs", archived: false },
      { id: "wants", name: "Wants", archived: false },
    ],
    transactions: [
      tx("cafe", { payee: "Café Lumière", amount: 180, note: "Brunch" }),
      tx("grab1", { payee: "Grab", amount: 245.5, categoryId: "transport", bucketId: "needs", date: "2026-01-05" }),
      tx("grab2", { payee: "grab", amount: 99, categoryId: "transport", bucketId: "needs", date: "2026-01-20" }),
      tx("grab3", { payee: "Grab", amount: 320, categoryId: "dining", bucketId: "wants", date: "2026-02-03" }),
      tx("split", { payee: "SM Supermarket", amount: 1250.5, categoryId: null, bucketId: null }),
      tx("archived", { payee: "Old Shop", categoryId: "old", bucketId: "wants" }),
      tx("pay", { type: "income", payee: "Employer", amount: 20000, categoryId: "salary", bucketId: null }),
    ],
    splits: [{ id: "s1", transactionId: "split", categoryId: "groceries", bucketId: "needs", amount: 1250.5 }],
  };
}

const ids = (rows: Transaction[]) => rows.map((row) => row.id);

describe("transaction search", () => {
  it("ignores case and accents in payee and note", () => {
    expect(ids(searchTransactions(workspace(), "cafe lumiere"))).toEqual(["cafe"]);
    expect(ids(searchTransactions(workspace(), "BRUNCH"))).toEqual(["cafe"]);
  });

  it("matches category names, including split line categories", () => {
    expect(ids(searchTransactions(workspace(), "transport"))).toEqual(["grab1", "grab2"]);
    expect(ids(searchTransactions(workspace(), "grocer"))).toEqual(["split"]);
  });

  it("matches an amount exactly or within 1.00", () => {
    expect(queryAmount("1,250.50")).toBe(1250.5);
    expect(queryAmount("₱99")).toBe(99);
    expect(queryAmount("grab")).toBeNull();
    expect(ids(searchTransactions(workspace(), "1,250.50"))).toEqual(["split"]);
    expect(ids(searchTransactions(workspace(), "245"))).toEqual(["grab1"]);
    expect(ids(searchTransactions(workspace(), "₱99.80"))).toEqual(["grab2"]);
  });

  it("combines with the other filters", () => {
    const rows = filterTransactions(workspace(), { query: "grab", from: "2026-01-10", through: null, accountId: null, type: null, categoryId: "transport", bucketId: null });
    expect(ids(rows)).toEqual(["grab2"]);
  });
});

describe("payee suggestions", () => {
  it("groups payees case-insensitively and suggests the most used category and bucket", () => {
    const [grab] = payeeSuggestions(workspace(), "expense", "gr");
    expect(grab).toMatchObject({ payee: "Grab", categoryId: "transport", bucketId: "needs", uses: 3 });
  });

  it("only suggests payees of the same type, and no bucket for income", () => {
    expect(payeeSuggestions(workspace(), "income", "").map((item) => item.payee)).toEqual(["Employer"]);
    expect(payeeSuggestions(workspace(), "income", "")[0].bucketId).toBeNull();
    expect(payeeSuggestions(workspace(), "expense", "employ")).toEqual([]);
  });

  it("puts payees that start with the text first and does not suggest archived categories", () => {
    expect(payeeSuggestions(workspace(), "expense", "s")[0].payee).toBe("SM Supermarket");
    expect(payeeSuggestions(workspace(), "expense", "old shop")[0].categoryId).toBeNull();
  });
});

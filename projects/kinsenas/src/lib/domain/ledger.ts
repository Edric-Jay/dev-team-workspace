import { matchesQuery } from "./search";
import { roundMoney } from "./money";
import type { Period, Transaction, TxType, WorkspaceData } from "./types";

export function periodCashFlow(transactions: { type: TxType; amount: number }[]): {
  income: number;
  expenses: number;
  net: number;
} {
  let income = 0;
  let expenses = 0;
  for (const transaction of transactions) {
    if (transaction.type === "income") income += transaction.amount;
    else if (transaction.type === "expense") expenses += transaction.amount;
  }
  income = roundMoney(income);
  expenses = roundMoney(expenses);
  return { income, expenses, net: roundMoney(income - expenses) };
}

export function applySavingsContribution(saved: number, amount: number, marked: boolean): number {
  return marked ? roundMoney(saved + amount) : saved;
}

export type Contribution = { goalId: string; amount: number } | null;

export function savingsDeltas(before: Contribution, after: Contribution): { goalId: string; delta: number }[] {
  const totals = new Map<string, number>();
  if (before) totals.set(before.goalId, roundMoney((totals.get(before.goalId) ?? 0) - before.amount));
  if (after) totals.set(after.goalId, roundMoney((totals.get(after.goalId) ?? 0) + after.amount));
  return [...totals.entries()]
    .filter(([, delta]) => delta !== 0)
    .map(([goalId, delta]) => ({ goalId, delta }));
}

export function inPeriod(date: string, period: Period): boolean {
  return date >= period.start && date <= period.end;
}

/** The bucket a savings transfer with no goal counts to: the active one named "Savings". */
export function savingsBucketOf<B extends { id: string; name: string; archived: boolean }>(buckets: B[]): B | null {
  return buckets.find((bucket) => !bucket.archived && bucket.name.trim().toLowerCase() === "savings") ?? null;
}

/** Whether a transaction is money set aside: a transfer to a savings goal, or one counted to a savings bucket. */
export function isSavingsTransfer(transaction: { type: string; savingsGoalId: string | null; bucketId: string | null }): boolean {
  return transaction.type === "transfer" && Boolean(transaction.savingsGoalId || transaction.bucketId);
}

export function spentForBucket(data: Pick<WorkspaceData, "transactions" | "splits">, bucketId: string, period: Period): number {
  let total = 0;
  for (const transaction of data.transactions) {
    if (!inPeriod(transaction.date, period)) continue;
    // A savings transfer with no goal counts to the bucket it was set aside for (the Savings bucket).
    if (transaction.type === "transfer") {
      if (transaction.bucketId === bucketId) total += transaction.amount;
      continue;
    }
    if (transaction.type !== "expense") continue;
    const lines = data.splits.filter((split) => split.transactionId === transaction.id);
    if (lines.length > 0) {
      for (const line of lines) {
        if (line.bucketId === bucketId) total += line.amount;
      }
    } else if (transaction.bucketId === bucketId) {
      total += transaction.amount;
    }
  }
  return roundMoney(total);
}

export function accountBalance(
  account: { id: string; openingBalance: number },
  transactions: Transaction[],
  today: string,
): number {
  let balance = account.openingBalance;
  for (const transaction of transactions) {
    if (transaction.date > today) continue;
    if (transaction.type === "income" && transaction.accountId === account.id) balance += transaction.amount;
    if (transaction.type === "expense" && transaction.accountId === account.id) balance -= transaction.amount;
    if (transaction.type === "transfer") {
      if (transaction.accountId === account.id) balance -= transaction.amount;
      if (transaction.destinationAccountId === account.id) balance += transaction.amount;
    }
  }
  return roundMoney(balance);
}

export function accountSignedAmount(accountId: string, transaction: Transaction): number | null {
  if (transaction.type === "income" && transaction.accountId === accountId) return transaction.amount;
  if (transaction.type === "expense" && transaction.accountId === accountId) return -transaction.amount;
  if (transaction.type === "transfer" && transaction.accountId === accountId) return -transaction.amount;
  if (transaction.type === "transfer" && transaction.destinationAccountId === accountId) return transaction.amount;
  return null;
}

export type LedgerFilters = {
  query: string;
  from: string | null;
  through: string | null;
  accountId: string | null;
  type: TxType | null;
  categoryId: string | null;
  bucketId: string | null;
};

/** Applies the ledger filters. The search query matches payee, note, category name and amount (see search.ts). */
export function filterTransactions(data: Pick<WorkspaceData, "transactions" | "splits"> & Partial<Pick<WorkspaceData, "categories">>, filters: LedgerFilters): Transaction[] {
  const searchable = { ...data, categories: data.categories ?? [] };
  return data.transactions.filter((transaction) => {
    if (filters.query.trim() && !matchesQuery(searchable, transaction, filters.query)) return false;
    if (filters.from && transaction.date < filters.from) return false;
    if (filters.through && transaction.date > filters.through) return false;
    if (
      filters.accountId &&
      transaction.accountId !== filters.accountId &&
      transaction.destinationAccountId !== filters.accountId
    ) {
      return false;
    }
    if (filters.type && transaction.type !== filters.type) return false;
    if (filters.categoryId) {
      const lines = data.splits.filter((split) => split.transactionId === transaction.id);
      const matches =
        transaction.categoryId === filters.categoryId || lines.some((line) => line.categoryId === filters.categoryId);
      if (!matches) return false;
    }
    if (filters.bucketId) {
      const lines = data.splits.filter((split) => split.transactionId === transaction.id);
      const matches = transaction.bucketId === filters.bucketId || lines.some((line) => line.bucketId === filters.bucketId);
      if (!matches) return false;
    }
    return true;
  });
}

export function groupByDay(transactions: Transaction[]): { date: string; items: Transaction[] }[] {
  const sorted = [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
    return a.id < b.id ? 1 : -1;
  });
  const groups: { date: string; items: Transaction[] }[] = [];
  for (const transaction of sorted) {
    const last = groups[groups.length - 1];
    if (!last || last.date !== transaction.date) groups.push({ date: transaction.date, items: [transaction] });
    else last.items.push(transaction);
  }
  return groups;
}

export function activeAccounts<T extends { archived: boolean }>(accounts: T[]): T[] {
  return accounts.filter((account) => !account.archived);
}

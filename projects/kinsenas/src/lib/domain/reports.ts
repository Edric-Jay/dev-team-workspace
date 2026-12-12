import { debtStatus, occurrenceDates, occurrenceInfo, type DebtStatus, type OccurrenceState } from "./bills";
import { figuresForBucket } from "./budget";
import { inPeriod, periodCashFlow } from "./ledger";
import { roundMoney } from "./money";
import { previousPeriod } from "./periods";
import type { CategoryKind, Period, WorkspaceData } from "./types";

export type CategoryTotal = {
  categoryId: string;
  name: string;
  archived: boolean;
  total: number;
  /** Share of the period total, 0 to 1. */
  share: number;
  /** Total in the previous payday period, or null when there is no previous period. */
  previous: number | null;
  /** total - previous, or null when there is no previous period. */
  change: number | null;
};

export type CategoryTotals = { total: number; rows: CategoryTotal[]; previousPeriod: Period | null };

type Ledger = Pick<WorkspaceData, "transactions" | "splits" | "categories" | "paydays">;

/** Sums by category for one kind in a period. Expenses count split lines by their own category; transfers never count. */
function sumsByCategory(data: Ledger, period: Period, kind: CategoryKind): Map<string, number> {
  const sums = new Map<string, number>();
  const add = (categoryId: string | null, amount: number) => {
    if (!categoryId) return;
    sums.set(categoryId, (sums.get(categoryId) ?? 0) + amount);
  };
  for (const transaction of data.transactions) {
    if (transaction.type !== kind || !inPeriod(transaction.date, period)) continue;
    const lines = kind === "expense" ? data.splits.filter((split) => split.transactionId === transaction.id) : [];
    if (lines.length > 0) for (const line of lines) add(line.categoryId, line.amount);
    else add(transaction.categoryId, transaction.amount);
  }
  return sums;
}

/** Category totals for the period, largest first, with each category's share and its change from the previous period. */
export function categoryTotals(data: Ledger, period: Period, kind: CategoryKind): CategoryTotals {
  const current = sumsByCategory(data, period, kind);
  const before = previousPeriod(data.paydays, period);
  const previous = before ? sumsByCategory(data, before, kind) : null;
  const total = roundMoney([...current.values()].reduce((sum, value) => sum + value, 0));
  const ids = new Set([...current.keys(), ...(previous ? previous.keys() : [])]);
  const rows: CategoryTotal[] = [];
  for (const categoryId of ids) {
    const category = data.categories.find((item) => item.id === categoryId);
    const amount = roundMoney(current.get(categoryId) ?? 0);
    const prior = previous ? roundMoney(previous.get(categoryId) ?? 0) : null;
    if (amount === 0 && !prior) continue;
    rows.push({
      categoryId,
      name: category?.name ?? "Unknown category",
      archived: category?.archived ?? false,
      total: amount,
      share: total > 0 ? amount / total : 0,
      previous: prior,
      change: prior === null ? null : roundMoney(amount - prior),
    });
  }
  rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  return { total, rows, previousPeriod: before };
}

export type IncomeSummary = {
  planned: number | null;
  actual: number;
  /** actual - planned, or null with no plan. */
  difference: number | null;
  byCategory: CategoryTotal[];
};

/** Planned take-home against the income that arrived in the period. Transfers are not income. */
export function periodIncomeSummary(data: Ledger & Pick<WorkspaceData, "plans">, period: Period): IncomeSummary {
  const plan = data.plans.find((item) => item.periodStart === period.start) ?? null;
  const totals = categoryTotals(data, period, "income");
  const uncategorized = data.transactions
    .filter((transaction) => transaction.type === "income" && !transaction.categoryId && inPeriod(transaction.date, period))
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const actual = roundMoney(totals.total + uncategorized);
  return {
    planned: plan ? plan.plannedTakeHome : null,
    actual,
    difference: plan ? roundMoney(actual - plan.plannedTakeHome) : null,
    byCategory: totals.rows.filter((row) => row.total > 0),
  };
}

export type ReportBill = { billId: string; name: string; date: string; state: OccurrenceState; paid: number; expected: number };
export type ReportBucket = { bucketId: string; name: string; limit: number; incoming: number; spent: number; remaining: number };
export type ReportDebt = { billId: string; name: string } & DebtStatus;

export type PeriodReport = {
  period: Period;
  income: CategoryTotals;
  expenses: CategoryTotals;
  takeHome: IncomeSummary;
  cashFlow: { income: number; expenses: number; net: number };
  buckets: ReportBucket[];
  bills: ReportBill[];
  debts: ReportDebt[];
};

/** Everything the printable period report shows, for one payday period. */
export function periodReport(data: WorkspaceData, period: Period): PeriodReport {
  const bills: ReportBill[] = data.bills
    .flatMap((bill) =>
      occurrenceDates(bill, period.start, period.end).map((date) => {
        const info = occurrenceInfo(bill, date, data);
        return { billId: bill.id, name: bill.name, date, state: info.state, paid: info.paid, expected: info.expected };
      }),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  const buckets: ReportBucket[] = data.buckets
    .map((bucket) => {
      const figures = figuresForBucket(data, data.paydays, bucket.id, period);
      return { ...figures, name: bucket.name, archived: bucket.archived };
    })
    .filter((row) => !row.archived || row.spent !== 0 || row.limit !== 0)
    .map(({ bucketId, name, limit, incoming, spent, remaining }) => ({ bucketId, name, limit, incoming, spent, remaining }));
  const debts: ReportDebt[] = data.bills.flatMap((bill) => {
    const status = debtStatus(bill, data);
    return status ? [{ billId: bill.id, name: bill.name, ...status }] : [];
  });
  return {
    period,
    income: categoryTotals(data, period, "income"),
    expenses: categoryTotals(data, period, "expense"),
    takeHome: periodIncomeSummary(data, period),
    cashFlow: periodCashFlow(data.transactions.filter((transaction) => inPeriod(transaction.date, period))),
    buckets,
    bills,
    debts,
  };
}

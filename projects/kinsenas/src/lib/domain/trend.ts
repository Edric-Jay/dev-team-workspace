/** Spending in each payday period, oldest first, ending with `period`: the payday-to-payday trend. */
import { periodCashFlow } from "./ledger";
import { previousPeriod } from "./periods";
import type { Period, WorkspaceData } from "./types";

export type TrendPoint = { period: Period; expenses: number; income: number };

export function paydayTrend(data: Pick<WorkspaceData, "paydays" | "transactions">, period: Period, count = 6): TrendPoint[] {
  const periods: Period[] = [period];
  while (periods.length < count) {
    const before = previousPeriod(data.paydays, periods[0]);
    if (!before) break;
    periods.unshift(before);
  }
  return periods.map((item) => {
    const flow = periodCashFlow(data.transactions.filter((row) => row.date >= item.start && row.date <= item.end));
    return { period: item, expenses: flow.expenses, income: flow.income };
  });
}

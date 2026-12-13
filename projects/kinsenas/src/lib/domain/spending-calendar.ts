/** Spending per day for a month grid: expenses only (transfers move money, income is not spending). */
import { roundMoney } from "./money";
import type { Transaction } from "./types";

export type SpendingDay = { date: string; spent: number; count: number };

export function monthSpending(rows: Pick<Transaction, "type" | "amount" | "date">[], year: number, month: number): { days: SpendingDay[]; total: number; busiest: number } {
  const prefix = `${year}-${String(month).padStart(2, "0")}-`;
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const days: SpendingDay[] = Array.from({ length }, (_, index) => ({ date: `${prefix}${String(index + 1).padStart(2, "0")}`, spent: 0, count: 0 }));
  for (const row of rows) {
    if (row.type !== "expense" || !row.date.startsWith(prefix)) continue;
    const day = days[Number(row.date.slice(8, 10)) - 1];
    if (!day) continue;
    day.spent = roundMoney(day.spent + row.amount);
    day.count++;
  }
  const total = roundMoney(days.reduce((sum, day) => sum + day.spent, 0));
  return { days, total, busiest: Math.max(0, ...days.map((day) => day.spent)) };
}

/** 0–4: how heavy a day's spending is against the month's busiest day, for shading (always shown with the amount). */
export function spendingLevel(spent: number, busiest: number): 0 | 1 | 2 | 3 | 4 {
  if (spent <= 0 || busiest <= 0) return 0;
  const share = spent / busiest;
  return share > 0.75 ? 4 : share > 0.5 ? 3 : share > 0.25 ? 2 : 1;
}

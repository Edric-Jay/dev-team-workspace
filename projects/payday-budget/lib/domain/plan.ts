import { figuresForBucket } from "./budget";
import { periodCashFlow } from "./ledger";
import { roundMoney } from "./money";
import type { Period, WorkspaceData } from "./types";

export const SHARE_BUCKETS = [
  { name: "Needs", ratio: 0.5 },
  { name: "Wants", ratio: 0.3 },
  { name: "Savings", ratio: 0.2 },
] as const;

export type ShareLimit = { name: (typeof SHARE_BUCKETS)[number]["name"]; amount: number };

export function shareLimits(plannedTakeHome: number): ShareLimit[] | null {
  if (!Number.isFinite(plannedTakeHome) || plannedTakeHome <= 0) return null;
  const needs = roundMoney(plannedTakeHome * 0.5);
  const wants = roundMoney(plannedTakeHome * 0.3);
  const savings = roundMoney(plannedTakeHome - needs - wants);
  return [
    { name: "Needs", amount: needs },
    { name: "Wants", amount: wants },
    { name: "Savings", amount: savings },
  ];
}

export type ForecastBucket = {
  name: ShareLimit["name"];
  missing: boolean;
  spent: number | null;
  limit: number | null;
  incoming: number | null;
  remaining: number | null;
};

export type PaydayForecast = {
  visible: boolean;
  salary: number | null;
  plannedTakeHome: number | null;
  leftToSpend: number | null;
  line: string;
  buckets: ForecastBucket[];
};

export function paydayForecast(data: WorkspaceData, period: Period | null): PaydayForecast {
  if (!period) {
    return { visible: false, salary: null, plannedTakeHome: null, leftToSpend: null, line: "", buckets: [] };
  }
  const salaryTx = data.transactions.find(
    (transaction) =>
      transaction.type === "income" &&
      transaction.paydaySalary &&
      transaction.date >= period.start &&
      transaction.date <= period.end,
  );
  const plan = data.plans.find((item) => item.periodStart === period.start) ?? null;
  const salary = salaryTx ? salaryTx.amount : null;
  const plannedTakeHome = plan ? plan.plannedTakeHome : null;
  const rows = data.transactions.filter((transaction) => transaction.date >= period.start && transaction.date <= period.end);
  const leftToSpend = plan ? roundMoney(plan.plannedTakeHome - periodCashFlow(rows).expenses) : null;
  const buckets = SHARE_BUCKETS.map((share) => {
    const bucket = data.buckets.find((item) => !item.archived && item.name.toLowerCase() === share.name.toLowerCase());
    if (!bucket) return { name: share.name, missing: true, spent: null, limit: null, incoming: null, remaining: null };
    const figures = figuresForBucket(data, data.paydays, bucket.id, period);
    return { name: share.name, missing: false, spent: figures.spent, limit: figures.limit, incoming: figures.incoming, remaining: figures.remaining };
  });
  let line = "The forecast is waiting for a linked payday salary.";
  if (salary !== null && plan) {
    line = salary >= plan.plannedTakeHome
      ? "Payday salary covers the planned take-home."
      : "Payday salary does not cover the planned take-home.";
  } else if (salary !== null) {
    line = "No plan yet.";
  }
  return { visible: true, salary, plannedTakeHome, leftToSpend, line, buckets };
}

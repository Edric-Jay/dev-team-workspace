import { describe, expect, it } from "vitest";
import { roundMoney } from "../lib/domain/money";
import { paydayForecast, shareLimits } from "../lib/domain/plan";
import { savePlan, saveTransaction } from "../lib/domain/mutate";
import { emptyWorkspace, type WorkspaceData } from "../lib/domain/types";
import { canSavePlan } from "../lib/domain/validation";

function periodWorkspace(): WorkspaceData {
  return {
    ...emptyWorkspace(),
    paydays: ["2026-03-06", "2026-04-03", "2026-05-18"],
    accounts: [
      { id: "checking", name: "Checking", type: "debit", openingBalance: 0, archived: false },
      { id: "savings", name: "Savings", type: "debit", openingBalance: 0, archived: false },
    ],
    categories: [
      { id: "other", name: "Other income", kind: "income", archived: false },
      { id: "other-expense", name: "Other", kind: "expense", archived: false },
    ],
  };
}

describe("50/30/20 plan and payday forecast", () => {
  it("splits 2200 into Needs, Wants, and Savings and writes those limits", () => {
    const limits = shareLimits(2200);
    expect(limits).toEqual([
      { name: "Needs", amount: 1100 },
      { name: "Wants", amount: 660 },
      { name: "Savings", amount: 440 },
    ]);
    expect(limits?.reduce((sum, share) => sum + share.amount, 0)).toBe(2200);
    const before = periodWorkspace();
    const saved = savePlan(before, { periodStart: "2026-03-06", plannedTakeHome: 2200 });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.data.transactions).toEqual([]);
    expect(saved.data.plans).toEqual([{ periodStart: "2026-03-06", plannedTakeHome: 2200 }]);
    for (const share of limits ?? []) {
      const bucket = saved.data.buckets.find((item) => item.name === share.name);
      expect(bucket).toBeTruthy();
      expect(saved.data.bucketSettings.find((setting) => setting.bucketId === bucket?.id)?.limitAmount).toBe(share.amount);
    }
  });

  it("keeps 100.01 after cent rounding", () => {
    const limits = shareLimits(100.01);
    expect(roundMoney((limits ?? []).reduce((sum, share) => sum + share.amount, 0))).toBe(100.01);
  });

  it("refuses a blank, zero, or negative planned take-home", () => {
    expect(canSavePlan(0)).toBe(false);
    expect(canSavePlan(-1)).toBe(false);
    expect(shareLimits(0)).toBeNull();
    const saved = savePlan(periodWorkspace(), { periodStart: "2026-03-06", plannedTakeHome: 0 });
    expect(saved.ok).toBe(false);
  });

  it("keeps one payday salary per period and leaves another period marked", () => {
    const first = saveTransaction(periodWorkspace(), {
      type: "income",
      amount: 2200,
      date: "2026-03-06",
      accountId: "checking",
      categoryId: "other",
      paydaySalary: true,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.data.transactions[0]?.amount).toBe(2200);
    expect(first.data.transactions[0]?.paydaySalary).toBe(true);
    const second = saveTransaction(first.data, {
      type: "income",
      amount: 100,
      date: "2026-03-20",
      accountId: "checking",
      categoryId: "other",
      paydaySalary: true,
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const march = second.data.transactions.filter((item) => item.date < "2026-04-03" && item.paydaySalary);
    expect(march).toHaveLength(1);
    expect(march[0]?.amount).toBe(100);
    const april = saveTransaction(second.data, {
      type: "income",
      amount: 50,
      date: "2026-04-03",
      accountId: "checking",
      categoryId: "other",
      paydaySalary: true,
    });
    expect(april.ok).toBe(true);
    if (!april.ok) return;
    expect(april.data.transactions.filter((item) => item.paydaySalary)).toHaveLength(2);
  });

  it("does not save a salary mark when the date has no completable period", () => {
    const saved = saveTransaction(
      { ...periodWorkspace(), paydays: ["2026-03-06"] },
      {
        type: "income",
        amount: 10,
        date: "2026-03-06",
        accountId: "checking",
        categoryId: "other",
        paydaySalary: true,
      },
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.data.transactions[0]?.paydaySalary).toBe(false);
  });

  it("describes coverage, a missing plan, and a missing salary", () => {
    const base = periodWorkspace();
    const withPlan = savePlan(base, { periodStart: "2026-03-06", plannedTakeHome: 2200 });
    if (!withPlan.ok) return;
    const covered = saveTransaction(withPlan.data, {
      type: "income",
      amount: 2200,
      date: "2026-03-10",
      accountId: "checking",
      categoryId: "other",
      paydaySalary: true,
    });
    if (!covered.ok) return;
    const spent = saveTransaction(covered.data, {
      type: "expense",
      amount: 82.2,
      date: "2026-03-11",
      accountId: "checking",
      categoryId: "other-expense",
      bucketId: covered.data.buckets.find((bucket) => bucket.name === "Needs")?.id ?? "",
    });
    if (!spent.ok) return;
    const transfer = saveTransaction(spent.data, {
      type: "transfer",
      amount: 100,
      date: "2026-03-12",
      accountId: "checking",
      destinationAccountId: "savings",
    });
    expect(transfer.ok).toBe(true);
    if (!transfer.ok) return;
    const forecast = paydayForecast(transfer.data, { start: "2026-03-06", end: "2026-04-02" });
    expect(forecast.line).toBe("Payday salary covers the planned take-home.");
    expect(forecast.leftToSpend).toBe(2117.8);

    const salaryOnly = saveTransaction(base, {
      type: "income",
      amount: 2200,
      date: "2026-03-06",
      accountId: "checking",
      categoryId: "other",
      paydaySalary: true,
    });
    if (!salaryOnly.ok) return;
    const waitingPlan = paydayForecast(salaryOnly.data, { start: "2026-03-06", end: "2026-04-02" });
    expect(waitingPlan.line).toBe("No plan yet.");
    expect(waitingPlan.leftToSpend).toBeNull();

    const bare = paydayForecast(base, { start: "2026-03-06", end: "2026-04-02" });
    expect(bare.salary).toBeNull();
    expect(bare.line).toBe("The forecast is waiting for a linked payday salary.");
    expect(paydayForecast(base, null).visible).toBe(false);
  });
});

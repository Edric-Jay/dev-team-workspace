import { addDays, addMonths, formatISODate, parseISODate, todayISO } from "./dates";
import { periodContaining } from "./periods";
import { SEEDED_CATEGORIES, SEEDED_INCOME_CATEGORIES, emptyWorkspace, type Category, type WorkspaceData } from "./types";

function slug(name: string) {
  return name.toLowerCase().replaceAll(" ", "-");
}

function categories(): Category[] {
  return [
    ...SEEDED_CATEGORIES.map((name) => ({ id: `cat-${slug(name)}`, name, kind: "expense" as const, archived: false })),
    ...SEEDED_INCOME_CATEGORIES.map((name) => ({ id: `inc-${slug(name)}`, name, kind: "income" as const, archived: false })),
  ];
}

export function buildEmptySample(): WorkspaceData {
  return { ...emptyWorkspace("PHP"), categories: categories() };
}

export function buildFilledSample(today = todayISO()): WorkspaceData {
  const current = parseISODate(today);
  const nextMonth = addMonths(current.y, current.m, 1);
  const paydays = [formatISODate(current.y, current.m, 1), formatISODate(nextMonth.year, nextMonth.month, 1)];
  const period = periodContaining(paydays, today);
  if (!period) throw new Error("The sample payday period could not be derived.");
  const categoryList = categories();
  const checking = "acct-checking";
  const savings = "acct-savings";
  const needs = "bucket-needs";
  const wants = "bucket-wants";
  const savingsBucket = "bucket-savings";
  const goal = "goal-emergency";

  return {
    currency: "PHP",
    paydays,
    accounts: [
      { id: checking, name: "Checking", type: "debit", openingBalance: 1500, archived: false },
      { id: savings, name: "Savings", type: "debit", openingBalance: 400, archived: false },
    ],
    categories: categoryList,
    buckets: [
      { id: needs, name: "Needs", archived: false },
      { id: wants, name: "Wants", archived: false },
      { id: savingsBucket, name: "Savings", archived: false },
    ],
    bucketSettings: [
      { id: "limit-needs", bucketId: needs, periodStart: period.start, limitAmount: 1100, rolloverEnabled: true },
      { id: "limit-wants", bucketId: wants, periodStart: period.start, limitAmount: 660, rolloverEnabled: true },
      { id: "limit-savings", bucketId: savingsBucket, periodStart: period.start, limitAmount: 440, rolloverEnabled: true },
    ],
    transactions: [
      {
        id: "tx-pay",
        type: "income",
        amount: 2200,
        date: period.start,
        accountId: checking,
        destinationAccountId: null,
        categoryId: "inc-salary",
        bucketId: null,
        payee: "Employer",
        note: "Take-home pay",
        savingsGoalId: null,
        paydaySalary: true,
        createdAt: `${period.start}T12:00:00.000Z`,
      },
      {
        id: "tx-market",
        type: "expense",
        amount: 64.2,
        date: today,
        accountId: checking,
        destinationAccountId: null,
        categoryId: "cat-groceries",
        bucketId: needs,
        payee: "Corner Market",
        note: "Weekly shop",
        savingsGoalId: null,
        paydaySalary: false,
        createdAt: `${today}T15:00:00.000Z`,
      },
      {
        id: "tx-lunch",
        type: "expense",
        amount: 18,
        date: today,
        accountId: checking,
        destinationAccountId: null,
        categoryId: "cat-dining",
        bucketId: wants,
        payee: "Lunch Counter",
        note: "",
        savingsGoalId: null,
        paydaySalary: false,
        createdAt: `${today}T16:00:00.000Z`,
      },
      {
        id: "tx-save",
        type: "transfer",
        amount: 100,
        date: today,
        accountId: checking,
        destinationAccountId: savings,
        categoryId: null,
        bucketId: null,
        payee: "",
        note: "Payday savings",
        savingsGoalId: goal,
        paydaySalary: false,
        createdAt: `${today}T17:00:00.000Z`,
      },
    ],
    splits: [],
    savedExpenses: [
      {
        id: "pin-market",
        amount: 64.2,
        accountId: checking,
        categoryId: "cat-groceries",
        bucketId: needs,
        payee: "Corner Market",
      },
    ],
    bills: [
      {
        id: "bill-electric",
        name: "Electric",
        expectedAmount: 90,
        firstDueDate: addDays(today, 10),
        unit: "month",
        every: 1,
        endAfter: null,
        endDate: null,
        accountId: checking,
        categoryId: "cat-housing",
        bucketId: needs,
      },
      {
        id: "bill-phone",
        name: "Phone",
        expectedAmount: 45,
        firstDueDate: addDays(today, -40),
        unit: "once",
        every: 1,
        endAfter: null,
        endDate: null,
        accountId: null,
        categoryId: null,
        bucketId: null,
      },
    ],
    billPayments: [],
    plans: [
      {
        periodStart: period.start,
        plannedTakeHome: 2200,
      },
    ],
    goals: [
      {
        id: goal,
        name: "Emergency fund",
        targetAmount: 1000,
        savedAmount: 250,
        targetDate: addDays(today, 120),
      },
    ],
  };
}

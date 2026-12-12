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
  const lastMonth = addMonths(current.y, current.m, -1);
  const previousStart = formatISODate(lastMonth.year, lastMonth.month, 1);
  const paydays = [previousStart, formatISODate(current.y, current.m, 1), formatISODate(nextMonth.year, nextMonth.month, 1)];
  const period = periodContaining(paydays, today);
  if (!period) throw new Error("The sample payday period could not be derived.");
  const categoryList = categories();
  const checking = "acct-checking";
  const savings = "acct-savings";
  const needs = "bucket-needs";
  const wants = "bucket-wants";
  const savingsBucket = "bucket-savings";
  const goal = "goal-emergency";
  const internetDue = addDays(today, -3);
  const laptopDue = addDays(previousStart, 14);
  const periodOf = (date: string) => periodContaining(paydays, date)?.start ?? null;
  const expense = (id: string, amount: number, date: string, categoryId: string, bucketId: string, payee: string) => ({
    id,
    type: "expense" as const,
    amount,
    date,
    accountId: checking,
    destinationAccountId: null,
    categoryId,
    bucketId,
    payee,
    note: "",
    savingsGoalId: null,
    paydaySalary: false,
    createdAt: `${date}T09:00:00.000Z`,
  });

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
      expense("tx-internet-part", 25, internetDue, "cat-housing", needs, "Fiber Net"),
      expense("tx-laptop-1", 200, laptopDue, "cat-shopping", wants, "Laptop installment"),
      {
        id: "tx-last-pay",
        type: "income",
        amount: 2200,
        date: previousStart,
        accountId: checking,
        destinationAccountId: null,
        categoryId: "inc-salary",
        bucketId: null,
        payee: "Employer",
        note: "Take-home pay",
        savingsGoalId: null,
        paydaySalary: true,
        createdAt: `${previousStart}T12:00:00.000Z`,
      },
      {
        id: "tx-last-market",
        type: "expense",
        amount: 82.5,
        date: addDays(previousStart, 6),
        accountId: checking,
        destinationAccountId: null,
        categoryId: "cat-groceries",
        bucketId: needs,
        payee: "Corner Market",
        note: "",
        savingsGoalId: null,
        paydaySalary: false,
        createdAt: `${addDays(previousStart, 6)}T15:00:00.000Z`,
      },
      {
        id: "tx-last-dining",
        type: "expense",
        amount: 42,
        date: addDays(previousStart, 9),
        accountId: checking,
        destinationAccountId: null,
        categoryId: "cat-dining",
        bucketId: wants,
        payee: "Noodle House",
        note: "",
        savingsGoalId: null,
        paydaySalary: false,
        createdAt: `${addDays(previousStart, 9)}T19:00:00.000Z`,
      },
      {
        id: "tx-freelance",
        type: "income",
        amount: 350,
        date: today,
        accountId: checking,
        destinationAccountId: null,
        categoryId: "inc-freelance",
        bucketId: null,
        payee: "Design client",
        note: "Logo project",
        savingsGoalId: null,
        paydaySalary: false,
        createdAt: `${today}T10:00:00.000Z`,
      },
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
        principal: null,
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
        principal: null,
      },
      {
        id: "bill-internet",
        name: "Internet",
        expectedAmount: 60,
        firstDueDate: internetDue,
        unit: "month",
        every: 1,
        endAfter: null,
        endDate: null,
        accountId: checking,
        categoryId: "cat-housing",
        bucketId: needs,
        principal: null,
      },
      {
        id: "bill-laptop",
        name: "Laptop installment",
        expectedAmount: 200,
        firstDueDate: laptopDue,
        unit: "month",
        every: 1,
        endAfter: 6,
        endDate: null,
        accountId: checking,
        categoryId: "cat-shopping",
        bucketId: wants,
        principal: 1200,
      },
    ],
    billPayments: [
      ...(periodOf(internetDue)
        ? [{ id: "pay-internet-part", billId: "bill-internet", occurrenceDate: internetDue, status: "paid" as const, transactionId: "tx-internet-part", periodStart: periodOf(internetDue) }]
        : []),
      ...(periodOf(laptopDue)
        ? [{ id: "pay-laptop-1", billId: "bill-laptop", occurrenceDate: laptopDue, status: "paid" as const, transactionId: "tx-laptop-1", periodStart: periodOf(laptopDue) }]
        : []),
    ],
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
    payeeRules: [
      { id: "rule-grab", pattern: "Grab", kind: "expense", categoryId: "cat-transport", bucketId: needs },
      { id: "rule-coffee", pattern: "Coffee", kind: "expense", categoryId: "cat-dining", bucketId: wants },
    ],
  };
}

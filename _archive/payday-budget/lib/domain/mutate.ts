import { periodContaining, validateMonthPaydays } from "./periods";
import { parseISODate } from "./dates";
import type { ParsedRow } from "./csv";
import { roundMoney } from "./money";
import { savingsDeltas } from "./ledger";
import { shareLimits } from "./plan";
import { canSavePlan, canSaveTransaction, type TransactionDraft } from "./validation";
import type {
  Account,
  AccountType,
  Bill,
  BillPayment,
  Bucket,
  Category,
  PaydayPlan,
  SavingsGoal,
  Split,
  Transaction,
  TxType,
  WorkspaceData,
} from "./types";
import { hasFinancialRecord } from "./types";

export type MutationResult = { ok: true; data: WorkspaceData } | { ok: false; error: string; data: WorkspaceData };

function id(): string {
  return crypto.randomUUID();
}

function fail(data: WorkspaceData, error: string): MutationResult {
  return { ok: false, error, data };
}

function activeNamed(
  items: { id: string; name: string; archived: boolean }[],
  name: string,
  label: string,
): { ok: true; name: string } | { ok: false; error: string } {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: `Enter a ${label} name.` };
  if (trimmed.length > 80) return { ok: false, error: `${label} name is too long.` };
  const clash = items.some((item) => !item.archived && item.name.toLowerCase() === trimmed.toLowerCase());
  if (clash) return { ok: false, error: `An active ${label} named ${trimmed} already exists.` };
  return { ok: true, name: trimmed };
}

export function saveMonthPaydays(data: WorkspaceData, year: number, month: number, dates: string[]): MutationResult {
  const validated = validateMonthPaydays(year, month, dates);
  if (!validated.ok) return fail(data, validated.error);
  const rest = data.paydays.filter((date) => {
    const parts = parseISODate(date);
    return parts.y !== year || parts.m !== month;
  });
  return { ok: true, data: { ...data, paydays: [...rest, ...validated.dates].sort() } };
}

export function saveAccount(
  data: WorkspaceData,
  input: { id?: string; name: string; type: AccountType; openingBalance: number },
): MutationResult {
  const named = activeNamed(
    data.accounts.filter((account) => account.id !== input.id),
    input.name,
    "account",
  );
  if (!named.ok) return fail(data, named.error);
  if (!Number.isFinite(input.openingBalance)) return fail(data, "Enter an opening balance.");
  const openingBalance = roundMoney(input.openingBalance);
  if (input.id) {
    const existing = data.accounts.find((account) => account.id === input.id);
    if (!existing) return fail(data, "Account not found.");
    if (existing.archived) return fail(data, "Archived accounts cannot be edited into a new account.");
    return {
      ok: true,
      data: {
        ...data,
        accounts: data.accounts.map((account) =>
          account.id === input.id ? { ...account, name: named.name, type: input.type, openingBalance } : account,
        ),
      },
    };
  }
  const account: Account = { id: id(), name: named.name, type: input.type, openingBalance, archived: false };
  return { ok: true, data: { ...data, accounts: [...data.accounts, account] } };
}

export function archiveAccount(data: WorkspaceData, accountId: string): MutationResult {
  if (!data.accounts.some((account) => account.id === accountId)) return fail(data, "Account not found.");
  return {
    ok: true,
    data: {
      ...data,
      accounts: data.accounts.map((account) => (account.id === accountId ? { ...account, archived: true } : account)),
    },
  };
}

export function saveCategory(data: WorkspaceData, name: string): MutationResult {
  const named = activeNamed(data.categories, name, "category");
  if (!named.ok) return fail(data, named.error);
  const category: Category = { id: id(), name: named.name, archived: false };
  return { ok: true, data: { ...data, categories: [...data.categories, category] } };
}

export function archiveCategory(data: WorkspaceData, categoryId: string): MutationResult {
  if (!data.categories.some((category) => category.id === categoryId)) return fail(data, "Category not found.");
  return {
    ok: true,
    data: {
      ...data,
      categories: data.categories.map((category) =>
        category.id === categoryId ? { ...category, archived: true } : category,
      ),
    },
  };
}

export function setCurrency(data: WorkspaceData, currency: string): MutationResult {
  if (hasFinancialRecord(data)) {
    return fail(data, "existing records are denominated in that currency and this app does not convert them.");
  }
  if (!/^[A-Z]{3}$/.test(currency)) return fail(data, "Choose a currency code.");
  return { ok: true, data: { ...data, currency } };
}

export function saveBucket(data: WorkspaceData, name: string): MutationResult {
  const named = activeNamed(data.buckets, name, "budget bucket");
  if (!named.ok) return fail(data, named.error);
  const bucket: Bucket = { id: id(), name: named.name, archived: false };
  return { ok: true, data: { ...data, buckets: [...data.buckets, bucket] } };
}

export function saveBucketPeriod(
  data: WorkspaceData,
  input: { bucketId: string; periodStart: string; limitAmount: number; rolloverEnabled: boolean },
): MutationResult {
  if (!data.buckets.some((bucket) => bucket.id === input.bucketId)) return fail(data, "Budget bucket not found.");
  if (!Number.isFinite(input.limitAmount) || input.limitAmount < 0) return fail(data, "Enter a limit of zero or more.");
  const limitAmount = roundMoney(input.limitAmount);
  const existing = data.bucketSettings.find(
    (setting) => setting.bucketId === input.bucketId && setting.periodStart === input.periodStart,
  );
  const next = existing
    ? data.bucketSettings.map((setting) =>
        setting.id === existing.id ? { ...setting, limitAmount, rolloverEnabled: input.rolloverEnabled } : setting,
      )
    : [
        ...data.bucketSettings,
        {
          id: id(),
          bucketId: input.bucketId,
          periodStart: input.periodStart,
          limitAmount,
          rolloverEnabled: input.rolloverEnabled,
        },
      ];
  return { ok: true, data: { ...data, bucketSettings: next } };
}

export function savePlan(data: WorkspaceData, plan: PaydayPlan): MutationResult {
  const limits = shareLimits(plan.plannedTakeHome);
  if (!canSavePlan(plan.plannedTakeHome) || !limits) {
    return fail(data, "Enter a planned take-home greater than zero.");
  }
  const next: PaydayPlan = {
    periodStart: plan.periodStart,
    plannedTakeHome: roundMoney(plan.plannedTakeHome),
  };
  const plans = data.plans.some((item) => item.periodStart === plan.periodStart)
    ? data.plans.map((item) => (item.periodStart === plan.periodStart ? next : item))
    : [...data.plans, next];
  let buckets = data.buckets;
  let bucketSettings = data.bucketSettings;
  for (const share of limits) {
    const active = buckets.find((bucket) => !bucket.archived && bucket.name.toLowerCase() === share.name.toLowerCase());
    const bucketId = active?.id ?? id();
    if (!active) buckets = [...buckets, { id: bucketId, name: share.name, archived: false }];
    const existing = bucketSettings.find((setting) => setting.bucketId === bucketId && setting.periodStart === plan.periodStart);
    bucketSettings = existing
      ? bucketSettings.map((setting) => (setting.id === existing.id ? { ...setting, limitAmount: share.amount } : setting))
      : [...bucketSettings, { id: id(), bucketId, periodStart: plan.periodStart, limitAmount: share.amount, rolloverEnabled: false }];
  }
  return { ok: true, data: { ...data, plans, buckets, bucketSettings } };
}

export function saveGoal(
  data: WorkspaceData,
  input: { id?: string; name: string; targetAmount: number; savedAmount: number; targetDate: string | null },
): MutationResult {
  const named = activeNamed(
    data.goals.filter((goal) => goal.id !== input.id).map((goal) => ({ ...goal, archived: false })),
    input.name,
    "savings goal",
  );
  if (!named.ok) return fail(data, named.error);
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) return fail(data, "Enter a target amount greater than zero.");
  if (!Number.isFinite(input.savedAmount)) return fail(data, "Enter the amount already saved.");
  const goal: SavingsGoal = {
    id: input.id ?? id(),
    name: named.name,
    targetAmount: roundMoney(input.targetAmount),
    savedAmount: roundMoney(input.savedAmount),
    targetDate: input.targetDate,
  };
  const goals = input.id
    ? data.goals.map((item) => (item.id === input.id ? goal : item))
    : [...data.goals, goal];
  if (input.id && !data.goals.some((item) => item.id === input.id)) return fail(data, "Savings goal not found.");
  return { ok: true, data: { ...data, goals } };
}

export type TransactionInput = {
  type: TxType;
  amount: number;
  date: string;
  accountId: string | null;
  destinationAccountId?: string | null;
  categoryId?: string | null;
  bucketId?: string | null;
  payee?: string;
  note?: string;
  savingsContribution?: boolean;
  savingsGoalId?: string | null;
  splits?: { categoryId: string | null; bucketId: string | null; amount: number }[];
  pin?: boolean;
  paydaySalary?: boolean;
};

function draftFrom(input: TransactionInput): TransactionDraft {
  return {
    type: input.type,
    amount: input.amount,
    date: input.date,
    accountId: input.accountId,
    destinationAccountId: input.destinationAccountId ?? null,
    categoryId: input.categoryId ?? null,
    bucketId: input.bucketId ?? null,
    savingsContribution: Boolean(input.savingsContribution),
    savingsGoalId: input.savingsGoalId ?? null,
    splits: input.splits ?? [],
  };
}

function usable(
  items: { id: string; archived: boolean }[],
  selected: string | null,
  previous: string | null,
  label: string,
): string | null {
  if (!selected) return `${label} is required.`;
  const item = items.find((candidate) => candidate.id === selected);
  if (!item) return `${label} was not found.`;
  if (item.archived && selected !== previous) return `${label} is archived and cannot be chosen.`;
  return null;
}

export function saveTransaction(data: WorkspaceData, input: TransactionInput, existingId?: string): MutationResult {
  const draft = draftFrom(input);
  const check = canSaveTransaction(draft);
  if (!check.ok) return fail(data, check.reasons[0] ?? "This transaction cannot be saved.");

  const existing = existingId ? data.transactions.find((transaction) => transaction.id === existingId) : undefined;
  if (existingId && !existing) return fail(data, "Transaction not found.");

  const accountError = usable(data.accounts, draft.accountId, existing?.accountId ?? null, "Account");
  if (accountError) return fail(data, accountError);

  if (draft.type === "transfer") {
    const destinationError = usable(
      data.accounts,
      draft.destinationAccountId,
      existing?.destinationAccountId ?? null,
      "Destination account",
    );
    if (destinationError) return fail(data, destinationError);
    if (draft.savingsContribution) {
      if (!data.goals.some((goal) => goal.id === draft.savingsGoalId)) return fail(data, "Savings goal not found.");
    }
  }

  const previousCategory = existing?.categoryId ?? null;
  const previousBucket = existing?.bucketId ?? null;
  const previousSplits = existing ? data.splits.filter((split) => split.transactionId === existing.id) : [];

  if (draft.type === "income" || (draft.type === "expense" && draft.splits.length === 0)) {
    const categoryError = usable(data.categories, draft.categoryId, previousCategory, "Category");
    if (categoryError) return fail(data, categoryError);
  }
  if (draft.type === "expense" && draft.splits.length === 0) {
    const bucketError = usable(data.buckets, draft.bucketId, previousBucket, "Budget bucket");
    if (bucketError) return fail(data, bucketError);
  }
  if (draft.type === "expense" && draft.splits.length > 0) {
    for (const line of draft.splits) {
      const knownCategory = previousSplits.some((split) => split.categoryId === line.categoryId) ? line.categoryId : null;
      const knownBucket = previousSplits.some((split) => split.bucketId === line.bucketId) ? line.bucketId : null;
      const categoryError = usable(data.categories, line.categoryId, knownCategory, "Category");
      if (categoryError) return fail(data, categoryError);
      const bucketError = usable(data.buckets, line.bucketId, knownBucket, "Budget bucket");
      if (bucketError) return fail(data, bucketError);
    }
  }

  const transactionId = existing?.id ?? id();
  const createdAt = existing?.createdAt ?? new Date().toISOString();
  const usingSplits = draft.type === "expense" && draft.splits.length > 0;
  const salaryPeriod = draft.type === "income" ? periodContaining(data.paydays, draft.date) : null;
  const paydaySalary = Boolean(input.paydaySalary) && draft.type === "income" && salaryPeriod !== null;
  const transaction: Transaction = {
    id: transactionId,
    type: draft.type,
    amount: roundMoney(draft.amount),
    date: draft.date,
    accountId: draft.accountId!,
    destinationAccountId: draft.type === "transfer" ? draft.destinationAccountId : null,
    categoryId: draft.type === "transfer" || usingSplits ? null : draft.categoryId,
    bucketId: draft.type === "expense" && !usingSplits ? draft.bucketId : null,
    payee: (input.payee ?? "").slice(0, 200),
    note: (input.note ?? "").slice(0, 2000),
    savingsGoalId: draft.type === "transfer" && draft.savingsContribution ? draft.savingsGoalId : null,
    paydaySalary,
    createdAt,
  };

  const splits: Split[] = usingSplits
    ? draft.splits.map((line) => ({
        id: id(),
        transactionId,
        categoryId: line.categoryId!,
        bucketId: line.bucketId!,
        amount: roundMoney(line.amount),
      }))
    : [];

  const before = existing?.type === "transfer" && existing.savingsGoalId
    ? { goalId: existing.savingsGoalId, amount: existing.amount }
    : null;
  const after = transaction.type === "transfer" && transaction.savingsGoalId
    ? { goalId: transaction.savingsGoalId, amount: transaction.amount }
    : null;
  const deltas = savingsDeltas(before, after);
  const goals = data.goals.map((goal) => {
    const delta = deltas.find((item) => item.goalId === goal.id);
    return delta ? { ...goal, savedAmount: roundMoney(goal.savedAmount + delta.delta) } : goal;
  });

  let savedExpenses = data.savedExpenses;
  if (input.pin && transaction.type === "expense" && !usingSplits && transaction.categoryId && transaction.bucketId) {
    savedExpenses = [
      ...savedExpenses,
      {
        id: id(),
        amount: transaction.amount,
        accountId: transaction.accountId,
        categoryId: transaction.categoryId,
        bucketId: transaction.bucketId,
        payee: transaction.payee,
      },
    ];
  }

  const transactions = (existing
    ? data.transactions.map((item) => (item.id === transaction.id ? transaction : item))
    : [...data.transactions, transaction]
  ).map((item) => {
    if (!paydaySalary || !salaryPeriod || item.id === transaction.id) return item;
    if (item.type === "income" && item.paydaySalary && item.date >= salaryPeriod.start && item.date <= salaryPeriod.end) {
      return { ...item, paydaySalary: false };
    }
    return item;
  });

  return {
    ok: true,
    data: {
      ...data,
      transactions,
      splits: [...data.splits.filter((split) => split.transactionId !== transactionId), ...splits],
      goals,
      savedExpenses,
    },
  };
}

export function deleteTransaction(data: WorkspaceData, transactionId: string): MutationResult {
  const existing = data.transactions.find((transaction) => transaction.id === transactionId);
  if (!existing) return fail(data, "Transaction not found.");
  const before = existing.type === "transfer" && existing.savingsGoalId
    ? { goalId: existing.savingsGoalId, amount: existing.amount }
    : null;
  const deltas = savingsDeltas(before, null);
  return {
    ok: true,
    data: {
      ...data,
      transactions: data.transactions.filter((transaction) => transaction.id !== transactionId),
      splits: data.splits.filter((split) => split.transactionId !== transactionId),
      billPayments: data.billPayments.filter((payment) => payment.transactionId !== transactionId),
      goals: data.goals.map((goal) => {
        const delta = deltas.find((item) => item.goalId === goal.id);
        return delta ? { ...goal, savedAmount: roundMoney(goal.savedAmount + delta.delta) } : goal;
      }),
    },
  };
}

export function deleteSavedExpense(data: WorkspaceData, savedId: string): MutationResult {
  if (!data.savedExpenses.some((item) => item.id === savedId)) return fail(data, "Saved expense not found.");
  return { ok: true, data: { ...data, savedExpenses: data.savedExpenses.filter((item) => item.id !== savedId) } };
}

export function saveBill(
  data: WorkspaceData,
  input: { id?: string; name: string; expectedAmount: number; firstDueDate: string; repeat: Bill["repeat"] },
): MutationResult {
  const name = input.name.trim();
  if (!name) return fail(data, "Enter a bill name.");
  if (!Number.isFinite(input.expectedAmount) || input.expectedAmount <= 0) return fail(data, "Enter an expected amount greater than zero.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.firstDueDate)) return fail(data, "Enter a due date.");
  const bill: Bill = {
    id: input.id ?? id(),
    name: name.slice(0, 80),
    expectedAmount: roundMoney(input.expectedAmount),
    firstDueDate: input.firstDueDate,
    repeat: input.repeat,
  };
  if (input.id && !data.bills.some((item) => item.id === input.id)) return fail(data, "Bill not found.");
  const bills = input.id ? data.bills.map((item) => (item.id === input.id ? bill : item)) : [...data.bills, bill];
  return { ok: true, data: { ...data, bills } };
}

function matchId(items: { id: string; name: string; archived: boolean }[], name: string, label: string): string {
  const matches = items.filter((item) => !item.archived && item.name.trim().toLowerCase() === name.trim().toLowerCase());
  if (matches.length !== 1) {
    throw new Error(`${label} "${name}" does not exist`);
  }
  return matches[0].id;
}

export function importParsedRows(data: WorkspaceData, rows: ParsedRow[]): MutationResult {
  let next = data;
  try {
    for (const row of rows) {
      const result = saveTransaction(next, {
        type: row.type,
        amount: row.amount,
        date: row.date,
        accountId: matchId(next.accounts, row.account, "Account"),
        destinationAccountId: row.destinationAccount ? matchId(next.accounts, row.destinationAccount, "Destination account") : null,
        categoryId: row.category ? matchId(next.categories, row.category, "Category") : null,
        bucketId: row.budgetBucket ? matchId(next.buckets, row.budgetBucket, "Budget bucket") : null,
        payee: row.payee,
        note: row.note,
      });
      if (!result.ok) return { ok: false, error: result.error, data };
      next = result.data;
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Import failed.", data };
  }
  return { ok: true, data: next };
}

export function linkBillPayment(
  data: WorkspaceData,
  input: { billId: string; occurrenceDate: string; transactionId: string; periodStart: string },
): MutationResult {
  const bill = data.bills.find((item) => item.id === input.billId);
  if (!bill) return fail(data, "Bill not found.");
  const transaction = data.transactions.find((item) => item.id === input.transactionId);
  if (!transaction || transaction.type !== "expense") return fail(data, "Choose an expense to link.");
  if (data.billPayments.some((payment) => payment.billId === input.billId && payment.occurrenceDate === input.occurrenceDate)) {
    return fail(data, "That bill occurrence is already linked to a payment.");
  }
  const payment: BillPayment = {
    id: id(),
    billId: input.billId,
    occurrenceDate: input.occurrenceDate,
    transactionId: input.transactionId,
    periodStart: input.periodStart,
  };
  return { ok: true, data: { ...data, billPayments: [...data.billPayments, payment] } };
}

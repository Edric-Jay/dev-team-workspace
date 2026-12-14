import { periodContaining, validateMonthPaydays } from "./periods";
import { parseISODate } from "./dates";
import { isOccurrence, occurrenceInfo, scheduleError } from "./bills";
import type { ParsedRow } from "./csv";
import { roundMoney } from "./money";
import { isSavingsTransfer, savingsDeltas } from "./ledger";
import { shareLimits } from "./plan";
import { canSavePlan, canSaveTransaction, type TransactionDraft } from "./validation";
import type {
  Account,
  AccountType,
  Bill,
  BillPayment,
  Bucket,
  BillSchedule,
  Category,
  CategoryKind,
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

/** The kind of category a transaction type may use: income uses income categories, expenses and splits use expense ones. */
export function categoryKindFor(type: TxType): CategoryKind | null {
  if (type === "income") return "income";
  if (type === "expense") return "expense";
  return null;
}

export function saveCategory(data: WorkspaceData, name: string, kind: CategoryKind = "expense"): MutationResult {
  if (kind !== "income" && kind !== "expense") return fail(data, "Choose income or expense.");
  const named = activeNamed(data.categories.filter((category) => category.kind === kind), name, `${kind} category`);
  if (!named.ok) return fail(data, named.error);
  const category: Category = { id: id(), name: named.name, kind, archived: false };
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

/** The input that saves `transaction` again as it is, with its split lines; the base for a copy or a quick edit. */
export function inputFromTransaction(
  data: Pick<WorkspaceData, "splits">,
  transaction: Transaction,
  changes: Partial<TransactionInput> = {},
): TransactionInput {
  const splits = data.splits.filter((split) => split.transactionId === transaction.id);
  return {
    type: transaction.type,
    amount: transaction.amount,
    date: transaction.date,
    accountId: transaction.accountId,
    destinationAccountId: transaction.destinationAccountId,
    categoryId: transaction.categoryId,
    bucketId: transaction.bucketId,
    payee: transaction.payee,
    note: transaction.note,
    savingsContribution: isSavingsTransfer(transaction),
    savingsGoalId: transaction.savingsGoalId,
    splits: splits.map((split) => ({ categoryId: split.categoryId, bucketId: split.bucketId, amount: split.amount })),
    paydaySalary: transaction.paydaySalary,
    ...changes,
  };
}

/** A transfer marked as savings with no goal keeps its bucket (the Savings bucket); any other transfer has none. */
function savingsBucketFor(draft: TransactionDraft): string | null {
  return draft.type === "transfer" && draft.savingsContribution && !draft.savingsGoalId ? draft.bucketId : null;
}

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

function usableCategory(data: WorkspaceData, selected: string | null, previous: string | null, kind: CategoryKind): string | null {
  const error = usable(data.categories, selected, previous, "Category");
  if (error) return error;
  const category = data.categories.find((candidate) => candidate.id === selected);
  if (category && category.kind !== kind) {
    return kind === "income" ? "Income needs an income category." : "An expense needs an expense category.";
  }
  return null;
}

function sameSavedExpense(a: Omit<WorkspaceData["savedExpenses"][number], "id">, b: Omit<WorkspaceData["savedExpenses"][number], "id">) {
  return a.amount === b.amount && a.accountId === b.accountId && a.categoryId === b.categoryId && a.bucketId === b.bucketId && a.payee.trim().toLowerCase() === b.payee.trim().toLowerCase();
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
    if (draft.savingsContribution && draft.savingsGoalId) {
      if (!data.goals.some((goal) => goal.id === draft.savingsGoalId)) return fail(data, "Savings goal not found.");
    }
    if (draft.savingsContribution && !draft.savingsGoalId) {
      const bucketError = usable(data.buckets, draft.bucketId, existing?.bucketId ?? null, "Budget bucket");
      if (bucketError) return fail(data, bucketError);
    }
  }

  const previousCategory = existing?.categoryId ?? null;
  const previousBucket = existing?.bucketId ?? null;
  const previousSplits = existing ? data.splits.filter((split) => split.transactionId === existing.id) : [];

  if (draft.type === "income" || (draft.type === "expense" && draft.splits.length === 0)) {
    const categoryError = usableCategory(data, draft.categoryId, previousCategory, draft.type);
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
      const categoryError = usableCategory(data, line.categoryId, knownCategory, "expense");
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
    bucketId: draft.type === "expense" && !usingSplits ? draft.bucketId : savingsBucketFor(draft),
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
    const candidate = {
      amount: transaction.amount,
      accountId: transaction.accountId,
      categoryId: transaction.categoryId,
      bucketId: transaction.bucketId,
      payee: transaction.payee,
    };
    if (!savedExpenses.some((saved) => sameSavedExpense(saved, candidate))) {
      savedExpenses = [...savedExpenses, { id: id(), ...candidate }];
    }
  }

  // A bill payment links an expense. When the entry stops being an expense, its link goes.
  const billPayments = transaction.type === "expense"
    ? data.billPayments
    : data.billPayments.filter((payment) => payment.transactionId !== transaction.id);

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
      billPayments,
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

export type BillInput = BillSchedule & {
  id?: string;
  name: string;
  expectedAmount: number;
  accountId?: string | null;
  categoryId?: string | null;
  bucketId?: string | null;
  principal?: number | null;
};

/** Normalizes a schedule: a once bill has no interval and no end; a repeating bill has at most one end. */
export function normalizeSchedule(input: BillSchedule): BillSchedule {
  if (input.unit === "once") return { firstDueDate: input.firstDueDate, unit: "once", every: 1, endAfter: null, endDate: null };
  return {
    firstDueDate: input.firstDueDate,
    unit: input.unit,
    every: input.every,
    endAfter: input.endAfter ?? null,
    endDate: input.endDate || null,
  };
}

export function saveBill(data: WorkspaceData, input: BillInput): MutationResult {
  const name = input.name.trim();
  if (!name) return fail(data, "Enter a bill name.");
  if (name.length > 80) return fail(data, "Bill name is too long.");
  if (!Number.isFinite(input.expectedAmount) || input.expectedAmount <= 0) return fail(data, "Enter an expected amount greater than zero.");
  if (!["once", "week", "month", "year"].includes(input.unit)) return fail(data, "Choose how often the bill repeats.");
  const schedule = normalizeSchedule(input);
  const error = scheduleError(schedule);
  if (error) return fail(data, error);
  const existing = input.id ? data.bills.find((item) => item.id === input.id) : undefined;
  if (input.id && !existing) return fail(data, "Bill not found.");
  const accountId = input.accountId || null;
  const categoryId = input.categoryId || null;
  const bucketId = input.bucketId || null;
  if (accountId && !data.accounts.some((account) => account.id === accountId)) return fail(data, "Default account not found.");
  if (categoryId && !data.categories.some((category) => category.id === categoryId && category.kind === "expense")) {
    return fail(data, "The default category must be an expense category.");
  }
  if (bucketId && !data.buckets.some((bucket) => bucket.id === bucketId)) return fail(data, "Default budget bucket not found.");
  const principal = input.principal ?? null;
  if (principal !== null && (!Number.isFinite(principal) || principal <= 0)) return fail(data, "Enter an amount owed greater than zero.");
  const bill: Bill = {
    id: existing?.id ?? id(),
    name,
    expectedAmount: roundMoney(input.expectedAmount),
    ...schedule,
    accountId,
    categoryId,
    bucketId,
    principal: principal === null ? null : roundMoney(principal),
  };
  const bills = existing ? data.bills.map((item) => (item.id === bill.id ? bill : item)) : [...data.bills, bill];
  return { ok: true, data: { ...data, bills } };
}

/** Deletes a bill and its paid and skipped marks. The linked expenses stay in the ledger. */
export function deleteBill(data: WorkspaceData, billId: string): MutationResult {
  if (!data.bills.some((bill) => bill.id === billId)) return fail(data, "Bill not found.");
  return {
    ok: true,
    data: {
      ...data,
      bills: data.bills.filter((bill) => bill.id !== billId),
      billPayments: data.billPayments.filter((payment) => payment.billId !== billId),
    },
  };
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
        categoryId: row.category
          ? matchId(next.categories.filter((category) => category.kind === categoryKindFor(row.type)), row.category, row.type === "income" ? "Income category" : "Expense category")
          : null,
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

type OccurrenceAction = "link" | "skip" | "settle";

function occurrenceCheck(
  data: WorkspaceData,
  billId: string,
  occurrenceDate: string,
  action: OccurrenceAction,
): { ok: true; bill: Bill } | { ok: false; error: string } {
  const bill = data.bills.find((item) => item.id === billId);
  if (!bill) return { ok: false, error: "Bill not found." };
  if (!isOccurrence(bill, occurrenceDate)) return { ok: false, error: "That date is not one of this bill's due dates." };
  const info = occurrenceInfo(bill, occurrenceDate, data);
  if (info.state === "skipped") return { ok: false, error: "That due date is skipped. Undo the skip first." };
  if (action === "skip" && info.rows.length > 0) {
    return { ok: false, error: "Expenses are linked to that due date. Remove them before skipping it." };
  }
  if (info.state === "paid") return { ok: false, error: "That due date is already paid." };
  if (action === "settle" && info.state !== "partly") return { ok: false, error: "Only a partly paid due date can be marked as fully paid." };
  return { ok: true, bill };
}

export function linkBillPayment(
  data: WorkspaceData,
  input: { billId: string; occurrenceDate: string; transactionId: string; periodStart: string },
): MutationResult {
  const checked = occurrenceCheck(data, input.billId, input.occurrenceDate, "link");
  if (!checked.ok) return fail(data, checked.error);
  const transaction = data.transactions.find((item) => item.id === input.transactionId);
  if (!transaction || transaction.type !== "expense") return fail(data, "Choose an expense to link.");
  if (data.billPayments.some((payment) => payment.transactionId === input.transactionId)) {
    return fail(data, "That expense already pays another bill.");
  }
  const period = periodContaining(data.paydays, input.occurrenceDate);
  if (!period || period.start !== input.periodStart) return fail(data, "Save the paydays around this due date before linking it.");
  const payment: BillPayment = {
    id: id(),
    billId: input.billId,
    occurrenceDate: input.occurrenceDate,
    status: "paid",
    transactionId: input.transactionId,
    periodStart: input.periodStart,
  };
  return { ok: true, data: { ...data, billPayments: [...data.billPayments, payment] } };
}

/** Records a new expense and links it to the bill in one step: either both are saved or neither is. */
export function payBill(
  data: WorkspaceData,
  input: { billId: string; occurrenceDate: string; periodStart: string; expense: TransactionInput },
): MutationResult & { transactionId?: string } {
  if (input.expense.type !== "expense") return fail(data, "A bill is paid with an expense.");
  const checked = occurrenceCheck(data, input.billId, input.occurrenceDate, "link");
  if (!checked.ok) return fail(data, checked.error);
  const before = new Set(data.transactions.map((transaction) => transaction.id));
  const saved = saveTransaction(data, { ...input.expense, pin: false });
  if (!saved.ok) return fail(data, saved.error);
  const created = saved.data.transactions.find((transaction) => !before.has(transaction.id));
  if (!created) return fail(data, "The expense could not be created.");
  const linked = linkBillPayment(saved.data, { billId: input.billId, occurrenceDate: input.occurrenceDate, transactionId: created.id, periodStart: input.periodStart });
  if (!linked.ok) return fail(data, linked.error);
  return { ...linked, transactionId: created.id };
}

/** Marks a due date as not owed this time, so it leaves the overdue list without an expense. */
export function skipBillOccurrence(data: WorkspaceData, input: { billId: string; occurrenceDate: string }): MutationResult {
  const checked = occurrenceCheck(data, input.billId, input.occurrenceDate, "skip");
  if (!checked.ok) return fail(data, checked.error);
  const payment: BillPayment = {
    id: id(),
    billId: input.billId,
    occurrenceDate: input.occurrenceDate,
    status: "skipped",
    transactionId: null,
    periodStart: null,
  };
  return { ok: true, data: { ...data, billPayments: [...data.billPayments, payment] } };
}

/** Closes a partly paid due date at the amount already paid ("Mark as fully paid"). */
export function settleBillOccurrence(data: WorkspaceData, input: { billId: string; occurrenceDate: string }): MutationResult {
  const checked = occurrenceCheck(data, input.billId, input.occurrenceDate, "settle");
  if (!checked.ok) return fail(data, checked.error);
  const payment: BillPayment = {
    id: id(),
    billId: input.billId,
    occurrenceDate: input.occurrenceDate,
    status: "settled",
    transactionId: null,
    periodStart: null,
  };
  return { ok: true, data: { ...data, billPayments: [...data.billPayments, payment] } };
}

/** Undoes a paid link, a skip or a settle. A linked expense stays in the ledger. */
export function removeBillPayment(data: WorkspaceData, paymentId: string): MutationResult {
  if (!data.billPayments.some((payment) => payment.id === paymentId)) return fail(data, "That payment mark was not found.");
  return { ok: true, data: { ...data, billPayments: data.billPayments.filter((payment) => payment.id !== paymentId) } };
}

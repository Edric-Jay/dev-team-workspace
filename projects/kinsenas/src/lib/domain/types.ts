export const SEEDED_CATEGORIES = [
  "Groceries",
  "Dining",
  "Housing",
  "Transport",
  "Health",
  "Shopping",
  "Clothing",
  "Leisure",
  "Other",
] as const;

export const SEEDED_INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Business",
  "Allowance",
  "Refund",
  "Interest",
  "Gift",
  "Other income",
] as const;

export const CURRENCIES = ["PHP", "USD", "EUR", "GBP", "CAD", "AUD", "JPY", "MXN", "INR", "SGD"] as const;

export const ACCOUNT_TYPES = ["debit", "credit", "ewallet", "cash", "other"] as const;

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  debit: "Debit",
  credit: "Credit",
  ewallet: "E-wallet",
  cash: "Cash",
  other: "Other",
};

export const ROLLOVER_SENTENCE =
  "Unused limit carries into the next payday period. Overspending does not create a negative carry.";

export const CURRENCY_LOCK_REASON =
  "existing records are denominated in that currency and this app does not convert them.";

export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type TxType = "income" | "expense" | "transfer";
export type CategoryKind = "income" | "expense";
export type BillUnit = "once" | "week" | "month" | "year";
export type BillPaymentStatus = "paid" | "skipped" | "settled";

export const BILL_UNIT_LABELS: Record<Exclude<BillUnit, "once">, { one: string; many: string }> = {
  week: { one: "week", many: "weeks" },
  month: { one: "month", many: "months" },
  year: { one: "year", many: "years" },
};

export const BILL_MAX_EVERY = 52;
export const BILL_MAX_PAYMENTS = 600;

export type Period = { start: string; end: string };

export type Account = {
  id: string;
  name: string;
  type: AccountType;
  openingBalance: number;
  archived: boolean;
};

export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  archived: boolean;
};

export type Bucket = {
  id: string;
  name: string;
  archived: boolean;
};

export type BucketPeriodSetting = {
  id: string;
  bucketId: string;
  periodStart: string;
  limitAmount: number;
  rolloverEnabled: boolean;
};

export type Split = {
  id: string;
  transactionId: string;
  categoryId: string;
  bucketId: string;
  amount: number;
};

export type Transaction = {
  id: string;
  type: TxType;
  amount: number;
  date: string;
  accountId: string;
  destinationAccountId: string | null;
  categoryId: string | null;
  bucketId: string | null;
  payee: string;
  note: string;
  savingsGoalId: string | null;
  paydaySalary: boolean;
  createdAt: string;
};

export type SavedExpense = {
  id: string;
  amount: number;
  accountId: string;
  categoryId: string;
  bucketId: string;
  payee: string;
};

/** A bill repeats every `every` units from `firstDueDate`, and stops after `endAfter` payments or on `endDate`. */
export type BillSchedule = {
  firstDueDate: string;
  unit: BillUnit;
  every: number;
  endAfter: number | null;
  endDate: string | null;
};

export type Bill = BillSchedule & {
  id: string;
  name: string;
  expectedAmount: number;
  accountId: string | null;
  categoryId: string | null;
  bucketId: string | null;
  /** Set for a debt or installment: the amount owed. The balance is the principal minus linked paid expenses. */
  principal: number | null;
};

/**
 * A "paid" row links one expense; a due date can have several. A "skipped" row (not owed) and a "settled" row
 * (closed below the expected amount) have no expense and no period.
 */
export type BillPayment = {
  id: string;
  billId: string;
  occurrenceDate: string;
  status: BillPaymentStatus;
  transactionId: string | null;
  periodStart: string | null;
};

export type PaydayPlan = {
  periodStart: string;
  plannedTakeHome: number;
};

export type SavingsGoal = {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string | null;
};

/**
 * "When the payee contains `pattern`, use this category and bucket." Applies to one kind (income or expense);
 * the longest matching pattern wins. Either the category or the bucket may be left to the usual choice.
 */
export type PayeeRule = {
  id: string;
  pattern: string;
  kind: CategoryKind;
  categoryId: string | null;
  bucketId: string | null;
};

export type WorkspaceData = {
  currency: string;
  paydays: string[];
  accounts: Account[];
  categories: Category[];
  buckets: Bucket[];
  bucketSettings: BucketPeriodSetting[];
  transactions: Transaction[];
  splits: Split[];
  savedExpenses: SavedExpense[];
  bills: Bill[];
  billPayments: BillPayment[];
  plans: PaydayPlan[];
  goals: SavingsGoal[];
  /** Optional so older backups and fixtures stay valid; read with `data.payeeRules ?? []`. */
  payeeRules?: PayeeRule[];
  /** Set when the database has no payee_rules table yet (its migration is not applied). */
  payeeRulesUnavailable?: boolean;
};

export function emptyWorkspace(currency = "PHP"): WorkspaceData {
  return {
    currency,
    paydays: [],
    accounts: [],
    categories: [],
    buckets: [],
    bucketSettings: [],
    transactions: [],
    splits: [],
    savedExpenses: [],
    bills: [],
    billPayments: [],
    plans: [],
    goals: [],
  };
}

export function hasFinancialRecord(data: WorkspaceData): boolean {
  return (
    data.accounts.length > 0 ||
    data.transactions.length > 0 ||
    data.bills.length > 0 ||
    data.bucketSettings.length > 0 ||
    data.plans.length > 0 ||
    data.goals.length > 0
  );
}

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
export type BillRepeat = "once" | "weekly" | "monthly" | "yearly";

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

export type Bill = {
  id: string;
  name: string;
  expectedAmount: number;
  firstDueDate: string;
  repeat: BillRepeat;
};

export type BillPayment = {
  id: string;
  billId: string;
  occurrenceDate: string;
  transactionId: string;
  periodStart: string;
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

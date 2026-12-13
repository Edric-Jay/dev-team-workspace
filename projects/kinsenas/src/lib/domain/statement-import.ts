import type { ParsedRow } from "./csv";
import { diffDays } from "./dates";
import { roundMoney } from "./money";
import type { TransactionInput } from "./mutate";
import { similarPayee } from "./categorize";
import { matchPayeeRule, ruleChoice } from "./payee-rules";
import { normalizeText } from "./search";
import type { StatementRow } from "./statement-formats";
import type { Transaction, WorkspaceData } from "./types";

/** How many days apart the two halves of one transfer may be dated (banks and e-wallets post a day or two late). */
export const TRANSFER_MATCH_DAYS = 3;

/** Stands for an "Other" category that does not exist yet; the dialog creates it before importing. */
export const NEW_OTHER_CATEGORY = "new:Other";
export const OTHER_CATEGORY_NAME = "Other";

/**
 * A choice made on one preview row, keyed by the row's statement line. Undefined keeps the default. With
 * `transfer` the row moves money between the import account and `otherAccountId` and takes no category or
 * bucket; the category and bucket choices are kept, so turning `transfer` off brings them back.
 */
export type RowChoice = {
  categoryId?: string | null;
  bucketId?: string | null;
  transfer?: boolean;
  otherAccountId?: string | null;
  /** False turns off the suggested link to the other half of a transfer (see `TransferPair`). */
  link?: boolean;
};

/**
 * The other half of a transfer, found in another account: same amount, the opposite direction, dated within
 * `TRANSFER_MATCH_DAYS`.
 * - "saved-transfer": a transfer between the two accounts already holds this money movement, so the row is skipped.
 * - "opposite": a plain income or expense in the other account. Linking turns that transaction into the
 *   transfer, so the movement is saved once and neither account shows it as spending or income.
 */
export type TransferPair = {
  kind: "saved-transfer" | "opposite";
  transactionId: string;
  accountId: string;
  account: string;
  date: string;
  type: Transaction["type"];
  amount: number;
};

/**
 * What the user picks in the dialog. The fallbacks are used for rows whose payee has no earlier match; a row
 * choice beats both the earlier payee and the fallback.
 */
export type StatementChoices = {
  accountId: string;
  incomeCategoryId: string | null;
  expenseCategoryId: string | null;
  expenseBucketId: string | null;
  rows?: Record<number, RowChoice>;
  /** Only rows dated from `from` to `to` (YYYY-MM-DD, both included) are imported; empty means no limit. */
  from?: string | null;
  to?: string | null;
};

/** True when `date` is within the range; an empty end is open. Dates are YYYY-MM-DD, so text order is date order. */
export function inDateRange(date: string, from?: string | null, to?: string | null): boolean {
  return (!from || date >= from) && (!to || date <= to);
}

export type PreviewStatus = "ready" | "duplicate" | "needs-category" | "needs-account";

export type PreviewRow = StatementRow & {
  status: PreviewStatus;
  /** The category and bucket the row will use, for the row's selects. */
  categoryId: string | null;
  bucketId: string | null;
  category: string | null;
  bucket: string | null;
  /** True when the category came from an earlier transaction with the same (or a similar) payee. */
  suggested: boolean;
  /** Set when the suggestion came from a similar, not the same, earlier payee (its normalized text). */
  similarTo?: string;
  /** The payee rule's text when a payee rule chose the category or bucket. */
  rule?: string;
  /** True when the row is a transfer: money out goes to the other account, money in comes from it. */
  transfer: boolean;
  otherAccountId: string | null;
  /** The other account's name, or null when none (or an invalid one) is picked. */
  otherAccount: string | null;
  /** The other half of a transfer, when one was found. */
  pair: TransferPair | null;
  /** True when the row is linked to `pair` (kind "opposite"): importing converts that transaction. */
  linked: boolean;
};

/** An existing transaction to turn into a transfer, for a linked row. */
export type TransferLink = { transactionId: string; input: TransactionInput };

export type StatementImportPlan = {
  preview: PreviewRow[];
  rows: ParsedRow[];
  /** Statement rows left out because they are outside the chosen dates; they are not in `preview`. */
  outside: number;
  /** Existing transactions the linked rows convert into transfers, written after `rows`. */
  links: TransferLink[];
  duplicates: number;
  /** Rows that need a fallback category (or bucket) the user has not picked yet, and transfers without an account. */
  missing: { income: number; expense: number; transfer: number };
  /** Kinds whose "Other" category must be created before the rows are written. */
  createOther: { income: boolean; expense: boolean };
};

type Data = Pick<WorkspaceData, "accounts" | "categories" | "buckets" | "transactions"> &
  Partial<Pick<WorkspaceData, "splits" | "billPayments" | "payeeRules">>;

type PayeeMatch = { categoryId: string | null; bucketId: string | null };

function mostUsed(values: (string | null)[]): string | null {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best: string | null = null;
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Normalized payee to the category and bucket used most often with it, per type, built in one pass over the
 * transactions. Same rules as `payeeSuggestions` in search.ts (active categories and buckets only, most used,
 * first used wins a tie), but an exact lookup: no prefix scan per row and no top-N cut that could drop the match.
 */
export function payeeIndex(data: Data): Record<"income" | "expense", Map<string, PayeeMatch>> {
  const activeCategory = new Set(data.categories.filter((item) => !item.archived).map((item) => item.id));
  const activeBucket = new Set(data.buckets.filter((item) => !item.archived).map((item) => item.id));
  type Group = { categories: (string | null)[]; buckets: (string | null)[] };
  const groups = { income: new Map<string, Group>(), expense: new Map<string, Group>() };
  for (const transaction of data.transactions) {
    if ((transaction.type !== "income" && transaction.type !== "expense") || !transaction.payee.trim()) continue;
    const key = normalizeText(transaction.payee);
    const byType = groups[transaction.type];
    const group = byType.get(key) ?? { categories: [], buckets: [] };
    group.categories.push(transaction.categoryId && activeCategory.has(transaction.categoryId) ? transaction.categoryId : null);
    group.buckets.push(transaction.bucketId && activeBucket.has(transaction.bucketId) ? transaction.bucketId : null);
    byType.set(key, group);
  }
  const index = { income: new Map<string, PayeeMatch>(), expense: new Map<string, PayeeMatch>() };
  for (const type of ["income", "expense"] as const) {
    for (const [key, group] of groups[type]) {
      index[type].set(key, { categoryId: mostUsed(group.categories), bucketId: type === "expense" ? mostUsed(group.buckets) : null });
    }
  }
  return index;
}

/**
 * True when two payees name the same party though one is cut off or masked, as the MariBank app shows them:
 * "SAMPLE STORE MAKATI…" against "Sample Store Makati Branch", or "JU****N B." against "Juan B.". The shorter
 * one (at least 4 characters) must match the start of the longer, with each run of "*" standing for any text;
 * a masked name may also be the longer one.
 */
export function payeesMatch(a: string, b: string): boolean {
  const clean = (text: string) => normalizeText(text.replace(/\s*(?:\.{2,}|…)\s*$/, "")).replace(/\s+/g, " ");
  const x = clean(a);
  const y = clean(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const escape = (part: string) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // `pattern` matches the start of `text`, each run of "*" in it standing for any text.
  const startsLike = (pattern: string, text: string) =>
    pattern.replace(/\*/g, "").length >= 4 && new RegExp(`^${pattern.split(/\*+/).map(escape).join(".*")}`).test(text);
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return startsLike(short, long) || (long.includes("*") && startsLike(long, short));
}

function duplicateKey(date: string, amount: number, payee: string): string {
  return `${date}|${roundMoney(amount).toFixed(2)}|${normalizeText(payee)}`;
}

/**
 * Turns statement rows into Kinsenas rows for one account. A row that already exists in that account (same
 * date, amount and payee) is skipped, counted once per existing transaction, so the same statement imported
 * twice adds nothing while two equal charges on one day both import the first time. A row whose other half is
 * already a transfer with another account is skipped too; a row whose other half is a plain income or expense
 * in another account is linked to it by default (see `TransferPair`).
 */
export function planStatementImport(data: Data, statement: StatementRow[], choices: StatementChoices): StatementImportPlan {
  const account = data.accounts.find((item) => item.id === choices.accountId && !item.archived);
  const nameOf = (items: { id: string; name: string; archived: boolean }[], id: string | null) => {
    const item = id ? items.find((entry) => entry.id === id && !entry.archived) : undefined;
    return item ? item.name : null;
  };
  const categoryName = (kind: "income" | "expense", id: string | null) =>
    id === NEW_OTHER_CATEGORY ? OTHER_CATEGORY_NAME : nameOf(data.categories.filter((item) => item.kind === kind), id);

  const payees = payeeIndex(data);
  // Each existing transaction stands for at most one statement row, whichever rule matched it.
  const claimed = new Set<string>();
  const exact = new Map<string, string[]>();
  const byAmount = new Map<string, Transaction[]>();
  const activeAccount = new Map(data.accounts.filter((item) => !item.archived).map((item) => [item.id, item.name]));
  // Transactions other records depend on are never converted into a transfer.
  const pinned = new Set<string>([
    ...(data.splits ?? []).map((item) => item.transactionId),
    ...(data.billPayments ?? []).map((item) => item.transactionId).filter((id): id is string => Boolean(id)),
  ]);
  if (account) {
    for (const transaction of data.transactions) {
      if (transaction.accountId === account.id || transaction.destinationAccountId === account.id) {
        const key = duplicateKey(transaction.date, transaction.amount, transaction.payee);
        exact.set(key, [...(exact.get(key) ?? []), transaction.id]);
      }
      const amountKey = roundMoney(transaction.amount).toFixed(2);
      byAmount.set(amountKey, [...(byAmount.get(amountKey) ?? []), transaction]);
    }
  }

  /** The closest-dated candidate within the window; null when none, or when two are equally close. */
  const closest = (row: StatementRow, test: (transaction: Transaction) => boolean): Transaction | null => {
    let best: Transaction | null = null;
    let bestGap = Infinity;
    let tie = false;
    for (const transaction of byAmount.get(roundMoney(row.amount).toFixed(2)) ?? []) {
      if (claimed.has(transaction.id) || !test(transaction)) continue;
      const gap = Math.abs(diffDays(transaction.date, row.date));
      if (gap > TRANSFER_MATCH_DAYS) continue;
      if (gap < bestGap) {
        best = transaction;
        bestGap = gap;
        tie = false;
      } else if (gap === bestGap) {
        tie = true;
      }
    }
    return tie ? null : best;
  };
  const pairOf = (kind: TransferPair["kind"], transaction: Transaction, accountId: string): TransferPair => ({
    kind,
    transactionId: transaction.id,
    accountId,
    account: activeAccount.get(accountId) ?? "",
    date: transaction.date,
    type: transaction.type,
    amount: transaction.amount,
  });

  const preview: PreviewRow[] = [];
  const rows: ParsedRow[] = [];
  const links: TransferLink[] = [];
  let duplicates = 0;
  const missing = { income: 0, expense: 0, transfer: 0 };
  const noTransfer = { transfer: false, otherAccountId: null, otherAccount: null, pair: null, linked: false };
  const createOther = { income: false, expense: false };
  const skipped = { status: "duplicate" as const, categoryId: null, bucketId: null, category: null, bucket: null, suggested: false };

  let outside = 0;
  for (const row of statement) {
    // Left out before any matching, so a row outside the dates never claims an existing transaction.
    if (!inDateRange(row.date, choices.from, choices.to)) {
      outside += 1;
      continue;
    }
    const key = duplicateKey(row.date, row.amount, row.payee);
    // Same date, amount and payee; failing that, a cut-off or masked payee that matches (screenshots).
    const same =
      exact.get(key)?.find((id) => !claimed.has(id)) ??
      (account
        ? (byAmount.get(roundMoney(row.amount).toFixed(2)) ?? []).find(
            (transaction) =>
              !claimed.has(transaction.id) &&
              transaction.date === row.date &&
              (transaction.accountId === account.id || transaction.destinationAccountId === account.id) &&
              payeesMatch(transaction.payee, row.payee),
          )?.id
        : undefined);
    if (same) {
      claimed.add(same);
      duplicates += 1;
      preview.push({ ...row, ...skipped, ...noTransfer });
      continue;
    }

    if (account) {
      // Saved already as a transfer from the other account's side: money out of this account went to another
      // account (or money in came from one), for the same amount, a few days apart at most.
      const saved = closest(row, (transaction) =>
        transaction.type === "transfer" &&
        (row.type === "expense"
          ? transaction.accountId === account.id && Boolean(transaction.destinationAccountId) && transaction.destinationAccountId !== account.id
          : transaction.destinationAccountId === account.id && transaction.accountId !== account.id),
      );
      if (saved) {
        claimed.add(saved.id);
        duplicates += 1;
        const otherId = row.type === "expense" ? saved.destinationAccountId! : saved.accountId;
        preview.push({ ...row, ...skipped, ...noTransfer, pair: pairOf("saved-transfer", saved, otherId) });
        continue;
      }
    }

    const own = choices.rows?.[row.line];
    // The other half as a plain transaction in another account: money out here is money in there, and back.
    const opposite = account
      ? closest(row, (transaction) =>
          transaction.type === (row.type === "expense" ? "income" : "expense") &&
          transaction.accountId !== account.id &&
          activeAccount.has(transaction.accountId) &&
          !transaction.savingsGoalId &&
          !transaction.paydaySalary &&
          !pinned.has(transaction.id),
        )
      : null;
    const pair = opposite ? pairOf("opposite", opposite, opposite.accountId) : null;
    if (account && opposite && pair && own?.link !== false && !own?.transfer) {
      claimed.add(opposite.id);
      const from = row.type === "expense" ? account.id : opposite.accountId;
      const to = row.type === "expense" ? opposite.accountId : account.id;
      preview.push({
        ...row,
        status: "ready",
        categoryId: null,
        bucketId: null,
        category: null,
        bucket: null,
        suggested: false,
        transfer: true,
        otherAccountId: opposite.accountId,
        otherAccount: pair.account,
        pair,
        linked: true,
      });
      links.push({
        transactionId: opposite.id,
        input: { type: "transfer", amount: opposite.amount, date: opposite.date, accountId: from, destinationAccountId: to, payee: opposite.payee, note: opposite.note },
      });
      continue;
    }

    if (own?.transfer) {
      const otherAccountId = own.otherAccountId ?? null;
      const other = data.accounts.find((item) => item.id === otherAccountId && !item.archived && item.id !== account?.id);
      const otherAccount = other ? other.name : null;
      const transfer = { categoryId: null, bucketId: null, category: null, bucket: null, suggested: false, transfer: true, otherAccountId, otherAccount, pair, linked: false };
      if (!account || !other) {
        missing.transfer += 1;
        preview.push({ ...row, status: "needs-account", ...transfer });
        continue;
      }
      preview.push({ ...row, status: "ready", ...transfer });
      rows.push({
        date: row.date,
        type: "transfer",
        amount: row.amount,
        // Money out of the import account goes to the other account; money in comes from it.
        account: row.type === "expense" ? account.name : other.name,
        destinationAccount: row.type === "expense" ? other.name : account.name,
        category: null,
        budgetBucket: null,
        payee: row.payee,
        note: row.note,
      });
      continue;
    }

    // The same payee as before, else a similar one (shared distinctive words).
    const exactMatch = payees[row.type].get(normalizeText(row.payee));
    const similar = exactMatch ? null : similarPayee(payees[row.type], row.payee);
    const match = exactMatch ?? similar?.value;
    const matchCategory = categoryName(row.type, match?.categoryId ?? null) ? (match?.categoryId ?? null) : null;
    const matchBucket = row.type === "expense" && nameOf(data.buckets, match?.bucketId ?? null) ? (match?.bucketId ?? null) : null;
    const suggestedPair = Boolean(matchCategory && (row.type === "income" || matchBucket));
    // A payee rule comes first; what it leaves open comes from the earlier payee, then the defaults.
    const rule = matchPayeeRule(data.payeeRules, row.type, row.payee);
    const fromRule = ruleChoice(data, rule);
    let categoryId =
      fromRule.categoryId ?? (suggestedPair ? matchCategory : row.type === "income" ? choices.incomeCategoryId : choices.expenseCategoryId);
    let bucketId = row.type === "expense" ? fromRule.bucketId ?? (suggestedPair ? matchBucket : choices.expenseBucketId) : null;
    if (own?.categoryId !== undefined) categoryId = own.categoryId;
    if (own?.bucketId !== undefined && row.type === "expense") bucketId = own.bucketId;
    const ruled = Boolean(rule && ((fromRule.categoryId && categoryId === fromRule.categoryId) || (fromRule.bucketId && bucketId === fromRule.bucketId)));
    const suggested = !ruled && suggestedPair && categoryId === matchCategory && bucketId === matchBucket;
    const category = categoryName(row.type, categoryId);
    const bucket = row.type === "expense" ? nameOf(data.buckets, bucketId) : null;
    const complete = Boolean(account && category && (row.type === "income" || bucket));
    if (!complete) {
      missing[row.type] += 1;
      preview.push({ ...row, status: "needs-category", categoryId, bucketId, category, bucket, suggested: false, ...noTransfer, pair });
      continue;
    }
    if (categoryId === NEW_OTHER_CATEGORY) createOther[row.type] = true;
    preview.push({
      ...row,
      status: "ready",
      categoryId,
      bucketId,
      category,
      bucket,
      suggested,
      ...(ruled ? { rule: rule!.pattern } : {}),
      ...(suggested && similar ? { similarTo: similar.key } : {}),
      ...noTransfer,
      pair,
    });
    rows.push({
      date: row.date,
      type: row.type,
      amount: row.amount,
      account: account!.name,
      destinationAccount: null,
      category,
      budgetBucket: row.type === "expense" ? bucket : null,
      payee: row.payee,
      note: row.note,
    });
  }

  return { preview, rows, outside, links, duplicates, missing, createOther };
}

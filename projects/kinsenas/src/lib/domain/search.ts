import type { Transaction, TxType, WorkspaceData } from "./types";

/** Lowercase, without accents: "Café" and "cafe" match. */
export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** A query that is a number ("1,250.50", "₱99", "PHP 99", "99") as an amount, or null for text. */
export function queryAmount(query: string): number | null {
  const number = query.trim().replace(/^[^\d\s.-]{1,3}\s?/, "");
  if (!/^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(number)) return null;
  const amount = Math.abs(Number(number.replace(/,/g, "")));
  return Number.isFinite(amount) ? amount : null;
}

type Searchable = Pick<WorkspaceData, "transactions" | "splits" | "categories">;

/** True when the transaction matches payee, note or category name (case- and accent-insensitive), or the amount within 1.00. */
export function matchesQuery(data: Searchable, transaction: Transaction, query: string): boolean {
  const needle = normalizeText(query);
  if (!needle) return true;
  const amount = queryAmount(query);
  if (amount !== null && Math.abs(transaction.amount - amount) <= 1 + 1e-9) return true;
  const categoryIds = [transaction.categoryId, ...data.splits.filter((split) => split.transactionId === transaction.id).map((split) => split.categoryId)];
  const categoryNames = data.categories.filter((category) => categoryIds.includes(category.id)).map((category) => category.name);
  const haystack = normalizeText([transaction.payee, transaction.note, ...categoryNames].join("\n"));
  return haystack.includes(needle);
}

export function searchTransactions(data: Searchable, query: string): Transaction[] {
  return data.transactions.filter((transaction) => matchesQuery(data, transaction, query));
}

export type PayeeSuggestion = {
  payee: string;
  /** The category used most often with this payee, or null. */
  categoryId: string | null;
  /** For expenses, the bucket used most often with this payee, or null. */
  bucketId: string | null;
  uses: number;
};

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
 * Previous payees of one type that start with (or contain) the prefix, most used first, each with the category
 * and bucket used most often with it. Only active categories and buckets are suggested.
 */
export function payeeSuggestions(
  data: Pick<WorkspaceData, "transactions" | "categories" | "buckets">,
  type: TxType,
  prefix: string,
  limit = 8,
): PayeeSuggestion[] {
  const needle = normalizeText(prefix);
  const groups = new Map<string, { payee: string; rows: Transaction[] }>();
  for (const transaction of data.transactions) {
    if (transaction.type !== type || !transaction.payee.trim()) continue;
    const key = normalizeText(transaction.payee);
    if (needle && !key.includes(needle)) continue;
    const group = groups.get(key) ?? { payee: transaction.payee.trim(), rows: [] };
    group.rows.push(transaction);
    groups.set(key, group);
  }
  const activeCategory = new Set(data.categories.filter((item) => !item.archived).map((item) => item.id));
  const activeBucket = new Set(data.buckets.filter((item) => !item.archived).map((item) => item.id));
  return [...groups.entries()]
    .map(([key, group]) => {
      const newest = [...group.rows].sort((a, b) => b.date.localeCompare(a.date))[0];
      return {
        key,
        payee: newest.payee.trim(),
        categoryId: mostUsed(group.rows.map((row) => (row.categoryId && activeCategory.has(row.categoryId) ? row.categoryId : null))),
        bucketId: type === "expense" ? mostUsed(group.rows.map((row) => (row.bucketId && activeBucket.has(row.bucketId) ? row.bucketId : null))) : null,
        uses: group.rows.length,
      };
    })
    .sort((a, b) => {
      const aStarts = a.key.startsWith(needle) ? 0 : 1;
      const bStarts = b.key.startsWith(needle) ? 0 : 1;
      return aStarts - bStarts || b.uses - a.uses || a.payee.localeCompare(b.payee);
    })
    .slice(0, limit)
    .map(({ payee, categoryId, bucketId, uses }) => ({ payee, categoryId, bucketId, uses }));
}

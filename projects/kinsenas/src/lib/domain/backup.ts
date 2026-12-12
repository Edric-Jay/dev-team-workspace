import { CURRENCIES, type WorkspaceData } from "./types";

export const BACKUP_APP = "kinsenas";
export const BACKUP_VERSION = 1;

export type Backup = { app: typeof BACKUP_APP; version: number; exportedAt: string; data: WorkspaceData };

const TABLES = [
  "paydays",
  "accounts",
  "categories",
  "buckets",
  "bucketSettings",
  "transactions",
  "splits",
  "savedExpenses",
  "bills",
  "billPayments",
  "plans",
  "goals",
] as const satisfies readonly (keyof WorkspaceData)[];

export function serializeBackup(data: WorkspaceData, exportedAt: string): string {
  const backup: Backup = { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt, data };
  return JSON.stringify(backup, null, 2);
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; error: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads a backup file. Rejects other files, other versions, and missing tables; it does not trust any field it reads. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file is not a Kinsenas backup (it is not valid JSON)." };
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP) return { ok: false, error: "This file is not a Kinsenas backup." };
  if (raw.version !== BACKUP_VERSION) {
    return { ok: false, error: `This backup is format version ${String(raw.version)}; this app reads version ${BACKUP_VERSION}.` };
  }
  if (!isObject(raw.data)) return { ok: false, error: "The backup has no data." };
  const data = raw.data;
  if (typeof data.currency !== "string" || !(CURRENCIES as readonly string[]).includes(data.currency)) {
    return { ok: false, error: "The backup's currency is not supported." };
  }
  for (const table of TABLES) {
    if (!Array.isArray(data[table])) return { ok: false, error: `The backup is missing its ${table} list.` };
  }
  for (const table of TABLES) {
    if (table === "paydays") continue;
    if (!(data[table] as unknown[]).every(isObject)) return { ok: false, error: `The backup's ${table} list is damaged.` };
  }
  if (!(data.paydays as unknown[]).every((value) => typeof value === "string")) return { ok: false, error: "The backup's paydays are damaged." };
  // Payee rules came later: optional, so older backups still read.
  if (data.payeeRules !== undefined && (!Array.isArray(data.payeeRules) || !data.payeeRules.every(isObject))) {
    return { ok: false, error: "The backup's payeeRules list is damaged." };
  }
  return { ok: true, backup: { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: String(raw.exportedAt ?? ""), data: data as unknown as WorkspaceData } };
}

export type BackupCounts = Record<(typeof TABLES)[number], number>;

export function backupCounts(data: WorkspaceData): BackupCounts {
  return Object.fromEntries(TABLES.map((table) => [table, data[table].length])) as BackupCounts;
}

/**
 * True when the workspace holds nothing of the user's own: no money records, paydays, pins or bills. The seeded
 * categories and buckets do not count.
 */
export function isEmptyWorkspace(data: WorkspaceData): boolean {
  return (
    data.accounts.length === 0 &&
    data.transactions.length === 0 &&
    data.bills.length === 0 &&
    data.bucketSettings.length === 0 &&
    data.plans.length === 0 &&
    data.goals.length === 0 &&
    data.paydays.length === 0 &&
    data.savedExpenses.length === 0
  );
}

export type RestorePlan =
  | {
      ok: true;
      /** The workspace after the restore. */
      data: WorkspaceData;
      /** Only the rows to insert: the backup with fresh ids, minus categories and buckets that already exist. */
      inserts: WorkspaceData;
    }
  | { ok: false; error: string };

const nameKey = (name: string) => name.trim().toLowerCase();

/**
 * Plans a restore into an empty workspace. Every row gets a fresh id from `newId`, so a backup can never touch
 * another row. Active categories and buckets match existing active ones by name (and kind); the rest are added.
 */
export function planRestore(current: WorkspaceData, backup: Backup, newId: () => string): RestorePlan {
  if (!isEmptyWorkspace(current)) {
    return { ok: false, error: "Restore works only into an empty workspace in this version. This workspace already has records." };
  }
  const source = backup.data;
  const ids = new Map<string, string>();
  const map = (id: string) => {
    let next = ids.get(id);
    if (!next) {
      next = newId();
      ids.set(id, next);
    }
    return next;
  };
  const mapOrNull = (id: string | null) => (id ? map(id) : null);

  const newCategories: WorkspaceData["categories"] = [];
  for (const category of source.categories) {
    const match = category.archived
      ? undefined
      : current.categories.find((item) => !item.archived && item.kind === category.kind && nameKey(item.name) === nameKey(category.name));
    if (match) ids.set(category.id, match.id);
    else newCategories.push({ ...category, id: map(category.id) });
  }
  const newBuckets: WorkspaceData["buckets"] = [];
  for (const bucket of source.buckets) {
    const match = bucket.archived ? undefined : current.buckets.find((item) => !item.archived && nameKey(item.name) === nameKey(bucket.name));
    if (match) ids.set(bucket.id, match.id);
    else newBuckets.push({ ...bucket, id: map(bucket.id) });
  }

  const inserts: WorkspaceData = {
    currency: source.currency,
    paydays: [...new Set(source.paydays)].sort(),
    accounts: source.accounts.map((item) => ({ ...item, id: map(item.id) })),
    categories: newCategories,
    buckets: newBuckets,
    goals: source.goals.map((item) => ({ ...item, id: map(item.id) })),
    bucketSettings: source.bucketSettings.map((item) => ({ ...item, id: map(item.id), bucketId: map(item.bucketId) })),
    transactions: source.transactions.map((item) => ({
      ...item,
      id: map(item.id),
      accountId: map(item.accountId),
      destinationAccountId: mapOrNull(item.destinationAccountId),
      categoryId: mapOrNull(item.categoryId),
      bucketId: mapOrNull(item.bucketId),
      savingsGoalId: mapOrNull(item.savingsGoalId),
    })),
    splits: source.splits.map((item) => ({
      ...item,
      id: map(item.id),
      transactionId: map(item.transactionId),
      categoryId: map(item.categoryId),
      bucketId: map(item.bucketId),
    })),
    savedExpenses: source.savedExpenses.map((item) => ({
      ...item,
      id: map(item.id),
      accountId: map(item.accountId),
      categoryId: map(item.categoryId),
      bucketId: map(item.bucketId),
    })),
    bills: source.bills.map((item) => ({
      ...item,
      id: map(item.id),
      accountId: mapOrNull(item.accountId),
      categoryId: mapOrNull(item.categoryId),
      bucketId: mapOrNull(item.bucketId),
      principal: item.principal ?? null,
    })),
    // Paid rows first: a "settled" row needs the paid rows it closes.
    billPayments: [...source.billPayments]
      .sort((a, b) => (a.status === "paid" ? 0 : 1) - (b.status === "paid" ? 0 : 1))
      .map((item) => ({ ...item, id: map(item.id), billId: map(item.billId), transactionId: mapOrNull(item.transactionId) })),
    plans: source.plans.map((item) => ({ ...item })),
    payeeRules: (source.payeeRules ?? []).map((item) => ({
      id: map(item.id),
      pattern: String(item.pattern ?? ""),
      kind: item.kind === "income" ? "income" : "expense",
      categoryId: mapOrNull(item.categoryId),
      bucketId: item.kind === "income" ? null : mapOrNull(item.bucketId),
    })),
  };

  // Every reference must point at a row the restore creates or an existing category or bucket.
  const known = new Set([...ids.values(), ...current.categories.map((item) => item.id), ...current.buckets.map((item) => item.id)]);
  const created = new Set([
    ...inserts.accounts.map((item) => item.id),
    ...inserts.goals.map((item) => item.id),
    ...inserts.transactions.map((item) => item.id),
    ...inserts.bills.map((item) => item.id),
    ...inserts.categories.map((item) => item.id),
    ...inserts.buckets.map((item) => item.id),
    ...current.categories.map((item) => item.id),
    ...current.buckets.map((item) => item.id),
  ]);
  const refs = [
    ...inserts.transactions.flatMap((item) => [item.accountId, item.destinationAccountId, item.categoryId, item.bucketId, item.savingsGoalId]),
    ...inserts.splits.flatMap((item) => [item.transactionId, item.categoryId, item.bucketId]),
    ...inserts.savedExpenses.flatMap((item) => [item.accountId, item.categoryId, item.bucketId]),
    ...inserts.bills.flatMap((item) => [item.accountId, item.categoryId, item.bucketId]),
    ...inserts.billPayments.flatMap((item) => [item.billId, item.transactionId]),
    ...inserts.bucketSettings.map((item) => item.bucketId),
    ...(inserts.payeeRules ?? []).flatMap((item) => [item.categoryId, item.bucketId]),
  ].filter((value): value is string => Boolean(value));
  if (refs.some((ref) => !created.has(ref) || !known.has(ref))) {
    return { ok: false, error: "The backup refers to records it does not contain. Nothing was restored." };
  }

  const data: WorkspaceData = {
    ...inserts,
    ...(current.payeeRulesUnavailable ? { payeeRules: [], payeeRulesUnavailable: true } : {}),
    categories: [...current.categories, ...inserts.categories],
    buckets: [...current.buckets, ...inserts.buckets],
  };
  return { ok: true, data, inserts };
}

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BACKUP_VERSION, backupCounts, isEmptyWorkspace, parseBackup, planRestore, serializeBackup } from "../lib/domain/backup";
import { periodContaining } from "../lib/domain/periods";
import { periodReport } from "../lib/domain/reports";
import { buildEmptySample, buildFilledSample } from "../lib/domain/sample";

const TODAY = "2026-03-15";

function counter() {
  let next = 0;
  return () => `00000000-0000-4000-8000-${String((next += 1)).padStart(12, "0")}`;
}

describe("backup", () => {
  it("round-trips through serialize and parse", () => {
    const data = buildFilledSample(TODAY);
    const parsed = parseBackup(serializeBackup(data, "2026-03-15T10:00:00.000Z"));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup).toMatchObject({ app: "kinsenas", version: BACKUP_VERSION, exportedAt: "2026-03-15T10:00:00.000Z" });
    expect(parsed.backup.data).toEqual(data);
    expect(backupCounts(parsed.backup.data).transactions).toBe(data.transactions.length);
  });

  it("rejects another version, another file and a damaged list", () => {
    const text = serializeBackup(buildFilledSample(TODAY), "2026-03-15T10:00:00.000Z");
    const future = parseBackup(text.replace(`"version": ${BACKUP_VERSION}`, '"version": 99'));
    expect(future.ok).toBe(false);
    expect(future.ok ? "" : future.error).toContain("version 99");
    expect(parseBackup("not json").ok).toBe(false);
    expect(parseBackup('{"app":"other","version":1}').ok).toBe(false);
    const damaged = JSON.parse(text);
    damaged.data.transactions = "nope";
    expect(parseBackup(JSON.stringify(damaged)).ok).toBe(false);
  });
});

describe("restore", () => {
  it("refuses a workspace that already has records", () => {
    const parsed = parseBackup(serializeBackup(buildFilledSample(TODAY), ""));
    if (!parsed.ok) throw new Error(parsed.error);
    const plan = planRestore(buildFilledSample(TODAY), parsed.backup, counter());
    expect(plan.ok).toBe(false);
    expect(plan.ok ? "" : plan.error).toContain("empty workspace");
  });

  it("gives every row a fresh id, reuses existing categories and buckets by name, and keeps every reference", () => {
    const source = buildFilledSample(TODAY);
    const parsed = parseBackup(serializeBackup(source, ""));
    if (!parsed.ok) throw new Error(parsed.error);
    const target = { ...buildEmptySample(), buckets: [{ id: "existing-needs", name: "needs", archived: false }] };
    expect(isEmptyWorkspace(target)).toBe(true);
    const plan = planRestore(target, parsed.backup, counter());
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const oldIds = new Set([...source.transactions, ...source.accounts, ...source.bills, ...source.goals].map((row) => row.id));
    expect(plan.inserts.transactions.every((row) => !oldIds.has(row.id))).toBe(true);
    // Categories already exist with the same names, so none are inserted; "Needs" matches the existing bucket.
    expect(plan.inserts.categories).toEqual([]);
    expect(plan.inserts.buckets.map((row) => row.name)).toEqual(["Wants", "Savings"]);
    const market = plan.data.transactions.find((row) => row.payee === "Corner Market" && row.date === TODAY)!;
    expect(market.bucketId).toBe("existing-needs");
    expect(plan.data.categories.find((row) => row.id === market.categoryId)?.name).toBe("Groceries");
    const paidRows = plan.data.billPayments.filter((row) => row.status === "paid");
    expect(paidRows.every((row) => plan.data.transactions.some((tx) => tx.id === row.transactionId))).toBe(true);
    expect(plan.data.transactions).toHaveLength(source.transactions.length);
  });

  it("refuses a backup whose rows point at records it does not contain", () => {
    const source = buildFilledSample(TODAY);
    source.transactions[0] = { ...source.transactions[0], accountId: "missing-account" };
    const parsed = parseBackup(serializeBackup(source, ""));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(planRestore(buildEmptySample(), parsed.backup, counter()).ok).toBe(false);
  });
});

describe("period report", () => {
  it("collects totals, buckets, bills and debts for the period", () => {
    const data = buildFilledSample(TODAY);
    const period = periodContaining(data.paydays, TODAY)!;
    const report = periodReport(data, period);
    expect(report.cashFlow.income).toBe(2550);
    expect(report.income.rows.map((row) => row.name)).toEqual(["Salary", "Freelance"]);
    expect(report.buckets.map((row) => row.name)).toEqual(["Needs", "Wants", "Savings"]);
    expect(report.bills.find((row) => row.name === "Internet")).toMatchObject({ state: "partly", paid: 25, expected: 60 });
    expect(report.debts).toEqual([expect.objectContaining({ name: "Laptop installment", principal: 1200, paid: 200, remaining: 1000 })]);
  });
});

describe("migration for restore", () => {
  const sql = readFileSync("supabase/migrations/20261213120000_features_2_to_8.sql", "utf8").toLowerCase();
  const restore = sql.slice(sql.indexOf("function public.restore_backup"), sql.indexOf("revoke all on function public.restore_backup"));

  it("runs as the caller, refuses a non-empty workspace and writes only the caller's rows", () => {
    expect(restore).toContain("security invoker");
    expect(restore).toContain("set search_path = ''");
    expect(restore).toContain("restore works only into an empty workspace");
    expect(restore).not.toMatch(/user_id\s*=\s*\(?payload/);
    expect(restore.match(/select r\.id, uid,|select uid,|\(e\.item->>'id'\)::uuid, uid,/g)?.length).toBeGreaterThanOrEqual(12);
    expect(sql).toContain("revoke all on function public.restore_backup(jsonb) from public, anon");
    expect(sql).toContain("grant execute on function public.restore_backup(jsonb) to authenticated");
    expect(sql.trim().endsWith("commit;")).toBe(true);
  });

  it("adds the debt column with a positive check", () => {
    expect(sql).toContain("add column if not exists principal numeric(14, 2)");
    expect(sql).toContain("check (principal is null or principal > 0)");
  });
});

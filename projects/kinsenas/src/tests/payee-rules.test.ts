import { describe, expect, it } from "vitest";
import { parseBackup, planRestore, serializeBackup } from "../lib/domain/backup";
import { deletePayeeRule, matchPayeeRule, payeeKey, PAYEE_RULES_UNAVAILABLE, ruleChoice, savePayeeRule } from "../lib/domain/payee-rules";
import { buildEmptySample, buildFilledSample } from "../lib/domain/sample";
import { planStatementImport } from "../lib/domain/statement-import";
import type { PayeeRule, WorkspaceData } from "../lib/domain/types";

const TODAY = "2026-03-15";
const rule = (id: string, pattern: string, categoryId: string | null, bucketId: string | null, kind: "income" | "expense" = "expense"): PayeeRule => ({
  id, pattern, kind, categoryId, bucketId,
});

describe("payee rule matching", () => {
  const rules = [
    rule("r1", "Grab", "cat-transport", "bucket-needs"),
    rule("r2", "Grab Food", "cat-dining", "bucket-wants"),
    rule("r3", "Employer", "inc-salary", null, "income"),
  ];

  it("ignores case, accents and punctuation", () => {
    expect(payeeKey("GRAB*Food-PH")).toBe("grab food ph");
    expect(matchPayeeRule(rules, "expense", "GRAB*TRANSPORT 12345")?.id).toBe("r1");
  });

  it("lets the longest matching text win, per type", () => {
    expect(matchPayeeRule(rules, "expense", "grab food - sample kitchen")?.id).toBe("r2");
    expect(matchPayeeRule(rules, "income", "Grab Food")).toBeNull();
    expect(matchPayeeRule(rules, "income", "EMPLOYER PAYROLL")?.id).toBe("r3");
    expect(matchPayeeRule(rules, "expense", "Corner Market")).toBeNull();
    expect(matchPayeeRule(rules, "expense", "")).toBeNull();
  });

  it("keeps only active categories of the rule's type, and no bucket for income", () => {
    const data = buildFilledSample(TODAY);
    expect(ruleChoice(data, rule("x", "a", "cat-transport", "bucket-needs"))).toEqual({ categoryId: "cat-transport", bucketId: "bucket-needs" });
    expect(ruleChoice(data, rule("x", "a", "inc-salary", "bucket-needs"))).toEqual({ categoryId: null, bucketId: "bucket-needs" });
    expect(ruleChoice(data, rule("x", "a", "inc-salary", "bucket-needs", "income"))).toEqual({ categoryId: "inc-salary", bucketId: null });
    const archived = { ...data, categories: data.categories.map((item) => (item.id === "cat-transport" ? { ...item, archived: true } : item)) };
    expect(ruleChoice(archived, rule("x", "a", "cat-transport", null)).categoryId).toBeNull();
  });
});

describe("saving payee rules", () => {
  const data = buildFilledSample(TODAY);
  let n = 0;
  const id = () => `new-${(n += 1)}`;

  it("adds, edits and deletes a rule", () => {
    const added = savePayeeRule(data, { pattern: "  Sample   Pharmacy ", kind: "expense", categoryId: "cat-health", bucketId: "bucket-needs" }, id);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const created = added.data.payeeRules!.at(-1)!;
    expect(created).toMatchObject({ pattern: "Sample Pharmacy", categoryId: "cat-health", bucketId: "bucket-needs" });
    const edited = savePayeeRule(added.data, { id: created.id, pattern: "Pharmacy", kind: "expense", categoryId: "cat-health", bucketId: "" });
    expect(edited.ok && edited.data.payeeRules!.find((item) => item.id === created.id)).toMatchObject({ pattern: "Pharmacy", bucketId: null });
    const removed = deletePayeeRule(added.data, created.id);
    expect(removed.ok && removed.data.payeeRules!.some((item) => item.id === created.id)).toBe(false);
  });

  it("refuses rules that fill nothing, duplicates, wrong kinds and missing tables", () => {
    const save = (input: Parameters<typeof savePayeeRule>[1], on: WorkspaceData = data) => {
      const result = savePayeeRule(on, input, id);
      return result.ok ? "ok" : result.error;
    };
    expect(save({ pattern: "x", kind: "expense", categoryId: "cat-health", bucketId: null })).toMatch(/at least 2/);
    expect(save({ pattern: "Shop", kind: "expense", categoryId: null, bucketId: null })).toMatch(/category, a bucket/);
    expect(save({ pattern: "grab", kind: "expense", categoryId: "cat-health", bucketId: null })).toMatch(/already exists/);
    expect(save({ pattern: "Shop", kind: "expense", categoryId: "inc-salary", bucketId: null })).toMatch(/active category/);
    // Income has no bucket: one sent anyway is dropped.
    const income = savePayeeRule(data, { pattern: "Shop", kind: "income", categoryId: "inc-salary", bucketId: "bucket-needs" }, id);
    expect(income.ok && income.data.payeeRules!.at(-1)).toMatchObject({ kind: "income", bucketId: null });
    expect(save({ pattern: "Shop", kind: "expense", categoryId: null, bucketId: "bucket-wants" })).toBe("ok");
    expect(save({ pattern: "Shop", kind: "expense", categoryId: null, bucketId: "bucket-wants" }, { ...data, payeeRulesUnavailable: true })).toBe(PAYEE_RULES_UNAVAILABLE);
  });
});

describe("payee rules in imports", () => {
  const data = buildFilledSample(TODAY);
  const choices = { accountId: "acct-checking", incomeCategoryId: null, expenseCategoryId: "cat-other", expenseBucketId: "bucket-wants" };
  const rows = [
    { line: 1, date: "2026-03-10", type: "expense" as const, amount: 123.45, payee: "GRAB SAMPLE RIDE", note: "" },
    { line: 2, date: "2026-03-10", type: "expense" as const, amount: 9.87, payee: "Sample Coffee Bar", note: "" },
    { line: 3, date: "2026-03-10", type: "expense" as const, amount: 5.55, payee: "Unruled Shop", note: "" },
  ];

  it("fills the category and bucket from a rule, before earlier payees and defaults", () => {
    const plan = planStatementImport(data, rows, choices);
    expect(plan.preview.map(({ categoryId, bucketId, rule: name }) => ({ categoryId, bucketId, rule: name }))).toEqual([
      { categoryId: "cat-transport", bucketId: "bucket-needs", rule: "Grab" },
      { categoryId: "cat-dining", bucketId: "bucket-wants", rule: "Coffee" },
      { categoryId: "cat-other", bucketId: "bucket-wants", rule: undefined },
    ]);
  });

  it("never overrides a choice made on the row", () => {
    const plan = planStatementImport(data, rows, { ...choices, rows: { 1: { categoryId: "cat-shopping", bucketId: "bucket-wants" } } });
    expect(plan.preview[0]).toMatchObject({ categoryId: "cat-shopping", bucketId: "bucket-wants" });
    expect(plan.preview[0].rule).toBeUndefined();
  });
});

describe("payee rules in backups", () => {
  it("are restored with fresh ids and mapped categories, and older backups without them still read", () => {
    const source = buildFilledSample(TODAY);
    const parsed = parseBackup(serializeBackup(source, ""));
    if (!parsed.ok) throw new Error(parsed.error);
    let n = 0;
    const plan = planRestore(buildEmptySample(), parsed.backup, () => `id-${(n += 1)}`);
    if (!plan.ok) throw new Error(plan.error);
    expect(plan.inserts.payeeRules).toHaveLength(2);
    expect(plan.inserts.payeeRules!.every((item) => item.id.startsWith("id-"))).toBe(true);
    const categoryIds = new Set(plan.data.categories.map((item) => item.id));
    expect(plan.inserts.payeeRules!.every((item) => !item.categoryId || categoryIds.has(item.categoryId))).toBe(true);

    const old = JSON.parse(serializeBackup(source, ""));
    delete old.data.payeeRules;
    expect(parseBackup(JSON.stringify(old)).ok).toBe(true);
    old.data.payeeRules = "broken";
    expect(parseBackup(JSON.stringify(old))).toMatchObject({ ok: false });
  });
});

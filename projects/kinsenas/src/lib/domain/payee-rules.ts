/**
 * Payee rules: "when the payee contains X, use this category and bucket". Pure, so the Add form, receipt
 * scans and statement imports share one matcher, and sample mode shares the same changes as the database.
 */
import { normalizeText } from "./search";
import type { CategoryKind, PayeeRule, WorkspaceData } from "./types";

export const RULE_PATTERN_MAX = 80;

type Result = { ok: true; data: WorkspaceData } | { ok: false; error: string; data: WorkspaceData };

/** Lowercase, accents and punctuation removed, single spaces: "GRAB*Food-PH" and "grab food ph" match. */
export function payeeKey(text: string): string {
  return normalizeText(text).replace(/[^a-z0-9]+/g, " ").trim();
}

/** The rule for a payee: the longest pattern of that kind found in the payee, or null. */
export function matchPayeeRule(rules: PayeeRule[] | undefined, kind: CategoryKind, payee: string): PayeeRule | null {
  const key = ` ${payeeKey(payee)} `;
  if (key.trim() === "") return null;
  let best: PayeeRule | null = null;
  for (const rule of rules ?? []) {
    if (rule.kind !== kind) continue;
    const pattern = payeeKey(rule.pattern);
    if (!pattern || !key.includes(pattern)) continue;
    if (!best || pattern.length > payeeKey(best.pattern).length) best = rule;
  }
  return best;
}

/**
 * The category and bucket a rule gives, keeping only active ones of the right kind (an archived category or
 * a bucket on an income rule is ignored, not applied).
 */
export function ruleChoice(
  data: Pick<WorkspaceData, "categories" | "buckets">,
  rule: PayeeRule | null,
): { categoryId: string | null; bucketId: string | null } {
  if (!rule) return { categoryId: null, bucketId: null };
  const category = data.categories.find((item) => item.id === rule.categoryId && item.kind === rule.kind && !item.archived);
  const bucket = rule.kind === "expense" ? data.buckets.find((item) => item.id === rule.bucketId && !item.archived) : undefined;
  return { categoryId: category?.id ?? null, bucketId: bucket?.id ?? null };
}

export type PayeeRuleInput = { id?: string; pattern: string; kind: CategoryKind; categoryId: string | null; bucketId: string | null };

export function payeeRuleError(data: WorkspaceData, input: PayeeRuleInput): string | null {
  const pattern = input.pattern.trim();
  if (payeeKey(pattern).length < 2) return "Enter at least 2 letters or numbers for the payee text.";
  if (pattern.length > RULE_PATTERN_MAX) return `Keep the payee text to ${RULE_PATTERN_MAX} characters.`;
  if (input.kind !== "income" && input.kind !== "expense") return "Choose income or expense.";
  if (!input.categoryId && !(input.kind === "expense" && input.bucketId)) {
    return input.kind === "expense" ? "Choose a category, a bucket, or both." : "Choose a category.";
  }
  if (input.categoryId && !data.categories.some((item) => item.id === input.categoryId && item.kind === input.kind && !item.archived)) {
    return "Choose an active category of this type.";
  }
  if (input.kind === "income" && input.bucketId) return "Income has no budget bucket.";
  if (input.bucketId && !data.buckets.some((item) => item.id === input.bucketId && !item.archived)) return "Choose an active bucket.";
  const key = payeeKey(pattern);
  if ((data.payeeRules ?? []).some((rule) => rule.id !== input.id && rule.kind === input.kind && payeeKey(rule.pattern) === key)) {
    return "A rule for this payee text already exists.";
  }
  return null;
}

export function normalizeRuleInput(input: PayeeRuleInput): PayeeRuleInput {
  return {
    ...input,
    pattern: input.pattern.trim().replace(/\s+/g, " "),
    categoryId: input.categoryId || null,
    bucketId: input.kind === "expense" ? input.bucketId || null : null,
  };
}

export function savePayeeRule(data: WorkspaceData, input: PayeeRuleInput, newId: () => string = () => crypto.randomUUID()): Result {
  if (data.payeeRulesUnavailable) return { ok: false, error: PAYEE_RULES_UNAVAILABLE, data };
  const clean = normalizeRuleInput(input);
  const error = payeeRuleError(data, clean);
  if (error) return { ok: false, error, data };
  const rules = data.payeeRules ?? [];
  if (clean.id && !rules.some((rule) => rule.id === clean.id)) return { ok: false, error: "Rule not found.", data };
  const rule: PayeeRule = { id: clean.id ?? newId(), pattern: clean.pattern, kind: clean.kind, categoryId: clean.categoryId, bucketId: clean.bucketId };
  const next = clean.id ? rules.map((item) => (item.id === clean.id ? rule : item)) : [...rules, rule];
  return { ok: true, data: { ...data, payeeRules: next } };
}

export function deletePayeeRule(data: WorkspaceData, ruleId: string): Result {
  const rules = data.payeeRules ?? [];
  if (!rules.some((rule) => rule.id === ruleId)) return { ok: false, error: "Rule not found.", data };
  return { ok: true, data: { ...data, payeeRules: rules.filter((rule) => rule.id !== ruleId) } };
}

export const PAYEE_RULES_UNAVAILABLE =
  "Payee rules need a database update that has not been applied yet (migration 20261214120000_payee_rules.sql).";

import { isValidISODate } from "./dates";
import { roundMoney } from "./money";
import type { TxType } from "./types";

export type DraftSplit = {
  categoryId: string | null;
  bucketId: string | null;
  amount: number;
};

export type TransactionDraft = {
  type: TxType;
  amount: number;
  date: string;
  accountId: string | null;
  destinationAccountId: string | null;
  categoryId: string | null;
  bucketId: string | null;
  savingsContribution: boolean;
  savingsGoalId: string | null;
  splits: DraftSplit[];
};

export function leftToAssign(amount: number, lines: { amount: number }[]): number {
  const sum = lines.reduce((total, line) => total + (Number.isFinite(line.amount) ? line.amount : 0), 0);
  return roundMoney(amount - sum);
}

export function canSaveSplit(amount: number, lines: DraftSplit[]): boolean {
  if (lines.length === 0) return false;
  if (lines.some((line) => !line.categoryId || !line.bucketId || !(line.amount > 0))) return false;
  return leftToAssign(amount, lines) === 0;
}

export function canSaveTransaction(draft: TransactionDraft): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!Number.isFinite(draft.amount) || draft.amount <= 0) {
    reasons.push("Enter an amount greater than zero.");
  }
  if (!isValidISODate(draft.date)) reasons.push("Enter a valid date.");
  if (!draft.accountId) reasons.push("Choose an account.");

  if (draft.type === "expense") {
    if (draft.splits.length > 0) {
      if (draft.splits.some((line) => !line.categoryId || !line.bucketId)) {
        reasons.push("Each split line needs a category and a budget bucket.");
      }
      if (draft.splits.some((line) => !(line.amount > 0))) {
        reasons.push("Each split line needs an amount greater than zero.");
      }
      if (leftToAssign(draft.amount, draft.splits) !== 0) {
        reasons.push("Split amounts must add up to the expense amount.");
      }
    } else {
      if (!draft.categoryId) reasons.push("Choose a category.");
      if (!draft.bucketId) reasons.push("Choose a budget bucket.");
    }
  } else if (draft.type === "income") {
    if (!draft.categoryId) reasons.push("Choose a category.");
  } else {
    if (!draft.destinationAccountId) reasons.push("Choose a destination account.");
    if (draft.destinationAccountId && draft.destinationAccountId === draft.accountId) {
      reasons.push("Choose a different destination account.");
    }
    // With no goal, the transfer counts to the Savings bucket instead, so one of the two is needed.
    if (draft.savingsContribution && !draft.savingsGoalId && !draft.bucketId) {
      reasons.push("Choose a savings goal, or add a budget bucket named Savings.");
    }
  }

  return { ok: reasons.length === 0, reasons };
}

export function canSavePlan(plannedTakeHome: number): boolean {
  return Number.isFinite(plannedTakeHome) && plannedTakeHome > 0;
}

export function applySplitSpend(
  spentByBucket: Record<string, number>,
  lines: { bucketId: string; amount: number }[],
): Record<string, number> {
  const next = { ...spentByBucket };
  for (const line of lines) {
    next[line.bucketId] = roundMoney((next[line.bucketId] ?? 0) + line.amount);
  }
  return next;
}

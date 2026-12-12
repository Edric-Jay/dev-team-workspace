import type { SupabaseClient } from "@supabase/supabase-js";
import type { ParsedRow } from "@/lib/domain/csv";
import { categoryKindFor, normalizeSchedule, type BillInput, type TransactionInput } from "@/lib/domain/mutate";
import { periodContaining } from "@/lib/domain/periods";
import { normalizeRuleInput, type PayeeRuleInput } from "@/lib/domain/payee-rules";
import { SHARE_BUCKETS, shareLimits } from "@/lib/domain/plan";
import {
  SEEDED_CATEGORIES,
  SEEDED_INCOME_CATEGORIES,
  type AccountType,
  type BillPaymentStatus,
  type BillUnit,
  type CategoryKind,
  type PaydayPlan,
  type PayeeRule,
  type WorkspaceData,
} from "@/lib/domain/types";

type Row = Record<string, unknown>;

function asNumber(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

async function requireUserId(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error(error?.message || "You need to sign in again.");
  return data.user.id;
}

function throwIf(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

/** True when an error says the payee_rules table does not exist yet (its migration is not applied). */
function missingTable(error: { message: string; code?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return /payee_rules/.test(error.message) && /(does not exist|could not find|schema cache)/i.test(error.message);
}

/** Payee rules, or unavailable when the table is missing; any other error is thrown. */
async function loadPayeeRules(supabase: SupabaseClient): Promise<{ rules: PayeeRule[]; unavailable: boolean }> {
  const result = await supabase.from("payee_rules").select("*").order("created_at");
  if (missingTable(result.error)) return { rules: [], unavailable: true };
  throwIf(result.error);
  return {
    unavailable: false,
    rules: ((result.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      pattern: asString(row.pattern),
      kind: (row.kind === "income" ? "income" : "expense") as CategoryKind,
      categoryId: row.category_id ? asString(row.category_id) : null,
      bucketId: row.bucket_id ? asString(row.bucket_id) : null,
    })),
  };
}

export async function savePayeeRuleRemote(supabase: SupabaseClient, input: PayeeRuleInput) {
  const userId = await requireUserId(supabase);
  const clean = normalizeRuleInput(input);
  const row = { pattern: clean.pattern, kind: clean.kind, category_id: clean.categoryId, bucket_id: clean.bucketId };
  const result = clean.id
    ? await supabase.from("payee_rules").update(row).eq("id", clean.id).eq("user_id", userId)
    : await supabase.from("payee_rules").insert({ ...row, user_id: userId });
  if (result.error && /duplicate|unique/i.test(result.error.message)) throw new Error("A rule for this payee text already exists.");
  throwIf(result.error);
}

export async function deletePayeeRuleRemote(supabase: SupabaseClient, ruleId: string) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("payee_rules").delete().eq("id", ruleId).eq("user_id", userId)).error);
}

export async function loadWorkspace(supabase: SupabaseClient): Promise<WorkspaceData> {
  const userId = await requireUserId(supabase);
  const profile = await supabase.from("profiles").select("user_id, currency, currency_locked").eq("user_id", userId).maybeSingle();
  throwIf(profile.error);
  if (!profile.data) {
    const inserted = await supabase.from("profiles").insert({ user_id: userId, currency: "PHP" });
    if (inserted.error && !inserted.error.message.toLowerCase().includes("duplicate")) throw new Error(inserted.error.message);
    const seeded = await supabase.from("categories").insert([
      ...SEEDED_CATEGORIES.map((name) => ({ user_id: userId, name, kind: "expense" })),
      ...SEEDED_INCOME_CATEGORIES.map((name) => ({ user_id: userId, name, kind: "income" })),
    ]);
    if (seeded.error && !seeded.error.message.toLowerCase().includes("duplicate")) throw new Error(seeded.error.message);
    const shareBuckets = await supabase.from("buckets").insert(SHARE_BUCKETS.map((share) => ({ user_id: userId, name: share.name })));
    if (shareBuckets.error && !shareBuckets.error.message.toLowerCase().includes("duplicate")) throw new Error(shareBuckets.error.message);
  }

  const [rules, [accounts, categories, paydays, buckets, settings, goals, transactions, splits, saved, bills, payments, plans]] =
    await Promise.all([loadPayeeRules(supabase), Promise.all([
      supabase.from("accounts").select("*").order("name"),
      supabase.from("categories").select("*").order("name"),
      supabase.from("payday_dates").select("payday_date").order("payday_date"),
      supabase.from("buckets").select("*").order("name"),
      supabase.from("bucket_period_settings").select("*"),
      supabase.from("savings_goals").select("*").order("name"),
      supabase.from("transactions").select("*").order("txn_date", { ascending: false }),
      supabase.from("transaction_splits").select("*"),
      supabase.from("saved_expenses").select("*").order("created_at", { ascending: false }),
      supabase.from("bills").select("*").order("name"),
      supabase.from("bill_payments").select("*"),
      supabase.from("payday_plans").select("*"),
    ])]);
  for (const result of [accounts, categories, paydays, buckets, settings, goals, transactions, splits, saved, bills, payments, plans]) {
    throwIf(result.error);
  }

  const profileRow = profile.data ?? { currency: "PHP", currency_locked: false };
  const storedCurrency = asString(profileRow.currency) || "PHP";
  const locked = Boolean(profileRow.currency_locked);
  const hasMoney =
    ((accounts.data ?? []) as Row[]).length +
      ((transactions.data ?? []) as Row[]).length +
      ((bills.data ?? []) as Row[]).length +
      ((settings.data ?? []) as Row[]).length +
      ((plans.data ?? []) as Row[]).length +
      ((goals.data ?? []) as Row[]).length >
    0;
  let currency = storedCurrency;
  if (!locked && storedCurrency === "USD" && !hasMoney) {
    const updated = await supabase.from("profiles").update({ currency: "PHP" }).eq("user_id", userId);
    if (!updated.error) currency = "PHP";
  }
  return {
    currency,
    paydays: ((paydays.data ?? []) as Row[]).map((row) => asString(row.payday_date)).filter(Boolean),
    accounts: ((accounts.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      name: asString(row.name),
      type: asString(row.type) as AccountType,
      openingBalance: asNumber(row.opening_balance),
      archived: Boolean(row.archived),
    })),
    categories: ((categories.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      name: asString(row.name),
      kind: (row.kind === "income" ? "income" : "expense") as CategoryKind,
      archived: Boolean(row.archived),
    })),
    buckets: ((buckets.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      name: asString(row.name),
      archived: Boolean(row.archived),
    })),
    bucketSettings: ((settings.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      bucketId: asString(row.bucket_id),
      periodStart: asString(row.period_start),
      limitAmount: asNumber(row.limit_amount),
      rolloverEnabled: Boolean(row.rollover_enabled),
    })),
    goals: ((goals.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      name: asString(row.name),
      targetAmount: asNumber(row.target_amount),
      savedAmount: asNumber(row.saved_amount),
      targetDate: row.target_date ? asString(row.target_date) : null,
    })),
    transactions: ((transactions.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      type: asString(row.type) as WorkspaceData["transactions"][number]["type"],
      amount: asNumber(row.amount),
      date: asString(row.txn_date),
      accountId: asString(row.account_id),
      destinationAccountId: row.destination_account_id ? asString(row.destination_account_id) : null,
      categoryId: row.category_id ? asString(row.category_id) : null,
      bucketId: row.bucket_id ? asString(row.bucket_id) : null,
      payee: asString(row.payee),
      note: asString(row.note),
      savingsGoalId: row.savings_goal_id ? asString(row.savings_goal_id) : null,
      paydaySalary: row.payday_salary === true,
      createdAt: asString(row.created_at),
    })),
    splits: ((splits.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      transactionId: asString(row.transaction_id),
      categoryId: asString(row.category_id),
      bucketId: asString(row.bucket_id),
      amount: asNumber(row.amount),
    })),
    savedExpenses: ((saved.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      amount: asNumber(row.amount),
      accountId: asString(row.account_id),
      categoryId: asString(row.category_id),
      bucketId: asString(row.bucket_id),
      payee: asString(row.payee),
    })),
    bills: ((bills.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      name: asString(row.name),
      expectedAmount: asNumber(row.expected_amount),
      firstDueDate: asString(row.first_due_date),
      unit: (asString(row.interval_unit) || "once") as BillUnit,
      every: asNumber(row.interval_count) || 1,
      endAfter: row.end_after === null || row.end_after === undefined ? null : asNumber(row.end_after),
      endDate: row.end_date ? asString(row.end_date) : null,
      accountId: row.account_id ? asString(row.account_id) : null,
      categoryId: row.category_id ? asString(row.category_id) : null,
      bucketId: row.bucket_id ? asString(row.bucket_id) : null,
      principal: row.principal === null || row.principal === undefined ? null : asNumber(row.principal),
    })),
    billPayments: ((payments.data ?? []) as Row[]).map((row) => ({
      id: asString(row.id),
      billId: asString(row.bill_id),
      occurrenceDate: asString(row.occurrence_date),
      status: (row.status === "skipped" || row.status === "settled" ? row.status : "paid") as BillPaymentStatus,
      transactionId: row.transaction_id ? asString(row.transaction_id) : null,
      periodStart: row.period_start ? asString(row.period_start) : null,
    })),
    plans: ((plans.data ?? []) as Row[]).map((row) => ({
      periodStart: asString(row.period_start),
      plannedTakeHome: asNumber(row.planned_take_home),
    })),
    payeeRules: rules.rules,
    ...(rules.unavailable ? { payeeRulesUnavailable: true } : {}),
  };
}

function moneyString(amount: number): string {
  return amount.toFixed(2);
}

export async function saveMonthPaydaysRemote(supabase: SupabaseClient, year: number, month: number, dates: string[]) {
  const userId = await requireUserId(supabase);
  const existing = await supabase.from("payday_dates").select("id, payday_date").eq("user_id", userId);
  throwIf(existing.error);
  const monthPrefix = `${year}-${String(month).padStart(2, "0")}-`;
  const stale = ((existing.data ?? []) as Row[]).filter((row) => asString(row.payday_date).startsWith(monthPrefix));
  if (stale.length > 0) {
    throwIf((await supabase.from("payday_dates").delete().in("id", stale.map((row) => asString(row.id)))).error);
  }
  if (dates.length > 0) {
    throwIf((await supabase.from("payday_dates").insert(dates.map((payday_date) => ({ user_id: userId, payday_date })))).error);
  }
}

export async function saveAccountRemote(
  supabase: SupabaseClient,
  input: { id?: string; name: string; type: AccountType; openingBalance: number },
) {
  const userId = await requireUserId(supabase);
  const row = { name: input.name.trim(), type: input.type, opening_balance: input.openingBalance };
  if (input.id) {
    throwIf((await supabase.from("accounts").update(row).eq("id", input.id).eq("user_id", userId)).error);
  } else {
    throwIf((await supabase.from("accounts").insert({ ...row, user_id: userId })).error);
  }
}

export async function archiveAccountRemote(supabase: SupabaseClient, accountId: string) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("accounts").update({ archived: true }).eq("id", accountId).eq("user_id", userId)).error);
}

export async function saveCategoryRemote(supabase: SupabaseClient, name: string, kind: CategoryKind) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("categories").insert({ user_id: userId, name: name.trim(), kind })).error);
}

export async function archiveCategoryRemote(supabase: SupabaseClient, categoryId: string) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("categories").update({ archived: true }).eq("id", categoryId).eq("user_id", userId)).error);
}

export async function setCurrencyRemote(supabase: SupabaseClient, currency: string) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("profiles").update({ currency }).eq("user_id", userId)).error);
}

export async function saveBucketRemote(supabase: SupabaseClient, name: string) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("buckets").insert({ user_id: userId, name: name.trim() })).error);
}

export async function saveBucketPeriodRemote(
  supabase: SupabaseClient,
  input: { bucketId: string; periodStart: string; limitAmount: number; rolloverEnabled: boolean },
) {
  const userId = await requireUserId(supabase);
  throwIf(
    (
      await supabase.from("bucket_period_settings").upsert(
        {
          user_id: userId,
          bucket_id: input.bucketId,
          period_start: input.periodStart,
          limit_amount: input.limitAmount,
          rollover_enabled: input.rolloverEnabled,
        },
        { onConflict: "bucket_id,period_start" },
      )
    ).error,
  );
}

export async function savePlanRemote(supabase: SupabaseClient, plan: PaydayPlan) {
  const userId = await requireUserId(supabase);
  const limits = shareLimits(plan.plannedTakeHome);
  if (!limits) throw new Error("Enter a planned take-home greater than zero.");
  throwIf(
    (
      await supabase.from("payday_plans").upsert(
        {
          user_id: userId,
          period_start: plan.periodStart,
          planned_take_home: plan.plannedTakeHome,
        },
        { onConflict: "user_id,period_start" },
      )
    ).error,
  );
  const existingBuckets = await supabase.from("buckets").select("id, name, archived").eq("user_id", userId);
  throwIf(existingBuckets.error);
  const rows = (existingBuckets.data ?? []) as Row[];
  for (const share of limits) {
    let bucket = rows.find((row) => row.archived !== true && asString(row.name).toLowerCase() === share.name.toLowerCase());
    if (!bucket) {
      const inserted = await supabase.from("buckets").insert({ user_id: userId, name: share.name }).select("id, name, archived").single();
      throwIf(inserted.error);
      bucket = inserted.data as Row;
      rows.push(bucket);
    }
    const bucketId = asString(bucket.id);
    const setting = await supabase.from("bucket_period_settings").select("id").eq("user_id", userId).eq("bucket_id", bucketId).eq("period_start", plan.periodStart).maybeSingle();
    throwIf(setting.error);
    if (setting.data) {
      throwIf((await supabase.from("bucket_period_settings").update({ limit_amount: share.amount }).eq("id", asString((setting.data as Row).id)).eq("user_id", userId)).error);
    } else {
      throwIf(
        (
          await supabase.from("bucket_period_settings").insert({
            user_id: userId,
            bucket_id: bucketId,
            period_start: plan.periodStart,
            limit_amount: share.amount,
            rollover_enabled: false,
          })
        ).error,
      );
    }
  }
}

export async function saveGoalRemote(
  supabase: SupabaseClient,
  input: { id?: string; name: string; targetAmount: number; savedAmount: number; targetDate: string | null },
) {
  const userId = await requireUserId(supabase);
  const row = {
    name: input.name.trim(),
    target_amount: input.targetAmount,
    saved_amount: input.savedAmount,
    target_date: input.targetDate,
  };
  if (input.id) throwIf((await supabase.from("savings_goals").update(row).eq("id", input.id).eq("user_id", userId)).error);
  else throwIf((await supabase.from("savings_goals").insert({ ...row, user_id: userId })).error);
}

function ledgerPayload(input: TransactionInput, existingId?: string) {
  const splits = input.splits ?? [];
  return {
    id: existingId ?? null,
    type: input.type,
    amount: moneyString(input.amount),
    date: input.date,
    account_id: input.accountId,
    destination_account_id: input.destinationAccountId ?? null,
    category_id: input.categoryId ?? null,
    bucket_id: input.bucketId ?? null,
    payee: input.payee ?? "",
    note: input.note ?? "",
    savings_goal_id: input.savingsContribution ? input.savingsGoalId ?? null : null,
    pin: Boolean(input.pin),
    splits: splits.map((split) => ({
      category_id: split.categoryId,
      bucket_id: split.bucketId,
      amount: moneyString(split.amount),
    })),
  };
}

export async function saveTransactionRemote(supabase: SupabaseClient, input: TransactionInput, existingId: string | undefined, paydays: string[]) {
  const userId = await requireUserId(supabase);
  const saved = await supabase.rpc("save_ledger_entry", { payload: ledgerPayload(input, existingId) });
  throwIf(saved.error);
  const entryId = existingId ?? asString(saved.data);
  const period = input.type === "income" ? periodContaining(paydays, input.date) : null;
  const mark = Boolean(input.paydaySalary) && input.type === "income" && period !== null;
  if (mark && period) {
    throwIf(
      (
        await supabase
          .from("transactions")
          .update({ payday_salary: false })
          .eq("user_id", userId)
          .eq("type", "income")
          .gte("txn_date", period.start)
          .lte("txn_date", period.end)
          .neq("id", entryId)
      ).error,
    );
  }
  if (entryId) {
    throwIf((await supabase.from("transactions").update({ payday_salary: mark }).eq("id", entryId).eq("user_id", userId)).error);
  }
}

export async function deleteTransactionRemote(supabase: SupabaseClient, transactionId: string) {
  await requireUserId(supabase);
  throwIf((await supabase.rpc("delete_ledger_entry", { entry_id: transactionId })).error);
}

export async function deleteSavedExpenseRemote(supabase: SupabaseClient, savedId: string) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("saved_expenses").delete().eq("id", savedId).eq("user_id", userId)).error);
}

export async function saveBillRemote(supabase: SupabaseClient, input: BillInput) {
  const userId = await requireUserId(supabase);
  const schedule = normalizeSchedule(input);
  const row = {
    name: input.name.trim(),
    expected_amount: moneyString(input.expectedAmount),
    first_due_date: schedule.firstDueDate,
    interval_unit: schedule.unit,
    interval_count: schedule.every,
    end_after: schedule.endAfter,
    end_date: schedule.endDate,
    account_id: input.accountId || null,
    category_id: input.categoryId || null,
    bucket_id: input.bucketId || null,
    principal: input.principal ? moneyString(input.principal) : null,
  };
  if (input.id) throwIf((await supabase.from("bills").update(row).eq("id", input.id).eq("user_id", userId)).error);
  else throwIf((await supabase.from("bills").insert({ ...row, user_id: userId })).error);
}

export async function deleteBillRemote(supabase: SupabaseClient, billId: string) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("bills").delete().eq("id", billId).eq("user_id", userId)).error);
}

export async function linkBillPaymentRemote(
  supabase: SupabaseClient,
  input: { billId: string; occurrenceDate: string; transactionId: string; periodStart: string },
) {
  const userId = await requireUserId(supabase);
  throwIf(
    (
      await supabase.from("bill_payments").insert({
        user_id: userId,
        bill_id: input.billId,
        occurrence_date: input.occurrenceDate,
        status: "paid",
        transaction_id: input.transactionId,
        period_start: input.periodStart,
      })
    ).error,
  );
}

/** Creates the expense and the bill link in one database transaction (the pay_bill function). */
export async function payBillRemote(
  supabase: SupabaseClient,
  input: { billId: string; occurrenceDate: string; periodStart: string; expense: TransactionInput },
): Promise<string> {
  await requireUserId(supabase);
  const result = await supabase.rpc("pay_bill", {
    payload: {
      bill_id: input.billId,
      occurrence_date: input.occurrenceDate,
      period_start: input.periodStart,
      entry: { ...ledgerPayload({ ...input.expense, pin: false }), id: null },
    },
  });
  throwIf(result.error);
  return asString(result.data);
}

export async function skipBillOccurrenceRemote(supabase: SupabaseClient, input: { billId: string; occurrenceDate: string }) {
  await closeOccurrenceRemote(supabase, input, "skipped");
}

export async function settleBillOccurrenceRemote(supabase: SupabaseClient, input: { billId: string; occurrenceDate: string }) {
  await closeOccurrenceRemote(supabase, input, "settled");
}

async function closeOccurrenceRemote(supabase: SupabaseClient, input: { billId: string; occurrenceDate: string }, status: "skipped" | "settled") {
  const userId = await requireUserId(supabase);
  throwIf(
    (
      await supabase.from("bill_payments").insert({
        user_id: userId,
        bill_id: input.billId,
        occurrence_date: input.occurrenceDate,
        status,
        transaction_id: null,
        period_start: null,
      })
    ).error,
  );
}

export async function removeBillPaymentRemote(supabase: SupabaseClient, paymentId: string) {
  const userId = await requireUserId(supabase);
  throwIf((await supabase.from("bill_payments").delete().eq("id", paymentId).eq("user_id", userId)).error);
}

function matchName(items: { id: string; name: string; archived: boolean }[], name: string, label: string) {
  const matches = items.filter((item) => !item.archived && item.name.trim().toLowerCase() === name.trim().toLowerCase());
  if (matches.length !== 1) throw new Error(`${label} "${name}" does not exist`);
  return matches[0].id;
}

export async function importRowsRemote(supabase: SupabaseClient, data: WorkspaceData, rows: ParsedRow[]) {
  await requireUserId(supabase);
  const payload = rows.map((row) => ({
    type: row.type,
    amount: moneyString(row.amount),
    date: row.date,
    account_id: matchName(data.accounts, row.account, "Account"),
    destination_account_id: row.destinationAccount ? matchName(data.accounts, row.destinationAccount, "Destination account") : null,
    category_id: row.category
      ? matchName(data.categories.filter((category) => category.kind === categoryKindFor(row.type)), row.category, row.type === "income" ? "Income category" : "Expense category")
      : null,
    bucket_id: row.budgetBucket ? matchName(data.buckets, row.budgetBucket, "Budget bucket") : null,
    payee: row.payee,
    note: row.note,
    pin: false,
    splits: [],
  }));
  throwIf((await supabase.rpc("import_ledger_entries", { rows: payload })).error);
}

/** Sends a planned restore (fresh ids, see planRestore) to the restore_backup function, which writes it in one transaction. */
export async function restoreBackupRemote(supabase: SupabaseClient, inserts: WorkspaceData) {
  const money = (value: number) => moneyString(value);
  const payload = {
    currency: inserts.currency,
    paydays: inserts.paydays,
    accounts: inserts.accounts.map((row) => ({ id: row.id, name: row.name, type: row.type, opening_balance: money(row.openingBalance), archived: row.archived })),
    categories: inserts.categories.map((row) => ({ id: row.id, name: row.name, kind: row.kind, archived: row.archived })),
    buckets: inserts.buckets.map((row) => ({ id: row.id, name: row.name, archived: row.archived })),
    savings_goals: inserts.goals.map((row) => ({
      id: row.id,
      name: row.name,
      target_amount: money(row.targetAmount),
      saved_amount: money(row.savedAmount),
      target_date: row.targetDate,
    })),
    bucket_period_settings: inserts.bucketSettings.map((row) => ({
      id: row.id,
      bucket_id: row.bucketId,
      period_start: row.periodStart,
      limit_amount: money(row.limitAmount),
      rollover_enabled: row.rolloverEnabled,
    })),
    transactions: inserts.transactions.map((row) => ({
      id: row.id,
      type: row.type,
      amount: money(row.amount),
      txn_date: row.date,
      account_id: row.accountId,
      destination_account_id: row.destinationAccountId,
      category_id: row.categoryId,
      bucket_id: row.bucketId,
      payee: row.payee,
      note: row.note,
      savings_goal_id: row.savingsGoalId,
      payday_salary: row.paydaySalary,
      created_at: row.createdAt || null,
    })),
    transaction_splits: inserts.splits.map((row) => ({
      id: row.id,
      transaction_id: row.transactionId,
      category_id: row.categoryId,
      bucket_id: row.bucketId,
      amount: money(row.amount),
    })),
    saved_expenses: inserts.savedExpenses.map((row) => ({
      id: row.id,
      amount: money(row.amount),
      account_id: row.accountId,
      category_id: row.categoryId,
      bucket_id: row.bucketId,
      payee: row.payee,
    })),
    bills: inserts.bills.map((row) => ({
      id: row.id,
      name: row.name,
      expected_amount: money(row.expectedAmount),
      first_due_date: row.firstDueDate,
      interval_unit: row.unit,
      interval_count: row.every,
      end_after: row.endAfter,
      end_date: row.endDate,
      account_id: row.accountId,
      category_id: row.categoryId,
      bucket_id: row.bucketId,
      principal: row.principal === null ? null : money(row.principal),
    })),
    bill_payments: inserts.billPayments.map((row) => ({
      id: row.id,
      bill_id: row.billId,
      occurrence_date: row.occurrenceDate,
      status: row.status,
      transaction_id: row.transactionId,
      period_start: row.periodStart,
    })),
    payday_plans: inserts.plans.map((row) => ({ period_start: row.periodStart, planned_take_home: money(row.plannedTakeHome) })),
  };
  throwIf((await supabase.rpc("restore_backup", { payload })).error);
  // Payee rules are not part of the restore function; added after it, when the table exists.
  const rules = inserts.payeeRules ?? [];
  if (rules.length > 0) {
    const userId = await requireUserId(supabase);
    const result = await supabase.from("payee_rules").insert(
      rules.map((rule) => ({ id: rule.id, user_id: userId, pattern: rule.pattern, kind: rule.kind, category_id: rule.categoryId, bucket_id: rule.bucketId })),
    );
    if (!missingTable(result.error)) throwIf(result.error);
  }
}

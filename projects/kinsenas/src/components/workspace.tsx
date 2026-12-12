"use client";

import { planRestore, type Backup } from "@/lib/domain/backup";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isValidISODate, todayISO } from "@/lib/domain/dates";
import type { ParsedRow } from "@/lib/domain/csv";
import {
  archiveAccount as archiveAccountLocal,
  archiveCategory as archiveCategoryLocal,
  deleteBill as deleteBillLocal,
  deleteSavedExpense as deleteSavedLocal,
  deleteTransaction as deleteTransactionLocal,
  importParsedRows,
  linkBillPayment as linkBillLocal,
  payBill as payBillLocal,
  removeBillPayment as removeBillPaymentLocal,
  saveAccount as saveAccountLocal,
  saveBill as saveBillLocal,
  saveBucket as saveBucketLocal,
  saveBucketPeriod as saveBucketPeriodLocal,
  saveCategory as saveCategoryLocal,
  saveGoal as saveGoalLocal,
  savePlan as savePlanLocal,
  saveMonthPaydays as saveMonthPaydaysLocal,
  saveTransaction as saveTransactionLocal,
  setCurrency as setCurrencyLocal,
  settleBillOccurrence as settleBillOccurrenceLocal,
  skipBillOccurrence as skipBillOccurrenceLocal,
  type BillInput,
  type TransactionInput,
} from "@/lib/domain/mutate";
import { resolveSelectedPeriod } from "@/lib/domain/periods";
import { deletePayeeRule as deletePayeeRuleLocal, savePayeeRule as savePayeeRuleLocal, type PayeeRuleInput } from "@/lib/domain/payee-rules";
import { buildEmptySample, buildFilledSample } from "@/lib/domain/sample";
import type { AccountType, CategoryKind, PaydayPlan, Period, WorkspaceData } from "@/lib/domain/types";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import {
  archiveAccountRemote,
  archiveCategoryRemote,
  deleteBillRemote,
  deleteSavedExpenseRemote,
  deletePayeeRuleRemote,
  savePayeeRuleRemote,
  deleteTransactionRemote,
  importRowsRemote,
  linkBillPaymentRemote,
  loadWorkspace,
  payBillRemote,
  removeBillPaymentRemote,
  saveAccountRemote,
  saveBillRemote,
  saveBucketPeriodRemote,
  saveBucketRemote,
  saveCategoryRemote,
  saveGoalRemote,
  savePlanRemote,
  saveMonthPaydaysRemote,
  saveTransactionRemote,
  setCurrencyRemote,
  restoreBackupRemote,
  settleBillOccurrenceRemote,
  skipBillOccurrenceRemote,
} from "@/lib/supabase/repository";

const SAMPLE_KEY = "kinsenas-sample";

export function authErrorMessage(error: { message: string; status?: number; code?: string }): string {
  const text = `${error.code ?? ""} ${error.message}`.toLowerCase();
  if (error.status === 429 || text.includes("rate limit") || text.includes("over_email_send_rate_limit")) {
    return "Too many emails sent. Wait a few minutes, then try again.";
  }
  if (text.includes("email not confirmed") || text.includes("email_not_confirmed")) {
    return "Confirm your email first. Use Resend confirmation below.";
  }
  if (text.includes("expired") || text.includes("otp")) {
    return "That link expired. Resend a new one below.";
  }
  if (text.includes("already registered") || text.includes("user_already_exists")) {
    return "This email already has an account. Sign in or reset the password.";
  }
  return error.message;
}
const PERIOD_KEY = "kinsenas-period";

export type DialogRequest =
  | { kind: "expense"; scan?: boolean; file?: File }
  | { kind: "income" }
  | { kind: "transfer" }
  | { kind: "account" }
  | { kind: "schedule"; year?: number; month?: number }
  | { kind: "limit" }
  | { kind: "import"; files?: File[] }
  | { kind: "shared"; files: File[] }
  | { kind: "bill"; id?: string }
  | { kind: "transaction"; id: string }
  | { kind: "goal"; id?: string }
  | { kind: "link-bill"; billId: string; occurrenceDate: string };

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

type WorkspaceValue = {
  mode: "loading" | "signed-out" | "sample" | "user";
  email: string | null;
  bootError: string | null;
  data: WorkspaceData | null;
  error: string | null;
  period: Period | null;
  dialog: DialogRequest | null;
  openDialog: (dialog: DialogRequest) => void;
  closeDialog: () => void;
  retry: () => void;
  enterSample: (variant: "filled" | "empty") => void;
  exitSample: () => void;
  signIn: (email: string, password: string) => Promise<ActionResult>;
  signUp: (email: string, password: string) => Promise<ActionResult & { needsConfirmation?: boolean }>;
  requestPasswordReset: (email: string) => Promise<ActionResult>;
  resendConfirmation: (email: string) => Promise<ActionResult>;
  updatePassword: (password: string) => Promise<ActionResult>;
  signOut: () => Promise<void>;
  setPeriodStart: (iso: string) => void;
  saveMonthPaydays: (year: number, month: number, dates: string[]) => Promise<ActionResult>;
  saveAccount: (input: { id?: string; name: string; type: AccountType; openingBalance: number }) => Promise<ActionResult>;
  archiveAccount: (id: string) => Promise<ActionResult>;
  saveCategory: (name: string, kind: CategoryKind) => Promise<ActionResult>;
  archiveCategory: (id: string) => Promise<ActionResult>;
  setCurrency: (currency: string) => Promise<ActionResult>;
  saveBucket: (name: string) => Promise<ActionResult>;
  saveBucketPeriod: (input: {
    bucketId: string;
    periodStart: string;
    limitAmount: number;
    rolloverEnabled: boolean;
  }) => Promise<ActionResult>;
  saveNamedLimit: (input: {
    bucketId?: string;
    name?: string;
    periodStart: string;
    limitAmount: number;
    rolloverEnabled: boolean;
  }) => Promise<ActionResult>;
  savePlan: (plan: PaydayPlan) => Promise<ActionResult>;
  saveGoal: (input: {
    id?: string;
    name: string;
    targetAmount: number;
    savedAmount: number;
    targetDate: string | null;
  }) => Promise<ActionResult>;
  saveTransaction: (input: TransactionInput, existingId?: string) => Promise<ActionResult>;
  deleteTransaction: (id: string) => Promise<ActionResult>;
  deleteSavedExpense: (id: string) => Promise<ActionResult>;
  savePayeeRule: (input: PayeeRuleInput) => Promise<ActionResult>;
  deletePayeeRule: (id: string) => Promise<ActionResult>;
  saveBill: (input: BillInput) => Promise<ActionResult>;
  deleteBill: (id: string) => Promise<ActionResult>;
  linkBillPayment: (input: { billId: string; occurrenceDate: string; transactionId: string; periodStart: string }) => Promise<ActionResult>;
  payBill: (input: { billId: string; occurrenceDate: string; periodStart: string; expense: TransactionInput }) => Promise<ActionResult>;
  skipBillOccurrence: (input: { billId: string; occurrenceDate: string }) => Promise<ActionResult>;
  settleBillOccurrence: (input: { billId: string; occurrenceDate: string }) => Promise<ActionResult>;
  removeBillPayment: (id: string) => Promise<ActionResult>;
  restoreBackup: (backup: Backup) => Promise<ActionResult>;
  importRows: (rows: ParsedRow[]) => Promise<ActionResult>;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Workspace is unavailable.");
  return value;
}

function readSample(): WorkspaceData | null {
  const raw = sessionStorage.getItem(SAMPLE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WorkspaceData;
  } catch {
    sessionStorage.removeItem(SAMPLE_KEY);
    return null;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [mode, setMode] = useState<WorkspaceValue["mode"]>("loading");
  const [email, setEmail] = useState<string | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [periodStart, setPeriodStartState] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const dataRef = useRef<WorkspaceData | null>(null);
  dataRef.current = data;

  const applyData = useCallback((next: WorkspaceData) => {
    dataRef.current = next;
    setData(next);
    if (sessionStorage.getItem(SAMPLE_KEY)) sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(next));
  }, []);

  const reloadUser = useCallback(async () => {
    const supabase = createBrowserSupabase();
    if (!supabase) throw new Error("Supabase is not configured.");
    const loaded = await loadWorkspace(supabase);
    const user = await supabase.auth.getUser();
    setEmail(user.data.user?.email ?? null);
    setMode("user");
    setError(null);
    dataRef.current = loaded;
    setData(loaded);
    sessionStorage.removeItem(SAMPLE_KEY);
  }, []);

  useEffect(() => {
    const storedPeriod = sessionStorage.getItem(PERIOD_KEY);
    if (storedPeriod && isValidISODate(storedPeriod)) setPeriodStartState(storedPeriod);
    let cancel = false;
    async function boot() {
      try {
        const supabase = createBrowserSupabase();
        if (supabase) {
          const auth = await supabase.auth.getUser();
          if (auth.data.user) {
            const loaded = await loadWorkspace(supabase);
            if (cancel) return;
            sessionStorage.removeItem(SAMPLE_KEY);
            setEmail(auth.data.user.email ?? null);
            setMode("user");
            dataRef.current = loaded;
            setData(loaded);
            return;
          }
        }
      } catch (caught) {
        if (!cancel) setBootError(caught instanceof Error ? caught.message : "Could not reach Supabase.");
      }
      if (cancel) return;
      const sample = readSample();
      if (sample) {
        setMode("sample");
        dataRef.current = sample;
        setData(sample);
      } else {
        setMode("signed-out");
      }
    }
    void boot();
    return () => {
      cancel = true;
    };
  }, []);

  const commit = useCallback(
    async (local: (current: WorkspaceData) => { ok: true; data: WorkspaceData } | { ok: false; error: string; data: WorkspaceData }, remote: () => Promise<void>): Promise<ActionResult> => {
      const current = dataRef.current;
      if (!current) return { ok: false, error: "Workspace is still loading." };
      if (mode === "sample") {
        const result = local(current);
        if (!result.ok) return { ok: false, error: result.error };
        applyData(result.data);
        return { ok: true };
      }
      try {
        await remote();
        await reloadUser();
        return { ok: true };
      } catch (caught) {
        return { ok: false, error: caught instanceof Error ? caught.message : "Could not save." };
      }
    },
    [applyData, mode, reloadUser],
  );

  const period = useMemo(() => {
    if (!data) return null;
    return resolveSelectedPeriod(data.paydays, todayISO(), periodStart);
  }, [data, periodStart]);

  const value = useMemo<WorkspaceValue>(() => {
    const supabase = () => {
      const client = createBrowserSupabase();
      if (!client) throw new Error("Supabase is not configured.");
      return client;
    };
    return {
      mode,
      email,
      bootError,
      data,
      error,
      period,
      dialog,
      openDialog: setDialog,
      closeDialog: () => setDialog(null),
      retry: () => {
        setError(null);
        void reloadUser().catch((caught: unknown) => {
          setError(caught instanceof Error ? caught.message : "Could not load your workspace.");
        });
      },
      enterSample: (variant) => {
        const next = variant === "filled" ? buildFilledSample() : buildEmptySample();
        sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(next));
        dataRef.current = next;
        setData(next);
        setMode("sample");
        setError(null);
        setEmail(null);
        router.push("/overview");
      },
      exitSample: () => {
        sessionStorage.removeItem(SAMPLE_KEY);
        dataRef.current = null;
        setData(null);
        setMode("signed-out");
        router.push("/");
      },
      signIn: async (emailAddress, password) => {
        const client = createBrowserSupabase();
        if (!client) return { ok: false, error: "Add your Supabase URL and anon key before signing in. Sample workspaces still work." };
        const result = await client.auth.signInWithPassword({ email: emailAddress, password });
        if (result.error) return { ok: false, error: authErrorMessage(result.error) };
        try {
          await reloadUser();
          router.push("/overview");
          return { ok: true };
        } catch (caught) {
          return { ok: false, error: caught instanceof Error ? caught.message : "Could not load your workspace." };
        }
      },
      signUp: async (emailAddress, password) => {
        const client = createBrowserSupabase();
        if (!client) return { ok: false, error: "Add your Supabase URL and anon key before creating an account." };
        const origin = window.location.origin;
        const result = await client.auth.signUp({
          email: emailAddress,
          password,
          options: { emailRedirectTo: `${origin}/auth/callback?next=/overview` },
        });
        if (result.error) return { ok: false, error: authErrorMessage(result.error) };
        if (result.data.user && result.data.user.identities?.length === 0) {
          return { ok: false, error: "This email already has an account. Sign in or reset the password." };
        }
        if (!result.data.session) return { ok: true, needsConfirmation: true };
        await reloadUser();
        router.push("/overview");
        return { ok: true };
      },
      requestPasswordReset: async (emailAddress) => {
        const client = createBrowserSupabase();
        if (!client) return { ok: false, error: "Add your Supabase URL and anon key before resetting a password." };
        const result = await client.auth.resetPasswordForEmail(emailAddress, {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset`,
        });
        if (result.error) return { ok: false, error: authErrorMessage(result.error) };
        return { ok: true };
      },
      resendConfirmation: async (emailAddress) => {
        const client = createBrowserSupabase();
        if (!client) return { ok: false, error: "Add your Supabase URL and anon key before resending." };
        const result = await client.auth.resend({
          type: "signup",
          email: emailAddress,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/overview` },
        });
        if (result.error) return { ok: false, error: authErrorMessage(result.error) };
        return { ok: true };
      },
      updatePassword: async (password) => {
        const client = createBrowserSupabase();
        if (!client) return { ok: false, error: "Supabase is not configured." };
        const result = await client.auth.updateUser({ password });
        if (result.error) return { ok: false, error: result.error.message };
        return { ok: true };
      },
      signOut: async () => {
        const client = createBrowserSupabase();
        if (client) await client.auth.signOut();
        dataRef.current = null;
        setData(null);
        setEmail(null);
        setMode("signed-out");
        router.push("/");
      },
      setPeriodStart: (iso) => {
        setPeriodStartState(iso);
        sessionStorage.setItem(PERIOD_KEY, iso);
      },
      saveMonthPaydays: (year, month, dates) =>
        commit((current) => saveMonthPaydaysLocal(current, year, month, dates), async () => saveMonthPaydaysRemote(supabase(), year, month, dates)),
      saveAccount: (input) => commit((current) => saveAccountLocal(current, input), async () => saveAccountRemote(supabase(), input)),
      archiveAccount: (id) => commit((current) => archiveAccountLocal(current, id), async () => archiveAccountRemote(supabase(), id)),
      saveCategory: (name, kind) => commit((current) => saveCategoryLocal(current, name, kind), async () => saveCategoryRemote(supabase(), name, kind)),
      archiveCategory: (id) => commit((current) => archiveCategoryLocal(current, id), async () => archiveCategoryRemote(supabase(), id)),
      setCurrency: (currency) => commit((current) => setCurrencyLocal(current, currency), async () => setCurrencyRemote(supabase(), currency)),
      saveBucket: (name) => commit((current) => saveBucketLocal(current, name), async () => saveBucketRemote(supabase(), name)),
      saveBucketPeriod: (input) =>
        commit((current) => saveBucketPeriodLocal(current, input), async () => saveBucketPeriodRemote(supabase(), input)),
      savePlan: (plan) => commit((current) => savePlanLocal(current, plan), async () => savePlanRemote(supabase(), plan)),
      saveGoal: (input) => commit((current) => saveGoalLocal(current, input), async () => saveGoalRemote(supabase(), input)),
      saveTransaction: async (input, existingId) => {
        const before = new Set((dataRef.current?.transactions ?? []).map((item) => item.id));
        const result = await commit(
          (current) => saveTransactionLocal(current, input, existingId),
          async () => saveTransactionRemote(supabase(), input, existingId, dataRef.current?.paydays ?? []),
        );
        if (!result.ok) return result;
        const id = existingId ?? dataRef.current?.transactions.find((item) => !before.has(item.id))?.id;
        return { ok: true, id };
      },
      saveNamedLimit: (input) =>
        commit(
          (current) => {
            let next = current;
            let bucketId = input.bucketId ?? "";
            if (!bucketId) {
              const created = saveBucketLocal(next, input.name ?? "");
              if (!created.ok) return created;
              next = created.data;
              bucketId = next.buckets.find((bucket) => !bucket.archived && bucket.name.toLowerCase() === (input.name ?? "").trim().toLowerCase())?.id ?? "";
              if (!bucketId) return { ok: false, error: "Could not create the budget bucket.", data: current };
            }
            return saveBucketPeriodLocal(next, {
              bucketId,
              periodStart: input.periodStart,
              limitAmount: input.limitAmount,
              rolloverEnabled: input.rolloverEnabled,
            });
          },
          async () => {
            const client = supabase();
            let bucketId = input.bucketId ?? "";
            if (!bucketId) {
              await saveBucketRemote(client, input.name ?? "");
              const loaded = await loadWorkspace(client);
              bucketId = loaded.buckets.find((bucket) => !bucket.archived && bucket.name.toLowerCase() === (input.name ?? "").trim().toLowerCase())?.id ?? "";
              if (!bucketId) throw new Error("Could not create the budget bucket.");
            }
            await saveBucketPeriodRemote(client, {
              bucketId,
              periodStart: input.periodStart,
              limitAmount: input.limitAmount,
              rolloverEnabled: input.rolloverEnabled,
            });
          },
        ),
      deleteTransaction: (id) => commit((current) => deleteTransactionLocal(current, id), async () => deleteTransactionRemote(supabase(), id)),
      deleteSavedExpense: (id) => commit((current) => deleteSavedLocal(current, id), async () => deleteSavedExpenseRemote(supabase(), id)),
      savePayeeRule: (input) =>
        commit(
          (current) => savePayeeRuleLocal(current, input),
          async () => {
            // The same checks as sample mode, before the database is asked.
            const checked = savePayeeRuleLocal(dataRef.current!, input);
            if (!checked.ok) throw new Error(checked.error);
            await savePayeeRuleRemote(supabase(), input);
          },
        ),
      deletePayeeRule: (id) => commit((current) => deletePayeeRuleLocal(current, id), async () => deletePayeeRuleRemote(supabase(), id)),
      saveBill: (input) => commit((current) => saveBillLocal(current, input), async () => saveBillRemote(supabase(), input)),
      deleteBill: (id) => commit((current) => deleteBillLocal(current, id), async () => deleteBillRemote(supabase(), id)),
      linkBillPayment: (input) => commit((current) => linkBillLocal(current, input), async () => linkBillPaymentRemote(supabase(), input)),
      payBill: (input) => commit((current) => payBillLocal(current, input), async () => { await payBillRemote(supabase(), input); }),
      skipBillOccurrence: (input) =>
        commit((current) => skipBillOccurrenceLocal(current, input), async () => skipBillOccurrenceRemote(supabase(), input)),
      settleBillOccurrence: (input) =>
        commit((current) => settleBillOccurrenceLocal(current, input), async () => settleBillOccurrenceRemote(supabase(), input)),
      removeBillPayment: (id) => commit((current) => removeBillPaymentLocal(current, id), async () => removeBillPaymentRemote(supabase(), id)),
      restoreBackup: (backup) =>
        commit(
          (current) => {
            const plan = planRestore(current, backup, () => crypto.randomUUID());
            return plan.ok ? { ok: true, data: plan.data } : { ok: false, error: plan.error, data: current };
          },
          async () => {
            const plan = planRestore(dataRef.current!, backup, () => crypto.randomUUID());
            if (!plan.ok) throw new Error(plan.error);
            await restoreBackupRemote(supabase(), plan.inserts);
          },
        ),
      importRows: (rows) => commit((current) => importParsedRows(current, rows), async () => importRowsRemote(supabase(), dataRef.current!, rows)),
    };
  }, [bootError, commit, data, dialog, email, error, mode, period, reloadUser, router]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

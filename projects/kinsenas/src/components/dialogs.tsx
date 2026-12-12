"use client";

import { CalendarDays, ChevronLeft, ChevronRight, Pin, PinOff, SkipForward, Trash2, Undo2, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { addMonths, diffDays, formatDisplayDate, formatISODate, formatMonthYear, isValidISODate, lastDayOfMonth, parseISODate, todayISO } from "@/lib/domain/dates";
import { parseCsvImport, sampleCsvTemplate, type ParsedRow } from "@/lib/domain/csv";
import { activeAccounts } from "@/lib/domain/ledger";
import { paydaysInMonth, paydayWorkspaceState, periodContaining } from "@/lib/domain/periods";
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_LABELS,
  BILL_MAX_EVERY,
  BILL_MAX_PAYMENTS,
  BILL_UNIT_LABELS,
  CURRENCIES,
  type AccountType,
  type BillUnit,
  type Category,
  type CategoryKind,
  type TxType,
} from "@/lib/domain/types";
import { describeSchedule, finalOccurrence, nextOccurrences, occurrenceInfo, scheduleError } from "@/lib/domain/bills";
import { formatMoney, parseMoneyInput, roundMoney } from "@/lib/domain/money";
import { canSaveTransaction, leftToAssign } from "@/lib/domain/validation";
import type { TransactionInput } from "@/lib/domain/mutate";
import { Button, Checkbox, Dialog, Field, Input, MoneyInput, Select, Switch, TextArea } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { normalizeText, payeeSuggestions } from "@/lib/domain/search";

function choices<T extends { id: string; archived: boolean }>(items: T[], current: string) {
  return items.filter((item) => !item.archived || item.id === current);
}

function categoriesOf(categories: Category[], kind: CategoryKind) {
  return categories.filter((category) => category.kind === kind);
}

export function DialogHost() {
  const { dialog } = useWorkspace();
  if (!dialog) return null;
  if (dialog.kind === "expense" || dialog.kind === "income" || dialog.kind === "transfer" || dialog.kind === "transaction") {
    const key = dialog.kind === "transaction" ? dialog.id : dialog.kind;
    return <TransactionDialog key={key} dialog={dialog} />;
  }
  if (dialog.kind === "schedule") return <ScheduleDialog />;
  if (dialog.kind === "account") return <AccountDialog />;
  if (dialog.kind === "limit") return <LimitDialog />;
  if (dialog.kind === "import") return <ImportDialog />;
  if (dialog.kind === "bill") return <BillDialog key={dialog.id ?? "new"} billId={dialog.id} />;
  if (dialog.kind === "goal") return <GoalDialog goalId={dialog.id} />;
  if (dialog.kind === "link-bill") return <LinkBillDialog billId={dialog.billId} occurrenceDate={dialog.occurrenceDate} />;
  return null;
}

type TransactionDialogRequest =
  | { kind: "expense" | "income" | "transfer" }
  | { kind: "transaction"; id: string };

function TransactionDialog({ dialog }: { dialog: TransactionDialogRequest }) {
  const workspace = useWorkspace();
  const data = workspace.data;
  const existing = dialog.kind === "transaction" ? data?.transactions.find((item) => item.id === dialog.id) : undefined;
  const existingSplits = existing ? data?.splits.filter((split) => split.transactionId === existing.id) ?? [] : [];
  const formId = useId();
  const [type, setType] = useState<TxType>(existing?.type ?? (dialog.kind === "transaction" ? "expense" : dialog.kind));
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [accountId, setAccountId] = useState(existing?.accountId ?? "");
  const [destinationAccountId, setDestinationAccountId] = useState(existing?.destinationAccountId ?? "");
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? "");
  const [bucketId, setBucketId] = useState(existing?.bucketId ?? "");
  const [payee, setPayee] = useState(existing?.payee ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [savingsContribution, setSavingsContribution] = useState(Boolean(existing?.savingsGoalId));
  const [savingsGoalId, setSavingsGoalId] = useState(existing?.savingsGoalId ?? "");
  const [split, setSplit] = useState(existingSplits.length > 0);
  const [lines, setLines] = useState(
    existingSplits.length > 0
      ? existingSplits.map((line) => ({ categoryId: line.categoryId, bucketId: line.bucketId, amount: String(line.amount) }))
      : [{ categoryId: "", bucketId: "", amount: "" }],
  );
  const [pin, setPin] = useState(false);
  const [paydaySalary, setPaydaySalary] = useState(Boolean(existing?.paydaySalary));
  // Fields the user chose by hand; a payee suggestion never overwrites them.
  const [touched, setTouched] = useState({ category: Boolean(existing), bucket: Boolean(existing) });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!data) return null;

  const parsedAmount = parseMoneyInput(amount) ?? 0;
  const categoryKind: CategoryKind = type === "income" ? "income" : "expense";
  const kindCategories = categoriesOf(data.categories, categoryKind);
  const salaryAvailable = periodContaining(data.paydays, date) !== null;
  const suggestions = type === "transfer" ? [] : payeeSuggestions(data, type, payee);

  function changePayee(value: string) {
    setPayee(value);
    if (type === "transfer") return;
    const match = payeeSuggestions(data!, type, value, 50).find((item) => normalizeText(item.payee) === normalizeText(value));
    if (!match) return;
    if (!touched.category && match.categoryId && data!.categories.some((item) => item.id === match.categoryId && item.kind === categoryKind)) {
      setCategoryId(match.categoryId);
    }
    if (type === "expense" && !touched.bucket && match.bucketId) setBucketId(match.bucketId);
  }

  function changeType(next: TxType) {
    setType(next);
    // A category belongs to income or to expenses; switching type clears one that no longer fits.
    const nextKind: CategoryKind = next === "income" ? "income" : "expense";
    const current = data?.categories.find((category) => category.id === categoryId);
    if (current && current.kind !== nextKind) setCategoryId("");
    if (next !== "transfer") {
      setSavingsContribution(false);
      setSavingsGoalId("");
    }
  }
  const draftSplits = split
    ? lines.map((line) => ({
        categoryId: line.categoryId || null,
        bucketId: line.bucketId || null,
        amount: parseMoneyInput(line.amount) ?? 0,
      }))
    : [];
  const draft = {
    type,
    amount: parsedAmount,
    date,
    accountId: accountId || null,
    destinationAccountId: type === "transfer" ? destinationAccountId || null : null,
    categoryId: type === "transfer" || split ? null : categoryId || null,
    bucketId: type === "expense" && !split ? bucketId || null : null,
    savingsContribution: type === "transfer" && savingsContribution,
    savingsGoalId: type === "transfer" && savingsContribution ? savingsGoalId || null : null,
    splits: draftSplits,
  };
  const check = canSaveTransaction(draft);
  const canTransfer = activeAccounts(data.accounts).length >= 2 || existing?.type === "transfer";
  const currency = data.currency;

  async function save() {
    const input: TransactionInput = {
      ...draft,
      payee,
      note,
      pin: type === "expense" && !split && pin,
      paydaySalary: type === "income" && paydaySalary && salaryAvailable,
    };
    const result = await workspace.saveTransaction(input, existing?.id);
    if (result.ok) workspace.closeDialog();
    else setMessage(result.error);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => { if (!open) workspace.closeDialog(); }}
      title={existing ? "Edit transaction" : type === "income" ? "Add income" : type === "transfer" ? "Transfer money" : "Add expense"}
      description="Amount, date, and account are required. Payee and note are stored as text."
    >
      <Field label="Type" htmlFor={`${formId}-type`}>
        <Select id={`${formId}-type`} value={type} onChange={(event) => changeType(event.target.value as TxType)}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
          <option value="transfer" disabled={!canTransfer}>Transfer</option>
        </Select>
      </Field>
      {type === "transfer" && !canTransfer ? <p className="text-sm text-muted-foreground">Transfer money is unavailable until at least two accounts are active.</p> : null}
      <Field label="Amount" htmlFor={`${formId}-amount`}>
        <MoneyInput id={`${formId}-amount`} currency={currency} value={amount} onChange={(event) => setAmount(event.target.value)} />
      </Field>
      <Field label="Date" htmlFor={`${formId}-date`}>
        <Input id={`${formId}-date`} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </Field>
      <Field label="Account" htmlFor={`${formId}-account`}>
        <Select id={`${formId}-account`} value={accountId} onChange={(event) => setAccountId(event.target.value)}>
          <option value="">Choose an account</option>
          {choices(data.accounts, accountId).map((account) => (
            <option key={account.id} value={account.id}>{account.name}{account.archived ? " (archived)" : ""}</option>
          ))}
        </Select>
      </Field>
      {type === "transfer" ? (
        <>
          <Field label="Destination account" htmlFor={`${formId}-dest`}>
            <Select id={`${formId}-dest`} value={destinationAccountId} onChange={(event) => setDestinationAccountId(event.target.value)}>
              <option value="">Choose a destination</option>
              {choices(data.accounts, destinationAccountId).filter((account) => account.id !== accountId).map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </Select>
          </Field>
          <Checkbox
            id={`${formId}-save`}
            checked={savingsContribution}
            onCheckedChange={(checked) => { setSavingsContribution(checked); if (!checked) setSavingsGoalId(""); }}
            label="Mark as a savings contribution"
          />
          {savingsContribution ? (
            <Field label="Savings goal" htmlFor={`${formId}-goal`}>
              <Select id={`${formId}-goal`} value={savingsGoalId} onChange={(event) => setSavingsGoalId(event.target.value)}>
                <option value="">Choose a goal</option>
                {data.goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.name}</option>)}
              </Select>
            </Field>
          ) : null}
        </>
      ) : null}
      {type === "expense" ? (
        <Checkbox
          id={`${formId}-split`}
          checked={split}
          onCheckedChange={(checked) => setSplit(checked)}
          label="Split this expense"
        />
      ) : null}
      {type !== "transfer" && !split ? (
        <Field label={type === "income" ? "Income category" : "Expense category"} htmlFor={`${formId}-category`}>
          <Select id={`${formId}-category`} value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setTouched((current) => ({ ...current, category: true })); }}>
            <option value="">Choose a category</option>
            {choices(kindCategories, categoryId).map((category) => (
              <option key={category.id} value={category.id}>{category.name}{category.archived ? " (archived)" : ""}</option>
            ))}
          </Select>
        </Field>
      ) : null}
      {type === "expense" && !split ? (
        <Field label="Budget bucket" htmlFor={`${formId}-bucket`}>
          <Select id={`${formId}-bucket`} value={bucketId} onChange={(event) => { setBucketId(event.target.value); setTouched((current) => ({ ...current, bucket: true })); }}>
            <option value="">Choose a budget bucket</option>
            {choices(data.buckets, bucketId).map((bucket) => (
              <option key={bucket.id} value={bucket.id}>{bucket.name}{bucket.archived ? " (archived)" : ""}</option>
            ))}
          </Select>
        </Field>
      ) : null}
      {type === "expense" && split ? (
        <div className="grid gap-3">
          <p className="amount text-sm">Left to assign: {formatMoney(leftToAssign(parsedAmount, draftSplits), currency)}</p>
          {lines.map((line, index) => (
            <div key={`${formId}-line-${index}`} className="grid gap-2 rounded-lg border border-border p-2">
              <Field label={`Line ${index + 1} category`} htmlFor={`${formId}-line-${index}-category`}>
                <Select id={`${formId}-line-${index}-category`} value={line.categoryId} onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, categoryId: event.target.value } : item))}>
                  <option value="">Choose a category</option>
                  {choices(categoriesOf(data.categories, "expense"), line.categoryId).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </Select>
              </Field>
              <Field label={`Line ${index + 1} budget bucket`} htmlFor={`${formId}-line-${index}-bucket`}>
                <Select id={`${formId}-line-${index}-bucket`} value={line.bucketId} onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, bucketId: event.target.value } : item))}>
                  <option value="">Choose a budget bucket</option>
                  {choices(data.buckets, line.bucketId).map((bucket) => <option key={bucket.id} value={bucket.id}>{bucket.name}</option>)}
                </Select>
              </Field>
              <Field label={`Line ${index + 1} amount`} htmlFor={`${formId}-line-${index}-amount`}>
                <MoneyInput id={`${formId}-line-${index}-amount`} currency={currency} value={line.amount} onChange={(event) => setLines(lines.map((item, itemIndex) => itemIndex === index ? { ...item, amount: event.target.value } : item))} />
              </Field>
              <Button type="button" variant="ghost" aria-label={`Remove split line ${index + 1}`} onClick={() => setLines(lines.filter((_, itemIndex) => itemIndex !== index))}><X aria-hidden="true" /> Remove line</Button>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => setLines([...lines, { categoryId: "", bucketId: "", amount: "" }])}>Add split line</Button>
        </div>
      ) : null}
      <Field
        label="Payee"
        htmlFor={`${formId}-payee`}
        hint={type === "transfer" ? undefined : "Pick a previous payee to fill in the category you usually use with it."}
      >
        <Input
          id={`${formId}-payee`}
          list={suggestions.length > 0 ? `${formId}-payees` : undefined}
          autoComplete="off"
          value={payee}
          onChange={(event) => changePayee(event.target.value)}
        />
        {suggestions.length > 0 ? (
          <datalist id={`${formId}-payees`}>
            {suggestions.map((item) => <option key={item.payee} value={item.payee} />)}
          </datalist>
        ) : null}
      </Field>
      <Field label="Note" htmlFor={`${formId}-note`}>
        <TextArea id={`${formId}-note`} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      {type === "expense" && !split ? (
        <Checkbox id={`${formId}-pin`} checked={pin} onCheckedChange={setPin} label={<span className="inline-flex items-center gap-2"><Pin aria-hidden="true" className="h-4 w-4" /> Pin as a saved expense</span>} />
      ) : null}
      {type === "income" ? (
        <Checkbox
          id={`${formId}-salary`}
          checked={paydaySalary && salaryAvailable}
          onCheckedChange={setPaydaySalary}
          label="Payday salary"
          disabled={!salaryAvailable}
        />
      ) : null}
      {type === "income" && !salaryAvailable ? (
        <p className="text-sm text-muted-foreground">
          {paydaySalary ? "This date is outside a saved payday period, so it will be saved as ordinary income. " : ""}
          Payday salary can be marked once this date falls in a payday period that has a following payday.
        </p>
      ) : null}
      {type === "expense" && data.savedExpenses.length > 0 ? (
        <div className="grid gap-2">
          <h3 className="text-sm font-medium">Saved expenses</h3>
          <ul className="grid gap-2">
            {data.savedExpenses.map((saved) => (
              <li key={saved.id} className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  className="text-left text-sm underline"
                  onClick={() => {
                    setType("expense");
                    setAmount(String(saved.amount));
                    setAccountId(saved.accountId);
                    setCategoryId(saved.categoryId);
                    setBucketId(saved.bucketId);
                    setPayee(saved.payee);
                    setSplit(false);
                  }}
                >
                  Use {saved.payee || "saved expense"} ({formatMoney(saved.amount, currency)})
                </button>
                <Button type="button" variant="ghost" aria-label={`Unpin ${saved.payee || "saved expense"}`} onClick={() => void workspace.deleteSavedExpense(saved.id)}><PinOff aria-hidden="true" /> Unpin</Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {check.ok ? null : <ul className="text-sm text-muted-foreground">{check.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>}
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!check.ok} onClick={() => void save()}>Save</Button>
        {existing ? <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden="true" /> Delete</Button> : null}
      </div>
      {confirmDelete && existing ? (
        <div className="grid gap-2 rounded-lg border border-border p-3">
          <p>Delete this transaction? An expense is removed from bucket spent. A savings transfer reduces that goal.</p>
          <Button type="button" variant="destructive" onClick={() => void workspace.deleteTransaction(existing.id).then((result) => result.ok ? workspace.closeDialog() : setMessage(result.error))}><Trash2 aria-hidden="true" /> Confirm delete</Button>
        </div>
      ) : null}
    </Dialog>
  );
}

function ScheduleDialog() {
  const workspace = useWorkspace();
  const dialog = workspace.dialog;
  const year = dialog?.kind === "schedule" ? dialog.year : undefined;
  const month = dialog?.kind === "schedule" ? dialog.month : undefined;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) workspace.closeDialog(); }} title="Paydays" description="Each calendar month stores its own payday dates. Saving one month does not change another.">
      {workspace.data ? <ScheduleForm year={year} month={month} onDone={workspace.closeDialog} /> : null}
    </Dialog>
  );
}

export function ScheduleForm({ year, month, onDone }: { year?: number; month?: number; onDone?: () => void }) {
  const workspace = useWorkspace();
  const formId = useId();
  const today = parseISODate(todayISO());
  const [cursor, setCursor] = useState({ year: year ?? today.y, month: month ?? today.m });
  const saved = paydaysInMonth(workspace.data?.paydays ?? [], cursor.year, cursor.month);
  const [first, setFirst] = useState(saved[0] ?? "");
  const [second, setSecond] = useState(saved[1] ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const label = formatMonthYear(cursor.year, cursor.month);
  const min = formatISODate(cursor.year, cursor.month, 1);
  const max = formatISODate(cursor.year, cursor.month, lastDayOfMonth(cursor.year, cursor.month));
  const next = addMonths(cursor.year, cursor.month, 1);
  const nextSaved = paydaysInMonth(workspace.data?.paydays ?? [], next.year, next.month);
  const valid = isValidISODate(first) && first >= min && first <= max && (second === "" || (isValidISODate(second) && second >= min && second <= max && second !== first));

  useEffect(() => {
    const dates = paydaysInMonth(workspace.data?.paydays ?? [], cursor.year, cursor.month);
    setFirst(dates[0] ?? "");
    setSecond(dates[1] ?? "");
  }, [cursor.month, cursor.year, workspace.data?.paydays]);

  useEffect(() => {
    setMessage(null);
  }, [cursor.month, cursor.year]);

  function shift(offset: number) {
    const moved = addMonths(cursor.year, cursor.month, offset);
    setCursor({ year: moved.year, month: moved.month });
  }

  async function save() {
    const dates = [first, second].filter(Boolean);
    const result = await workspace.saveMonthPaydays(cursor.year, cursor.month, dates);
    if (result.ok) {
      setMessage(`Saved ${label}.`);
      onDone?.();
    } else setMessage(result.error);
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" className="h-11 w-11" aria-label="Previous month" title="Previous month" onClick={() => shift(-1)}><ChevronLeft aria-hidden="true" /></Button>
        <h3 className="text-base font-semibold">{label}</h3>
        <Button type="button" variant="outline" className="h-11 w-11" aria-label="Next month" title="Next month" onClick={() => shift(1)}><ChevronRight aria-hidden="true" /></Button>
      </div>
      {saved.length === 0 ? (
        <div>
          <p className="text-sm font-medium">No payday in {label}</p>
          <p className="text-xs text-muted-foreground">One date. Add another only if you are paid twice.</p>
        </div>
      ) : null}
      <Field label="Payday date" htmlFor={`${formId}-first`}>
        <Input id={`${formId}-first`} type="date" min={min} max={max} value={first} onChange={(event) => setFirst(event.target.value)} />
      </Field>
      <Field label="Second payday date" htmlFor={`${formId}-second`} hint="Optional. Only if this month has two paydays.">
        <Input id={`${formId}-second`} type="date" min={min} max={max} value={second} onChange={(event) => setSecond(event.target.value)} />
      </Field>
      {first && second && first === second ? <p role="alert" className="text-sm text-destructive">Choose a different day. This month’s two paydays have to be different days.</p> : null}
      {message ? (
        <p role={message.startsWith("Saved ") ? "status" : "alert"} className={`text-sm ${message.startsWith("Saved ") ? "" : "text-destructive"}`}>
          {message}
        </p>
      ) : null}
      <Button type="button" disabled={!valid} onMouseDown={(event) => event.preventDefault()} onClick={() => void save()}>
        Save {label}
      </Button>
      <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0" />
        {nextSaved.length === 0
          ? `${formatMonthYear(next.year, next.month)}: none`
          : `${formatMonthYear(next.year, next.month)}: ${nextSaved.join(", ")}`}
      </p>
    </div>
  );
}

function missingPaydayMessage(paydays: string[], date: string): string | null {
  if (periodContaining(paydays, date)) return null;
  const state = paydayWorkspaceState(paydays, date);
  if (state.kind === "ready") return null;
  return `${formatMonthYear(state.year, state.month)} needs a payday before this payment can be linked.`;
}

function AccountDialog() {
  const workspace = useWorkspace();
  const formId = useId();
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("debit");
  const [opening, setOpening] = useState("0");
  const [message, setMessage] = useState<string | null>(null);
  const amount = parseMoneyInput(opening, true);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) workspace.closeDialog(); }} title="Add account" description="Opening balance can be negative.">
      <Field label="Name" htmlFor={`${formId}-name`}>
        <Input id={`${formId}-name`} value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="Type" htmlFor={`${formId}-type`}>
        <Select id={`${formId}-type`} value={type} onChange={(event) => setType(event.target.value as AccountType)}>
          {ACCOUNT_TYPES.map((item) => <option key={item} value={item}>{ACCOUNT_TYPE_LABELS[item]}</option>)}
        </Select>
      </Field>
      <Field label="Opening balance" htmlFor={`${formId}-open`}>
        <MoneyInput id={`${formId}-open`} currency={workspace.data?.currency ?? "PHP"} value={opening} onChange={(event) => setOpening(event.target.value)} />
      </Field>
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
      <Button type="button" disabled={!name.trim() || amount === null} onClick={() => void workspace.saveAccount({ name, type, openingBalance: amount ?? 0 }).then((result) => result.ok ? workspace.closeDialog() : setMessage(result.error))}>Save account</Button>
    </Dialog>
  );
}

function LimitDialog() {
  const workspace = useWorkspace();
  const data = workspace.data;
  const formId = useId();
  const [bucketId, setBucketId] = useState("");
  const [name, setName] = useState("");
  const [limit, setLimit] = useState("");
  const [rollover, setRollover] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  if (!data) return null;
  const amount = parseMoneyInput(limit, true);
  const ready = Boolean(workspace.period) && amount !== null && amount >= 0 && (bucketId || name.trim());

  async function save() {
    if (!workspace.period || amount === null) return;
    const result = await workspace.saveNamedLimit({
      bucketId: bucketId || undefined,
      name: bucketId ? undefined : name,
      periodStart: workspace.period.start,
      limitAmount: amount,
      rolloverEnabled: rollover,
    });
    if (result.ok) workspace.closeDialog();
    else setMessage(result.error);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) workspace.closeDialog(); }} title="Set payday limit" description="The limit applies only to the selected payday period.">
      {workspace.period ? null : <p>Save this month’s payday, and the next one, before setting a limit.</p>}
      <Field label="Budget bucket" htmlFor={`${formId}-bucket`}>
        <Select id={`${formId}-bucket`} value={bucketId} onChange={(event) => setBucketId(event.target.value)}>
          <option value="">New bucket</option>
          {data.buckets.filter((bucket) => !bucket.archived).map((bucket) => <option key={bucket.id} value={bucket.id}>{bucket.name}</option>)}
        </Select>
      </Field>
      {bucketId ? null : (
        <Field label="New bucket name" htmlFor={`${formId}-name`}>
          <Input id={`${formId}-name`} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
      )}
      <Field label="Limit" htmlFor={`${formId}-limit`}>
        <MoneyInput id={`${formId}-limit`} currency={data.currency} value={limit} onChange={(event) => setLimit(event.target.value)} />
      </Field>
      <Switch checked={rollover} onCheckedChange={setRollover} label="Carry unused limit into the next payday period" />
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
      <Button type="button" disabled={!ready} onClick={() => void save()}>Save limit</Button>
    </Dialog>
  );
}

function ImportDialog() {
  const workspace = useWorkspace();
  const data = workspace.data;
  const [parsed, setParsed] = useState<ReturnType<typeof parseCsvImport> | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  if (!data) return null;

  function downloadSample() {
    const blob = new Blob([sampleCsvTemplate()], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kinsenas-sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function confirm(rows: ParsedRow[]) {
    const result = await workspace.importRows(rows);
    if (result.ok) workspace.closeDialog();
    else setMessage(result.error);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) workspace.closeDialog(); }} title="Import CSV" description="Nothing is written until you confirm a file with no row errors.">
      <Button type="button" variant="outline" onClick={downloadSample}>Download sample CSV</Button>
      <Field label="CSV file" htmlFor="csv-file">
        <Input
          id="csv-file"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void file.text().then((text) => {
              setMessage(null);
              setParsed(parseCsvImport(text, { accounts: data.accounts, categories: data.categories, buckets: data.buckets }));
            });
          }}
        />
      </Field>
      {parsed && !parsed.ok ? (
        <ul role="alert" className="grid gap-1 text-sm text-destructive">
          {parsed.errors.map((error) => <li key={`${error.row}-${error.message}`}>Row {error.row}: {error.message}</li>)}
          <li>No rows were written.</li>
        </ul>
      ) : null}
      {parsed?.ok ? <p>{parsed.rows.length} rows are ready. Confirm to write them.</p> : null}
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
      <Button type="button" disabled={!parsed?.ok} onClick={() => { if (parsed?.ok) void confirm(parsed.rows); }}>Confirm import</Button>
    </Dialog>
  );
}

function BillDialog({ billId }: { billId?: string }) {
  const workspace = useWorkspace();
  const data = workspace.data;
  const existing = billId ? data?.bills.find((bill) => bill.id === billId) : undefined;
  const formId = useId();
  const today = todayISO();
  const [name, setName] = useState(existing?.name ?? "");
  const [amount, setAmount] = useState(existing ? String(existing.expectedAmount) : "");
  const [due, setDue] = useState(existing?.firstDueDate ?? today);
  const [unit, setUnit] = useState<BillUnit>(existing?.unit ?? "month");
  const [every, setEvery] = useState(String(existing?.every ?? 1));
  const [endMode, setEndMode] = useState<"never" | "count" | "date">(
    existing?.endAfter ? "count" : existing?.endDate ? "date" : "never",
  );
  const [endAfter, setEndAfter] = useState(String(existing?.endAfter ?? 12));
  const [endDate, setEndDate] = useState(existing?.endDate ?? "");
  const [accountId, setAccountId] = useState(existing?.accountId ?? "");
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? "");
  const [bucketId, setBucketId] = useState(existing?.bucketId ?? "");
  const [isDebt, setIsDebt] = useState(existing?.principal != null);
  const [principal, setPrincipal] = useState(existing?.principal != null ? String(existing.principal) : "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!data) return null;

  const parsed = parseMoneyInput(amount);
  const parsedPrincipal = isDebt ? parseMoneyInput(principal) : null;
  const principalProblem = isDebt && (parsedPrincipal === null || parsedPrincipal <= 0) ? "Enter the amount owed." : null;
  const schedule = {
    firstDueDate: due,
    unit,
    every: unit === "once" ? 1 : Number(every),
    endAfter: unit !== "once" && endMode === "count" ? Number(endAfter) : null,
    endDate: unit !== "once" && endMode === "date" ? endDate || "" : null,
  };
  const scheduleProblem = unit !== "once" && endMode === "date" && !endDate ? "Enter an end date." : scheduleError({ ...schedule, endDate: schedule.endDate || null });
  const ready = Boolean(name.trim()) && parsed !== null && !scheduleProblem && !principalProblem;
  const cleanSchedule = { ...schedule, endDate: schedule.endDate || null };
  const preview = ready ? nextOccurrences(cleanSchedule, due > today ? due : today, 3) : [];
  const final = ready ? finalOccurrence(cleanSchedule) : null;
  const handled = existing
    ? data.billPayments.filter((payment) => payment.billId === existing.id).sort((a, b) => b.occurrenceDate.localeCompare(a.occurrenceDate)).slice(0, 6)
    : [];
  const unitLabel = unit === "once" ? null : BILL_UNIT_LABELS[unit];

  async function save() {
    if (parsed === null) return;
    const result = await workspace.saveBill({
      id: existing?.id,
      name,
      expectedAmount: parsed,
      ...cleanSchedule,
      accountId: accountId || null,
      categoryId: categoryId || null,
      bucketId: bucketId || null,
      principal: isDebt ? parsedPrincipal : null,
    });
    if (result.ok) workspace.closeDialog();
    else setMessage(result.error);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => { if (!open) workspace.closeDialog(); }}
      title={existing ? "Edit bill" : "Add bill"}
      description="Monthly and yearly due dates move to the last day of a short month."
    >
      <Field label="Name" htmlFor={`${formId}-name`}><Input id={`${formId}-name`} value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label="Amount" htmlFor={`${formId}-amount`}><MoneyInput id={`${formId}-amount`} currency={data.currency} value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
      <Checkbox id={`${formId}-debt`} checked={isDebt} onCheckedChange={setIsDebt} label="This is a debt or installment" />
      {isDebt ? (
        <Field label="Amount owed" htmlFor={`${formId}-principal`} hint="The total still to repay. Each linked payment lowers the balance; at zero the bill is paid off.">
          <MoneyInput id={`${formId}-principal`} currency={data.currency} value={principal} onChange={(event) => setPrincipal(event.target.value)} />
        </Field>
      ) : null}
      <Field label="First due date" htmlFor={`${formId}-due`}><Input id={`${formId}-due`} type="date" value={due} onChange={(event) => setDue(event.target.value)} /></Field>
      <Field label="Repeats" htmlFor={`${formId}-unit`}>
        <Select id={`${formId}-unit`} value={unit} onChange={(event) => setUnit(event.target.value as BillUnit)}>
          <option value="once">One time only</option>
          <option value="week">By week</option>
          <option value="month">By month</option>
          <option value="year">By year</option>
        </Select>
      </Field>
      {unitLabel ? (
        <>
          <Field label={`Every how many ${unitLabel.many}`} htmlFor={`${formId}-every`} hint={`1 = every ${unitLabel.one}, 2 = every other ${unitLabel.one}.`}>
            <Input id={`${formId}-every`} type="number" inputMode="numeric" min={1} max={BILL_MAX_EVERY} step={1} value={every} onChange={(event) => setEvery(event.target.value)} />
          </Field>
          <Field label="Ends" htmlFor={`${formId}-end`}>
            <Select id={`${formId}-end`} value={endMode} onChange={(event) => setEndMode(event.target.value as typeof endMode)}>
              <option value="never">Never</option>
              <option value="count">After a number of payments</option>
              <option value="date">On a date</option>
            </Select>
          </Field>
          {endMode === "count" ? (
            <Field label="Number of payments" htmlFor={`${formId}-count`} hint="For example 12 for a one-year installment paid monthly.">
              <Input id={`${formId}-count`} type="number" inputMode="numeric" min={1} max={BILL_MAX_PAYMENTS} step={1} value={endAfter} onChange={(event) => setEndAfter(event.target.value)} />
            </Field>
          ) : null}
          {endMode === "date" ? (
            <Field label="Last possible due date" htmlFor={`${formId}-end-date`}>
              <Input id={`${formId}-end-date`} type="date" min={due} value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </Field>
          ) : null}
        </>
      ) : null}
      {ready ? (
        <div className="grid gap-1 rounded-lg border border-border p-3 text-sm">
          <p className="font-medium">{describeSchedule(cleanSchedule)}</p>
          <p className="text-muted-foreground">
            {preview.length > 0 ? `Next: ${preview.map(formatDisplayDate).join(", ")}` : "No due dates from today on."}
            {final && unit !== "once" ? ` · Final: ${formatDisplayDate(final)}` : ""}
          </p>
        </div>
      ) : scheduleProblem ? <p className="text-sm text-muted-foreground">{scheduleProblem}</p> : null}
      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">Paid from (optional)</summary>
        <p className="mt-1 text-xs text-muted-foreground">Filled in when you record a payment for this bill.</p>
        <div className="mt-2 grid gap-3">
          <Field label="Account" htmlFor={`${formId}-account`}>
            <Select id={`${formId}-account`} value={accountId} onChange={(event) => setAccountId(event.target.value)}>
              <option value="">No default</option>
              {choices(data.accounts, accountId).map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </Select>
          </Field>
          <Field label="Expense category" htmlFor={`${formId}-category`}>
            <Select id={`${formId}-category`} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">No default</option>
              {choices(categoriesOf(data.categories, "expense"), categoryId).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
          </Field>
          <Field label="Budget bucket" htmlFor={`${formId}-bucket`}>
            <Select id={`${formId}-bucket`} value={bucketId} onChange={(event) => setBucketId(event.target.value)}>
              <option value="">No default</option>
              {choices(data.buckets, bucketId).map((bucket) => <option key={bucket.id} value={bucket.id}>{bucket.name}</option>)}
            </Select>
          </Field>
        </div>
      </details>
      {handled.length > 0 ? (
        <div className="grid gap-1">
          <h3 className="text-sm font-medium">Recent paid and skipped</h3>
          <ul className="grid gap-1">
            {handled.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{formatDisplayDate(payment.occurrenceDate)} · {payment.status === "paid" ? "Paid" : payment.status === "settled" ? "Marked fully paid" : "Skipped"}</span>
                <Button type="button" variant="ghost" aria-label={`Undo ${payment.status} for ${formatDisplayDate(payment.occurrenceDate)}`} onClick={() => void workspace.removeBillPayment(payment.id).then((result) => { if (!result.ok) setMessage(result.error); })}>
                  <Undo2 aria-hidden="true" /> Undo
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Undo keeps the expense in your transactions.</p>
        </div>
      ) : null}
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!ready} onClick={() => void save()}>Save bill</Button>
        {existing ? <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden="true" /> Delete</Button> : null}
      </div>
      {confirmDelete && existing ? (
        <div className="grid gap-2 rounded-lg border border-border p-3">
          <p>Delete {existing.name}? Its paid and skipped marks go too. Expenses already recorded stay in your transactions.</p>
          <Button type="button" variant="destructive" onClick={() => void workspace.deleteBill(existing.id).then((result) => result.ok ? workspace.closeDialog() : setMessage(result.error))}><Trash2 aria-hidden="true" /> Confirm delete</Button>
        </div>
      ) : null}
    </Dialog>
  );
}

function GoalDialog({ goalId }: { goalId?: string }) {
  const workspace = useWorkspace();
  const existing = workspace.data?.goals.find((goal) => goal.id === goalId);
  const formId = useId();
  const [name, setName] = useState(existing?.name ?? "");
  const [target, setTarget] = useState(existing ? String(existing.targetAmount) : "");
  const [saved, setSaved] = useState(existing ? String(existing.savedAmount) : "0");
  const [targetDate, setTargetDate] = useState(existing?.targetDate ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const targetAmount = parseMoneyInput(target);
  const savedAmount = parseMoneyInput(saved, true);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) workspace.closeDialog(); }} title={existing ? "Edit savings goal" : "Add savings goal"} description="Progress is the amount saved divided by the target.">
      <Field label="Name" htmlFor={`${formId}-name`}><Input id={`${formId}-name`} value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label="Target" htmlFor={`${formId}-target`}><MoneyInput id={`${formId}-target`} currency={workspace.data?.currency ?? "PHP"} value={target} onChange={(event) => setTarget(event.target.value)} /></Field>
      <Field label="Saved" htmlFor={`${formId}-saved`}><MoneyInput id={`${formId}-saved`} currency={workspace.data?.currency ?? "PHP"} value={saved} onChange={(event) => setSaved(event.target.value)} /></Field>
      <Field label="Target date" htmlFor={`${formId}-date`}><Input id={`${formId}-date`} type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} /></Field>
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
      <Button type="button" disabled={!name.trim() || targetAmount === null || savedAmount === null} onClick={() => void workspace.saveGoal({ id: existing?.id, name, targetAmount: targetAmount ?? 0, savedAmount: savedAmount ?? 0, targetDate: targetDate || null }).then((result) => result.ok ? workspace.closeDialog() : setMessage(result.error))}>Save goal</Button>
    </Dialog>
  );
}

function LinkBillDialog({ billId, occurrenceDate }: { billId: string; occurrenceDate: string }) {
  const workspace = useWorkspace();
  const data = workspace.data;
  const bill = data?.bills.find((item) => item.id === billId);
  const formId = useId();
  const activeId = <T extends { id: string; archived: boolean }>(items: T[] | undefined, wanted: string | null | undefined) =>
    wanted && items?.some((item) => item.id === wanted && !item.archived) ? wanted : "";
  const info = bill && data ? occurrenceInfo(bill, occurrenceDate, data) : null;
  const left = info ? roundMoney(Math.max(0, info.expected - info.paid)) : 0;
  const [transactionId, setTransactionId] = useState("");
  const [amount, setAmount] = useState(bill ? String(info && info.paid > 0 ? left : bill.expectedAmount) : "");
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState(activeId(data?.accounts, bill?.accountId));
  const [categoryId, setCategoryId] = useState(activeId(data?.categories.filter((item) => item.kind === "expense"), bill?.categoryId));
  const [bucketId, setBucketId] = useState(activeId(data?.buckets, bill?.bucketId));
  const [payee, setPayee] = useState(bill?.name ?? "");
  const [message, setMessage] = useState<string | null>(null);
  if (!data) return null;
  const workspaceData = data;

  // Expenses near the due date that do not already pay a bill, closest date and amount first.
  const linked = new Set(workspaceData.billPayments.map((payment) => payment.transactionId).filter(Boolean));
  const candidates = workspaceData.transactions
    .filter((item) => item.type === "expense" && !linked.has(item.id) && Math.abs(diffDays(item.date, occurrenceDate)) <= 31)
    .sort((a, b) => {
      const byDate = Math.abs(diffDays(a.date, occurrenceDate)) - Math.abs(diffDays(b.date, occurrenceDate));
      if (byDate !== 0) return byDate;
      const expected = bill?.expectedAmount ?? 0;
      return Math.abs(a.amount - expected) - Math.abs(b.amount - expected);
    });

  function periodStartOrMessage(): string | null {
    const missing = missingPaydayMessage(workspaceData.paydays, occurrenceDate);
    if (missing) {
      setMessage(missing);
      return null;
    }
    const start = periodContaining(workspaceData.paydays, occurrenceDate)?.start ?? null;
    if (!start) setMessage("Save the paydays around this due date before recording a payment.");
    return start;
  }

  async function linkExisting() {
    const periodStart = periodStartOrMessage();
    if (!periodStart) return;
    const result = await workspace.linkBillPayment({ billId, occurrenceDate, transactionId, periodStart });
    if (result.ok) workspace.closeDialog();
    else setMessage(result.error);
  }

  async function createAndLink() {
    const periodStart = periodStartOrMessage();
    const parsed = parseMoneyInput(amount);
    if (!periodStart || parsed === null) return;
    const result = await workspace.payBill({
      billId,
      occurrenceDate,
      periodStart,
      expense: { type: "expense", amount: parsed, date, accountId, categoryId, bucketId, payee, splits: [] },
    });
    if (result.ok) workspace.closeDialog();
    else setMessage(result.error);
  }

  async function skip() {
    const result = await workspace.skipBillOccurrence({ billId, occurrenceDate });
    if (result.ok) workspace.closeDialog();
    else setMessage(result.error);
  }

  async function settle() {
    const result = await workspace.settleBillOccurrence({ billId, occurrenceDate });
    if (result.ok) workspace.closeDialog();
    else setMessage(result.error);
  }

  const paidRows = (info?.rows ?? []).filter((row) => row.status === "paid");

  return (
    <Dialog
      open
      onOpenChange={(open) => { if (!open) workspace.closeDialog(); }}
      title={`Pay ${bill?.name ?? "bill"} due ${formatDisplayDate(occurrenceDate)}`}
      description="The payment counts in the payday period that contains the due date. The expense can use a different date."
    >
      {info && paidRows.length > 0 ? (
        <div className="grid gap-2 rounded-lg border border-border p-3">
          <p className="amount text-sm font-medium">{formatMoney(info.paid, workspaceData.currency)} of {formatMoney(info.expected, workspaceData.currency)} paid</p>
          <ul className="grid gap-1">
            {paidRows.map((row) => {
              const expense = workspaceData.transactions.find((item) => item.id === row.transactionId);
              return (
                <li key={row.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="amount">{expense ? `${formatDisplayDate(expense.date)} · ${formatMoney(expense.amount, workspaceData.currency)}` : "Linked expense"}</span>
                  <Button type="button" variant="ghost" aria-label={`Unlink payment${expense ? ` of ${formatMoney(expense.amount, workspaceData.currency)}` : ""}`} onClick={() => void workspace.removeBillPayment(row.id).then((result) => { if (!result.ok) setMessage(result.error); })}>
                    <Undo2 aria-hidden="true" /> Unlink
                  </Button>
                </li>
              );
            })}
          </ul>
          {info.state === "partly" ? (
            <>
              <Button type="button" variant="outline" onClick={() => void settle()}>Mark as fully paid</Button>
              <p className="text-xs text-muted-foreground">Closes this due date at {formatMoney(info.paid, workspaceData.currency)}, for a bill that was paid short. Or add another expense below.</p>
            </>
          ) : null}
        </div>
      ) : null}
      <Field label="Existing expense" htmlFor={`${formId}-existing`} hint="Unlinked expenses within a month of the due date.">
        <Select id={`${formId}-existing`} value={transactionId} onChange={(event) => setTransactionId(event.target.value)}>
          <option value="">Record a new expense</option>
          {candidates.map((item) => (
            <option key={item.id} value={item.id}>{formatDisplayDate(item.date)} · {item.payee || "Expense"} · {formatMoney(item.amount, workspaceData.currency)}</option>
          ))}
        </Select>
      </Field>
      {transactionId ? <Button type="button" onClick={() => void linkExisting()}>Link selected expense</Button> : (
        <>
          <Field label="Amount" htmlFor={`${formId}-amount`}><MoneyInput id={`${formId}-amount`} currency={workspaceData.currency} value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
          <Field label="Date paid" htmlFor={`${formId}-date`}><Input id={`${formId}-date`} type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
          <Field label="Account" htmlFor={`${formId}-account`}>
            <Select id={`${formId}-account`} value={accountId} onChange={(event) => setAccountId(event.target.value)}>
              <option value="">Choose an account</option>
              {activeAccounts(workspaceData.accounts).map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </Select>
          </Field>
          <Field label="Expense category" htmlFor={`${formId}-category`}>
            <Select id={`${formId}-category`} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">Choose a category</option>
              {categoriesOf(workspaceData.categories, "expense").filter((item) => !item.archived).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
          </Field>
          <Field label="Budget bucket" htmlFor={`${formId}-bucket`}>
            <Select id={`${formId}-bucket`} value={bucketId} onChange={(event) => setBucketId(event.target.value)}>
              <option value="">Choose a budget bucket</option>
              {workspaceData.buckets.filter((item) => !item.archived).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
          </Field>
          <Field label="Payee" htmlFor={`${formId}-payee`}><Input id={`${formId}-payee`} value={payee} onChange={(event) => setPayee(event.target.value)} /></Field>
          <Button type="button" disabled={!parseMoneyInput(amount) || !accountId || !categoryId || !bucketId || !isValidISODate(date)} onClick={() => void createAndLink()}>{paidRows.length > 0 ? "Save expense and add payment" : "Save expense and mark paid"}</Button>
        </>
      )}
      {paidRows.length > 0 ? null : <div className="grid gap-1 border-t border-border pt-3">
        <Button type="button" variant="outline" onClick={() => void skip()}><SkipForward aria-hidden="true" /> Skip this due date</Button>
        <p className="text-xs text-muted-foreground">For a due date you do not owe, such as a waived month. It leaves the overdue list without an expense.</p>
      </div>}
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
    </Dialog>
  );
}

export const CURRENCY_OPTIONS = CURRENCIES;

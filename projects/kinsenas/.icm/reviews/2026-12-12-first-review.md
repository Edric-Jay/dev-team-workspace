# First review: kinsenas, 2026-12-12

Static read of `src/`. No tests, build or browser run (dependencies not installed). Paths are relative to `projects/kinsenas/src/`.

## Bugs

| # | Severity | Where | What goes wrong |
|---|----------|-------|-----------------|
| 1 | high | `supabase/migrations/20261209120000_init.sql:132` | `bill_payments` has no ownership or type check. RLS only checks `user_id`, so a user can link another user's transaction id, or an income or transfer, as a bill payment. `period_start` is trusted from the client. |
| 2 | high | `lib/domain/mutate.ts:464`, `bill_payments` | The same expense can be linked to several bills or occurrences, and one payment marks them all paid. Nothing makes `transaction_id` unique. |
| 3 | medium | `lib/domain/mutate.ts:257` | Editing a linked expense into income or a transfer leaves its bill payment, so the bill shows paid by an income. |
| 4 | medium | `components/dialogs.tsx:581` | "Save expense and link" does two separate writes. If the link fails, the expense is saved but the bill stays unpaid, and retrying creates a second expense. |
| 5 | medium | `components/dialogs.tsx:556` | The link dialog does not prefill the bill's amount, its name as payee, or the due date. Users retype them, and typos skew bucket spending. |
| 6 | medium | `components/dialogs.tsx:615` | The "existing expense" list shows every expense ever recorded, including ones already linked, with no filter by date or amount. |
| 7 | medium | `lib/domain/bills.ts:41`, `components/screens.tsx:760` | Overdue lists every unpaid occurrence since `firstDueDate`, with no skip or dismiss. A weekly bill started months ago fills the Planner. |
| 8 | medium | `components/screens.tsx:756` | Bills can be added but never edited, ended or deleted, and a bill not due in the next 30 days is invisible. `saveBill` already supports `id`, but no UI uses it. |
| 9 | medium | `components/dialogs.tsx:166` | Income and expense share one category list (Groceries, Dining…). Income has to be filed under an expense category, and switching the type keeps the old category selected. |
| 10 | low | `lib/domain/mutate.ts:347` | "Pin as a saved expense" adds a duplicate every time the same expense is saved with the pin. |
| 11 | low | `components/dialogs.tsx:221` | The payday-salary box stays checked but disabled when the date moves outside a period. The save silently drops it with no message. |
| 12 | low | `components/dialogs.tsx:87` | `savingsGoalId` stays in the draft after "savings contribution" is unchecked or the type changes. The save ignores it, but the validation messages can be wrong. |
| 13 | low | `app/layout.tsx:7`, `screens.tsx:1113`, `package.json`, `dialogs.tsx:459` | The app still says "Payday Budget" (title, sign-in heading, package name, CSV file name). `src/README.md` is the template's lane note, not the app's setup guide. |

## Income flow today

Add income → type Income → amount, date, account → category from the expense list (required) → payee, note → optional "Payday salary" (only when the date falls in a payday period that has a following payday). No bucket. Marking a salary unmarks any other salary in that period.

Gaps: no income categories (#9); the salary box is confusing (#11); no recurring income; nothing compares income against the period's planned take-home.

## Proposed change: separate income and expense categories

- Add `kind text not null default 'expense' check (kind in ('income','expense'))` to `categories`. Change the unique index to `(user_id, kind, lower(name))`.
- Seed income categories: Salary, Freelance, Business, Allowance, Refund, Interest, Gift, Other income.
- `Category.kind` in `lib/domain/types.ts`. The dialog filters by the transaction type and clears the category when the type changes. CSV import matches on kind.
- Server: `assert_transaction_shape` rejects an income with an expense category and the reverse.
- Settings: two lists, Income categories and Expense categories.
- Existing income rows: a migration moves the categories they use to `kind = 'income'` when no expense uses them, and otherwise creates an income copy and repoints the income rows.

## Proposed change: bill frequency and duration

- Replace `repeat` with `interval_unit` (`once | week | month | year`) and `interval_count` (1–52), so "every 2 weeks", "every 3 months" and "every 1 year" all fit.
- Optional end: `end_after` (number of payments, for example a 12-month loan) or `end_date`. `occurrenceDates` stops there.
- The dialog reads "Every [2] [weeks]" plus "Ends: never / after [12] payments / on [date]", and previews the next 3 due dates and the final one.
- Also: a default account, category and bucket per bill (used to prefill #5), plus edit, end and delete.
- Migration: `weekly` becomes week/1, `monthly` month/1, `yearly` year/1, `once` once.

## Feature ideas, by value

1. Recurring income (salary on each payday) that prefills from the payday dates.
2. A planned-versus-actual take-home card per period.
3. A bills calendar with per-occurrence states: paid, skipped, partly paid.
4. Bill reminders (email or push) N days before the due date.
5. Credit-card statement and due-date tracking per account.
6. Debts and installments (pairs with "ends after N payments").
7. CSV and PDF export per period, plus a full backup.
8. Search, and a transaction list filtered by payee.
9. Receipt photo on a transaction (Supabase Storage).
10. Shared or household workspace (needs an RLS redesign; later).

## Outcome, 2026-12-12

All 13 bugs are fixed, plus #14: the sample CSV's income row had 10 columns, so the downloadable sample could not be imported. Both proposed changes are built. Record: `../handoffs/2026-12-12T060000Z-frontend-developer.md`. The server-side fixes (#1, #2, #3, #10) take effect only after `20261212120000_income_categories_and_bill_schedules.sql` is applied. Features 1 to 10 are not started.

# Kinsenas feature backlog: one copy-paste prompt per feature

Written 2026-12-12 after the bug fixes, income categories and bill frequency. Ordered by value for effort. To run one: copy the **shared prefix**, then paste one feature's **task** block after it, as a single message.

Gates: the workflows stop at a gate that is not `approved`. Kinsenas has no requirements or architecture gate yet. Approve them first (`projects/kinsenas/.icm/approvals/`), or add the line "I authorize this task directly; record that in the handoff" to the prompt.

## Shared prefix

```text
MODE: AUTONOMOUS ONE-PASS
PROJECT: kinsenas
CONTEXT:
- Read AGENTS.md, then projects/kinsenas/CONTEXT.md and .icm/workflow-state.md. Work only in projects/kinsenas/.
- The app is in projects/kinsenas/src (Next.js App Router, TypeScript, Tailwind, Supabase, Vitest). Domain rules live in src/lib/domain (pure, tested); Supabase access in src/lib/supabase/repository.ts; UI in src/components.
- Every rule goes in src/lib/domain with a Vitest test, and works in sample mode (local) and signed-in mode (Supabase).
- Schema changes go in a NEW file in src/supabase/migrations/ with RLS on every new table (select/insert/update/delete tied to auth.uid() = user_id), server-side checks for ownership, and grants that exclude anon. Never edit an applied migration.
- Never read or print src/.env.local. Do not deploy.
- Leave the ICM record: a handoff under projects/kinsenas/.icm/handoffs/ from agency/templates/handoff.md, and check files from `python -I _tools/run_check.py` for `npm test` and `npm run build`.
- Skip review pauses, but stop at any gate in .icm/approvals/ that is not approved. Never set a gate yourself.
VALIDATION: npm test and npm run build pass; say whether the migration and a browser check were run.
FINAL RESPONSE: completed work, files changed, checks run with results, what the user must do (for example apply a migration).
TASK:
```

## 1. Recurring income on payday

Why: salary is the most common entry, and every payday it is typed again.

```text
Add recurring income. A recurring income has a name, amount, account, income category, and a rule: "every payday" (each saved payday date) or every N weeks/months from a start date, with an optional end like bills. On the Overview, show "Expected income" for the current payday period: each recurring income due in the period that has no matching income yet, with a "Record" button that opens Add income prefilled (amount, account, category, date, payee = name, Payday salary ticked when the rule is "every payday"). Recording links the transaction to the occurrence so it disappears from the list; deleting the transaction brings it back. Settings gets a "Recurring income" list with add, edit, delete. Tests: occurrences per payday, the end conditions, recorded occurrences hidden, and an income category being required.
```

## 2. Planned versus actual take-home per period

Why: the planner stores planned take-home but nothing compares it with what arrived.

```text
On the Overview and the Planner, add a "Take-home" card for the selected payday period: planned take-home (from the period's plan), actual income received in the period, the difference (green above plan, red below), and income by income category as a short list with amounts and percentages. If no plan exists, show actual income and a button to set the plan. Use the existing period selection. Put the calculation in src/lib/domain (periodIncomeSummary) with tests: no plan, under plan, over plan, income outside the period ignored, transfers ignored.
```

## 3. Spending and income by category

Why: income and expense categories are now separate, so both breakdowns are meaningful.

```text
Add a "By category" section to the Budgets page for the selected payday period, with an Expenses / Income toggle. Expenses count split lines by their own category. Show each category's total, share of the period total, and change from the previous period (arrow plus amount). Clicking a row opens Transactions filtered by that category and the period. Read the dataviz skill before building any chart; a ranked bar list is enough. Domain function categoryTotals(data, period, kind) with tests: splits, archived categories still counted, transfers excluded, an empty period.
```

## 4. Bills calendar and due-soon alerts

Why: the Planner lists the next 30 days only; a month view shows the whole picture.

```text
Add a month calendar to the Planner (toggle between List and Calendar). Each day shows the bills due that day with a state: paid, skipped, overdue, upcoming. Clicking a bill opens the existing pay-or-skip dialog. Add a "Due soon" badge to the Planner item in the navigation with the count of unpaid bills due in the next 3 days or overdue. Keep it accessible: the calendar is a table with row and column headers, and each bill is a button with a full label. Domain function billCalendar(data, year, month) with tests for each state and for a bill that ends mid-month.
```

## 5. Debts and installments

Why: "ends after N payments" already models a loan; a balance view makes it a debt tracker.

```text
Add an optional "Debt" mode to bills: original amount (principal), and the remaining balance derived as principal minus the sum of linked paid expenses. The All bills card shows a progress bar (paid/principal) and "Remaining: X, about N payments left" from the expected amount. A bill in debt mode with a remaining balance of zero shows "Paid off" and stops appearing in Overdue and Upcoming. Migration: nullable principal numeric(14,2) on bills with a check > 0. Tests: remaining balance, paid off, payments larger than expected, skipped dates not reducing the balance.
```

## 6. Partial bill payments

Why: some bills are paid in two transfers, or paid short.

```text
Allow more than one expense per bill due date. A due date is "paid" when linked expenses add up to at least the expected amount, "partly paid" when they add up to less (show "X of Y paid" and keep it in Overdue/Upcoming with a Partly paid badge), and an explicit "Mark as fully paid" button closes it at a lower amount. Replace the unique (bill_id, occurrence_date) rule with a status per due date; keep one expense per bill due date at most once. Migration plus server checks, and tests for paid, partly paid, overpaid, and undo.
```

## 7. Export a period report and back up everything

Why: users want a record for each payday and a way to keep their data.

```text
Add two actions to Settings > Data. (1) "Export period report": a printable page for the selected payday period (income by category, expenses by category, bucket limits vs spent, bills paid and skipped, net), with a Print / Save as PDF button using the browser print dialog and a print stylesheet. (2) "Download backup": one JSON file with every table the user owns, a version number and the export date, plus "Restore backup" that previews counts and writes nothing until confirmed. Restore only works into an empty workspace in this version, and it says so. Tests: the backup round-trip through a pure serialize/parse pair, and version checking.
```

## 8. Search and payee autocomplete

Why: finding "that Grab ride last month" means scrolling.

```text
Add a search box to Transactions that matches payee, note, amount (exact or within 1.00), and category name, combined with the existing filters and kept in the URL. In Add expense and Add income, payee gets autocomplete from previous payees of the same type; choosing one fills the category (and bucket for expenses) used most often with that payee, without overwriting fields the user already changed. Domain functions searchTransactions and payeeSuggestions with tests (case, accents, amount match, most-used category).
```

## Later

- Receipt photos on transactions (Supabase Storage bucket with per-user RLS, image compression in the browser).
- Credit-card statements: statement day and due day per credit account, with the statement balance as a bill.
- Shared household workspace: needs a membership table and a rewrite of every RLS policy; plan it as its own architecture change first.

# Features 2 to 8 in one autonomous one-pass run

> **Usage notes (not part of the prompt)**
> - Copy only the text inside the `text` fence and send it as one message, with this workspace open as the project root.
> - Covers backlog items 2 to 8 from `feature-backlog.md`. Item 1 (recurring income) is not included.
> - **Gates:** kinsenas has no approved requirements or architecture gate, and a one-pass run stops at an unapproved gate. The prompt carries a `GATE AUTHORIZATION` line so it can run anyway. Delete that line if you approve the gates in `projects/kinsenas/.icm/approvals/` first.
> - Back up the Supabase database before applying the migration this run writes. The run writes the migration; it does not apply it.
> - This is a long run. It works in phases and stops at the first phase it cannot make pass, and reports where it stopped.

## Copy/paste prompt

```text
MODE: AUTONOMOUS ONE-PASS
PROJECT: kinsenas
GATE AUTHORIZATION: I authorize this task directly, without the requirements and architecture gates. Record this sentence in the handoff. It does not authorize merging, deploying, or setting any gate.
TASK: Build features 2 to 8 from projects/kinsenas/.icm/prompts/feature-backlog.md in one run, in the phase order below.

CONTEXT AND AGENTS:
- Read AGENTS.md, then projects/kinsenas/CONTEXT.md, .icm/workflow-state.md, and .icm/prompts/feature-backlog.md (items 2 to 8 are the specification; this prompt overrides it where they differ).
- Work only in projects/kinsenas/. The app is in projects/kinsenas/src: Next.js App Router, TypeScript, Tailwind, Supabase, Vitest. Domain rules live in src/lib/domain (pure functions, tested), Supabase access in src/lib/supabase/repository.ts, state and actions in src/components/workspace.tsx, UI in src/components.
- Use installed Agency Agents when supported (frontend-developer, database-optimizer, test-automation-engineer, application-security-engineer); otherwise do the work directly. Do not claim an agent ran unless it did. Act from agency/roles/<agent>.md, not the full persona.
- Never read or print src/.env.local. Do not modify agency files, other projects, or _archive/.
- Leave the ICM record: copy agency/templates/handoff.md to projects/kinsenas/.icm/handoffs/<utc>-frontend-developer.md before starting, keep a "Phases" checklist in it, and fill its Report at the end. Write check files with `python -I _tools/run_check.py --out projects/kinsenas/.icm/checks/<name>.md --cwd projects/kinsenas/src -- <command>`.

RULES FOR EVERY PHASE:
- Every calculation is a pure function in src/lib/domain with Vitest tests, used by the UI, and works in sample mode (local data) and signed-in mode (Supabase).
- All schema changes go in ONE new migration, src/supabase/migrations/20261213120000_features_2_to_8.sql. Never edit an applied migration. New tables get RLS with select/insert/update/delete policies tied to (select auth.uid()) = user_id, `revoke all ... from anon`, and server-side ownership checks in triggers. New functions are security invoker with `set search_path`, and anon gets no execute. Keep tests/rls-migration.test.ts passing, and add new tables to its list.
- Update the sample data (src/lib/domain/sample.ts) so every new screen has something to show in the filled sample.
- Accessible UI: labelled controls, keyboard reachable, visible focus, tables with headers, no meaning carried by color alone. Read the dataviz skill before building any chart, bar list or progress bar.
- After each phase run `npm test` and `npm run build`. Do not start the next phase until both pass. If a phase cannot pass after reasonable fixes, stop, revert that phase's partial edits, and report.

PHASES:

Phase 1 — Category totals (backlog 3). Domain: categoryTotals(data, period, kind) returning, per category, the total, the share of the period total, and the change from the previous payday period. Expense totals count split lines by their own category; archived categories still count; transfers never count. UI: a "By category" card on Budgets with an Expenses / Income toggle and a ranked bar list; each row links to Transactions filtered by that category and period.

Phase 2 — Planned vs actual take-home (backlog 2). Domain: periodIncomeSummary(data, period) giving planned take-home, actual income, difference, and income by income category (reuse categoryTotals). UI: a "Take-home" card on Overview and Planner. With no plan, show actual income and a "Set plan" button.

Phase 3 — Partial bill payments (backlog 6). Change the model so a due date can have several linked expenses:
- bill_payments rows are one of: "paid" (links exactly one expense; an expense still pays at most one due date), "skipped" (no expense), or "settled" (no expense; closes a due date at less than the expected amount).
- A due date's state is derived: skipped if a skip row exists; paid if a settled row exists or the linked expenses add up to at least the expected amount; partly paid if they add up to more than 0 but less; otherwise unpaid.
- Skip is refused when expenses are linked. At most one skipped or settled row per due date (partial unique index). Drop the unique (bill_id, occurrence_date) constraint. Keep the server-side ownership, expense-type and period checks from the previous migration.
- Domain: occurrenceState(bill, date, data) plus the existing overdue and upcoming helpers updated so partly-paid dates stay listed with a "Partly paid" badge and "X of Y paid".
- UI: the pay dialog shows what is already paid and lets the user add another expense or "Mark as fully paid". Undo works for each row.
- Tests: paid, partly paid, overpaid, settled, skip refused with links, undo.

Phase 4 — Bills calendar and due-soon badge (backlog 4). Domain: billCalendar(data, year, month) returning each day's bills with state paid, partly paid, skipped, overdue or upcoming, and dueSoonCount(data, today) = unpaid or partly paid due dates in the next 3 days plus overdue ones. UI: a List / Calendar toggle on the Planner. The calendar is a table with weekday headers; each bill is a button that opens the pay-or-skip dialog. Add a count badge to the Planner navigation item (desktop and mobile) with an accessible label. Tests include a bill that ends mid-month.

Phase 5 — Debts and installments (backlog 5). Migration: nullable principal numeric(14,2) on bills, check > 0. Domain: debtStatus(bill, data) giving paid toward principal (sum of linked paid expenses; skipped and settled add nothing), remaining, percentage, and payments left at the expected amount (rounded up). A debt whose remaining reaches 0 is "Paid off" and leaves Overdue, Upcoming and the calendar. UI: a "Debt" option in the bill dialog with a principal field; the All bills card shows a progress bar, "Remaining: X · about N payments left", or "Paid off". Tests: remaining, paid off, overpayment, and a debt combined with "ends after N payments".

Phase 6 — Search and payee suggestions (backlog 8). Domain: searchTransactions(data, query) matching payee, note, category name (case- and accent-insensitive) and amount (exact, or within 1.00 when the query is a number); payeeSuggestions(data, type, prefix) returning previous payees of that type with the category (and bucket for expenses) used most often with each. UI: a search box on Transactions, combined with the existing filters and kept in the URL; payee autocomplete in Add expense and Add income that fills category and bucket only if the user has not changed them.

Phase 7 — Period report and backup (backlog 7). UI in Settings > Data:
- "Export period report" opens a printable page for the selected payday period: income by category, expenses by category, bucket limits vs spent, bills paid, partly paid and skipped, debts, and net. It has a print stylesheet and a "Print / Save as PDF" button.
- "Download backup" writes one JSON file with every table the user owns, a format version and the export date.
- "Restore backup" previews counts and writes nothing until confirmed. It restores only into an empty workspace and says so; in signed-in mode it uses one new security-invoker RPC that inserts everything in one transaction.
- Domain: serializeBackup / parseBackup with version checks. Tests: round trip, a wrong version rejected, a non-empty workspace refused.

EXECUTION:
- Inspect before editing; match existing conventions and the current visual style.
- Skip review pauses between phases. Stop only for a failing phase, a missing credential, or a high-impact ambiguity, and report it honestly.
- Do not apply the migration to any database, deploy, commit, or push.

VALIDATION:
- `npm test` and `npm run build` pass, recorded as check files tests.md and build.md. Run `npm run lint` and report any errors beyond the 7 pre-existing react-hooks ones.
- Say whether a browser check was run. If you can open the app, check in the filled sample at 320px and desktop width: Budgets by category, the Take-home card, the Planner calendar and badge, a partly paid bill, a debt bill, search, and the period report print preview.
- Ask application-security-engineer, or do the review yourself, against the new migration: RLS on new tables, ownership checks, anon has no execute, restore cannot write into another user's rows. Write the result to projects/kinsenas/.icm/reviews/<date>-features-2-to-8-security.md and create .icm/approvals/security.md with status pending.

FINAL RESPONSE:
One report: completed phases, files changed, checks actually run with results, the migration the user must apply and what it changes in existing data, anything not done and why, and the next recommended action.
START NOW.
```

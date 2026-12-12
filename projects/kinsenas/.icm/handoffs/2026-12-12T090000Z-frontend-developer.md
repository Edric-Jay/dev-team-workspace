---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-12T09:00:00Z
base: ea48bf1
status: reported
---
# Handoff: frontend-developer - features 2 to 8 in one pass

Mode: autonomous one-pass, from `.icm/prompts/features-2-to-8-one-pass.md`. The user's prompt says: "I authorize this task directly, without the requirements and architecture gates. Record this sentence in the handoff. It does not authorize merging, deploying, or setting any gate." It does not authorize applying migrations, committing, pushing or deploying.

## Inputs

- Working (this run): `projects/kinsenas/src/`
- Reference (every run): `agency/roles/frontend-developer.md`
- Reference (every run): `projects/kinsenas/PROJECT.md`
- Reference (this run): `projects/kinsenas/.icm/prompts/feature-backlog.md` items 2 to 8

Do NOT load: other projects, other handoffs, other role files, the whole `docs/` folder.

## Write scope

`projects/kinsenas/src/`
`projects/kinsenas/.icm/`

## Task

Features 2 to 8, in phases:

- [x] Phase 1: category totals (backlog 3)
- [x] Phase 2: planned vs actual take-home (backlog 2)
- [x] Phase 3: partial bill payments (backlog 6)
- [x] Phase 4: bills calendar and due-soon badge (backlog 4)
- [x] Phase 5: debts and installments (backlog 5)
- [x] Phase 6: search and payee suggestions (backlog 8)
- [x] Phase 7: period report and backup (backlog 7)

## Check

`python -I _tools/run_check.py --out projects/kinsenas/.icm/checks/tests.md --cwd projects/kinsenas/src -- npm test`, and the same for `npm run build` into `build.md`. Before the report, run
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-12T090000Z-frontend-developer.md --base ea48bf1`.

## Report

- Completed work: All 7 phases. (1) "By category" card on Budgets with an Expenses / Income switch, share and change from last period, rows linking to filtered Transactions. (2) "Take-home" card on Overview and Planner: planned vs received, difference, income by category, "Set plan" when there is no plan. (3) Partial bill payments: several expenses per due date, "Partly paid" badge with "X of Y paid", "Mark as fully paid" (settled), unlink per payment, skip refused once expenses are linked. (4) List / Calendar switch on the Planner (table with weekday headers, each bill a labelled button) and a due-soon badge on the Planner navigation item (desktop and mobile). (5) Debt mode on bills: amount owed, progress bar, remaining and payments left, "Paid off" bills leave overdue, upcoming and the calendar. (6) Search matches payee, note, category name (case and accent insensitive) and amount (within 1.00); payee suggestions in Add expense and Add income fill the usual category and bucket unless the user changed them. (7) Printable period report at /report with a print stylesheet; JSON backup download; restore with preview into an empty workspace only (local, or one `restore_backup` RPC). The filled sample now has a previous period, freelance income, a partly paid bill and a debt.
- Files modified: new `src/lib/domain/{reports,search,backup}.ts`, `src/components/{reports,bill-calendar,backup,report}.tsx`, `src/app/(workspace)/report/page.tsx`, `src/supabase/migrations/20261213120000_features_2_to_8.sql`, `src/tests/{reports,partial-bills,bill-calendar,debts,search,backup-and-report}.test.ts`; changed `src/lib/domain/{bills,types,mutate,ledger,sample}.ts`, `src/lib/supabase/repository.ts`, `src/components/{screens,dialogs,shell,workspace}.tsx`, `src/tests/{bills,income-and-bills}.test.ts`, `src/README.md`. Records: `.icm/reviews/2026-12-12-features-2-to-8-security.md`, `.icm/approvals/security.md` (pending).
- Tests executed: `npm test` 94 passed (`.icm/checks/tests.md`); `npm run build` passed (`.icm/checks/build.md`), after every phase; `npm run lint` fails on the same 7 react-hooks errors as before this run, none new (`.icm/checks/lint.md`); scope check passed (`.icm/checks/2026-12-12T090000Z-frontend-developer-scope.md`). No browser check was run. The migration was not run against any database.
- Issues encountered: The debt balance logic was built in phase 3 rather than phase 5, because the overdue and upcoming lists need to know when a debt is paid off. Server-side, archived accounts, categories and buckets cannot be chosen by new transactions, so `restore_backup` inserts them active under a temporary name and archives them at the end of the same transaction. Security finding 1 (low, existed before this run): `saved_expenses` and `bucket_period_settings` do not check ownership of referenced rows.
- Next recommended action: Back up Supabase, apply `20261212120000_...` and then `20261213120000_features_2_to_8.sql` on a branch or local Supabase first. Then check in a browser: Budgets by category, Take-home, the Planner calendar and badge, a partly paid bill, a debt, search, and the report's print preview. Decide on `.icm/approvals/security.md`.

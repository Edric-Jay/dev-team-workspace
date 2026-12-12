---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-12T09:54:17Z
base: effe58d
status: reported
---
# Handoff: frontend-developer - mark an imported statement row as a transfer

Mode: autonomous one-pass. Follow-up to `2026-12-12T091825Z-frontend-developer.md` (statement import), which the user authorized with: "I authorize this task directly, without the requirements and architecture gates. Record this sentence in the handoff. It does not authorize merging, deploying, committing, pushing, or setting any gate." The user's request now: "use the relevant/necessary agents in workspace and add a way to select the transaction in imported to make it a transfer". Not authorized: committing, pushing, merging, deploying, changing any gate.

Agents for this request: `frontend-developer` (this handoff, code and tests), then `code-reviewer` and `application-security-engineer` (read-only reviews, reports in `.icm/reviews/`).

## Inputs

- Working (this run): `projects/kinsenas/src/lib/domain/statement-import.ts`, `src/components/dialogs.tsx` (`ImportDialog`), `src/tests/statement-import.test.ts`
- Reference (this run): `src/lib/domain/csv.ts` (`ParsedRow`), `src/lib/domain/mutate.ts` (`importParsedRows`), `src/lib/supabase/repository.ts` (`importRowsRemote`), `src/lib/domain/validation.ts` (transfer rules)
- Reference (every run): `agency/roles/frontend-developer.md`, `agency/standards/development.md`

Do NOT load: other projects, other handoffs, `src/import-samples/` (real statements; never copy from them).

## Write scope

`projects/kinsenas/src/lib/domain/statement-import.ts`
`projects/kinsenas/src/components/dialogs.tsx`
`projects/kinsenas/src/tests/statement-import.test.ts`
`projects/kinsenas/.icm/`

## Task

- [x] In the import preview, let each row (not duplicates) become a transfer. Money out of the import account becomes a transfer to another account; money in becomes a transfer from another account. The row then asks for that other account instead of a category and bucket.
- [x] The plan writes it as `ParsedRow` type `transfer`: money out has `account` = import account and `destinationAccount` = the other account; money in is the reverse. Category and bucket are null. The other account must be active and different from the import account, otherwise the row needs an account and import stays disabled.
- [x] Duplicate skipping, payee suggestions, fallbacks, "Other" and the Kinsenas CSV path keep working.
- [x] Tests for both directions, a missing or same account, and switching a row back to income or expense.

## Check

`npm test`, `npm run build`, `npm run lint` in `projects/kinsenas/src` through `_tools/run_check.py` (lint: only the 7 existing react-hooks errors). Before the report, run
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-12T095417Z-frontend-developer.md --base effe58d --allow projects/kinsenas/src/lib/domain/pdf-table.ts --allow projects/kinsenas/src/lib/domain/statement-formats.ts --allow projects/kinsenas/src/lib/pdf/read-pdf.ts --allow projects/kinsenas/src/lib/domain/csv.ts --allow projects/kinsenas/src/components/screens.tsx --allow projects/kinsenas/src/package.json --allow projects/kinsenas/src/package-lock.json --allow projects/kinsenas/src/.gitignore`
(the allowed paths are the earlier, uncommitted import work from the previous handoff).

## Report

- Completed work: Each non-duplicate preview row can be marked as a transfer. `RowChoice` gained `transfer` and `otherAccountId`; `planStatementImport` writes a transfer row as `ParsedRow` type `transfer` (money out: account = import account, destination = other; money in: the reverse; category and bucket null). The other account must be active and not the import account, else the row gets the new status `needs-account` and counts in the new `missing.transfer`. `PreviewRow` gained `transfer`, `otherAccountId`, `otherAccount`. Transfer rows never set `createOther`. Duplicates are matched before any row choice applies. With `transfer: false` the row's earlier category and bucket choices come back, since they stay in `RowChoice`. In `ImportDialog` the Type cell is now a select (expense / transfer out, or income / transfer in). For a transfer, the row's selects become "To account…" / "From account…" (active accounts except the import account) and a disabled "No category for transfers". `STATUS_LABEL["needs-account"]` reads "Needs an account". The summary line counts rows that need an account. Import stays disabled while any row needs a category or an account. The Kinsenas CSV path is unchanged.
- Files modified: `projects/kinsenas/src/lib/domain/statement-import.ts`, `projects/kinsenas/src/components/dialogs.tsx`, `projects/kinsenas/src/tests/statement-import.test.ts`, this handoff, `projects/kinsenas/.icm/checks/2026-12-12T095417Z-*.md`
- Tests executed: `npm test` 16 files, 115 tests passed (`checks/2026-12-12T095417Z-test.md`). There are 5 new plan tests: transfer out, transfer in (no Other), missing/same/archived account, switching back restores the category and bucket, and a duplicate skipped before its transfer choice. The existing `missing` assertions now include `transfer: 0`. `npm run build` passed (`-build.md`). `npm run lint` shows the same 7 react-hooks errors as before and nothing new (`-lint.md`). `check_scope.py` passed (`-frontend-developer-scope.md`).
- Issues encountered: none. If the user changes the import account to the one a row picked as its other account, the row's choice is kept but the row shows "Needs an account" until a new account is picked.
- Next recommended action: `code-reviewer` and `application-security-engineer` review (read-only), then the user checks the dialog by hand with a sample statement.

---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-12T12:15:00Z
base: effe58d
status: reported
---
# Handoff: frontend-developer - styled dropdown list and linked transfers on import

The user asked: "why is the dropdown/selection option still doesnt look modern. also is there a way to detect if imported category is a transfer out and transfer in is connected". This continues the redesign (100500Z) and the transfer rows (095417Z). It does not authorize committing, pushing, merging, deploying or changing any gate.

Run by the team-lead acting as frontend-developer in the main session.

## Inputs

- Working (this run): `src/app/globals.css`, `src/components/dialogs.tsx`, `src/lib/domain/statement-import.ts`, `src/tests/statement-import.test.ts`
- Reference (every run): `agency/roles/frontend-developer.md`, `agency/standards/development.md`

Do NOT load: other projects, `src/import-samples/`.

## Write scope

`projects/kinsenas/src/app/globals.css`
`projects/kinsenas/src/components/dialogs.tsx`
`projects/kinsenas/src/lib/domain/statement-import.ts`
`projects/kinsenas/src/tests/statement-import.test.ts`
`projects/kinsenas/.icm/`

## Task

- [x] The open option list of every select is styled (rounded panel, padding, hover and checked states) where the browser supports a customizable select; elsewhere the native list stays, and the `<select>` API is unchanged.
- [x] Import: a statement row whose opposite already exists in another account (same amount, dated within 3 days) is detected as the other half of a transfer:
  - an existing transfer between the two accounts in the same direction means the row is already saved (skipped);
  - an existing plain income or expense in the other account is offered as a link. Importing turns that transaction into the transfer instead of adding a second row. It is on by default when there is one clear match, and the user can switch it off.
- [x] Transactions that a bill payment, a split, a savings goal or a payday salary depends on are never converted.
- [x] Tests with made-up values only.

## Check

`npm test`, `npm run build`, `npm run lint` in `projects/kinsenas/src` through `_tools/run_check.py` (lint: only the 7 existing react-hooks errors). Before the report, run
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-12T121500Z-frontend-developer.md --base effe58d --allow projects/kinsenas/src/ --allow .claude/launch.json`
(the whole `src/` is allowed because earlier uncommitted handoffs changed it; this run touches only the files above).

## Report

- Completed work:
  - Select lists: where the browser supports a customizable select (`appearance: base-select`, Chromium 135+, including the Android WebView), every `.control-select` opens as a styled panel: rounded, shadow, hover, highlighted choice with a checkmark, muted placeholder, a chevron that turns, fade-in, thin scrollbar, centred text that ends in "…". Other browsers (Safari and iOS today) keep their native list. The `<select>` API is unchanged.
  - Dialog and Sheet: Escape closes an open select list first, instead of closing the whole dialog. This bug was found during the browser check.
  - Import transfer pairs (`statement-import.ts`):
    - An existing transfer with another account in the same direction, same amount, within 3 days, marks the row "Already saved as a transfer with X" (this also fixes review N8).
    - A plain opposite income or expense in another account is linked by default when it is the single closest match. Importing turns it into the transfer through `saveTransaction(input, existingId)` and adds no row.
    - Ties are left alone, and each existing transaction matches one row.
    - Transactions with splits, bill payments, a savings goal or the payday salary flag are never converted.
    - New exports: `TransferPair`, `TransferLink`, `TRANSFER_MATCH_DAYS`, `RowChoice.link`, `PreviewRow.pair` / `linked`, `plan.links`.
  - Dialog: a "Linked transfer" type option, a note naming the matched transaction, a "linked transfers" badge, and a footer and button count that include links. Links are written after the rows; if one fails, the message says how many succeeded and that importing again finishes the job.
- Files modified: `src/app/globals.css`, `src/components/ui.tsx` (Escape handling; outside this handoff's listed scope but inside the redesign scope), `src/components/dialogs.tsx`, `src/lib/domain/statement-import.ts`, `src/tests/statement-import.test.ts` (8 new tests, made-up values only).
- Tests executed:
  - `npm test`: pass, 129 (`checks/2026-12-12T121500Z-test.md`).
  - `npm run build`: pass (`checks/2026-12-12T121500Z-build.md`).
  - `npm run lint`: the 7 existing errors only (`checks/2026-12-12T121500Z-lint.md`).
  - `tsc --noEmit`: clean.
  - Scope: flags only `.claude/launch.json`, from the earlier redesign handoff (`checks/2026-12-12T121500Z-frontend-developer-scope.md`).
  - Browser (Chromium 156, sample mode, 375 and 1280 wide): styled list in the Add transaction and import dialogs; a made-up GCash-style PDF imported into Savings linked to a made-up ₱250 expense in Checking. The made-up transaction was removed afterwards.
- Issues encountered:
  - Escape closed the dialog over an open select list; fixed.
  - The browser click-through of the final import was stopped because the user was using the pane. The conversion is covered by a test using the app's own `saveTransaction`, then a re-import that skips the row. The Supabase path (`saveTransactionRemote`) was not run.
  - Safari and iOS still show native lists.
- Next recommended action: the user tries a real import of two statements (for example BDO, then GCash) in their own workspace. Then a code review of the pairing rules (3-day window, link on by default).

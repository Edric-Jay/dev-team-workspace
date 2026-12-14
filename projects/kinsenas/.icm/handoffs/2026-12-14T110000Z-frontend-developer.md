---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-14T11:00:00Z
base: 03f8b00
status: reported
---
# Handoff: frontend-developer - savings transfer without a goal

The user asked that a transfer marked "savings contribution" no longer require a savings goal; with no goal it counts to the Savings bucket. This request does not authorize applying migrations, committing, pushing, merging, deploying or changing any gate.

Run by the team-lead acting as frontend-developer in the main session.

## Write scope

`projects/kinsenas/src/components/`
`projects/kinsenas/src/lib/`
`projects/kinsenas/src/tests/`
`projects/kinsenas/src/supabase/migrations/` (new file only; not applied)
`projects/kinsenas/.icm/`

## Check

`npm test`, `npm run build`, `npm run lint` through `_tools/run_check.py` (lint: the 7 existing errors); `npm run build:android`, `npm run apk`; then
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-14T110000Z-frontend-developer.md --base 03f8b00`

## Report

- Completed work:
  - The goal field is now "Savings goal (optional)". Its empty choice reads "No goal: count to Savings", and a hint under it says where the money counts.
  - With no goal, the transfer is saved with the Savings bucket (the active bucket named "Savings") and counts toward that bucket's figures on Budgets. With a goal it counts to the goal as before, and has no bucket.
  - If there is no Savings bucket, it asks for a goal or a bucket named Savings. Editing keeps the bucket the transfer was saved with.
  - The transaction list now labels savings transfers "Saved · <goal or bucket>" instead of "Transfer".
  - New migration `20261215120000_savings_transfer_bucket.sql` lets a transfer carry a bucket when it has no goal. It redefines `private.assert_transaction_shape` and `public.save_ledger_entry`, copied from init with only the transfer rule changed. **Not applied.**
- Files modified: `src/lib/domain/ledger.ts` (savingsBucketOf, isSavingsTransfer, spentForBucket counts savings transfers), `src/lib/domain/mutate.ts`, `src/lib/domain/validation.ts`, `src/components/dialogs.tsx`, `src/components/screens.tsx`, `src/tests/capture-and-categorize.test.ts`; new migration file.
- Tests executed:
  - `npm test` pass, 204 tests, with a new test for the no-goal bucket, the goal case and the validation message.
  - `npm run build` pass; `npm run lint` shows the 7 existing errors only.
  - Browser (sample, 375 px): a ₱777 transfer with savings ticked and no goal saved. The list showed "Saved · Savings", and Budgets showed Savings at ₱777 spent.
  - Both APKs rebuilt and verified.
- Issues encountered:
  - Until the migration is applied, a signed-in save of a no-goal savings transfer is refused by Supabase ("a transfer does not have a category or budget bucket"). Sample mode works now.
  - The Budgets card treats the Savings bucket like a spending limit, so saving more than its target reads "₱337 over" in the warning style.
- Next recommended action: user approval to apply the migration (the payee_rules migration is also still pending), and a decision on the "over" wording for the Savings bucket.

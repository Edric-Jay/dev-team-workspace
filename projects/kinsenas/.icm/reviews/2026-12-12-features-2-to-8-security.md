# Security review: features 2 to 8 migration

Reviewer: application-security-engineer role, done directly from `agency/roles/application-security-engineer.md` (no subagent ran). Reviewed by reading: `src/supabase/migrations/20261213120000_features_2_to_8.sql`, the triggers it relies on in `20261209120000_init.sql` and `20261212120000_income_categories_and_bill_schedules.sql`, and `restoreBackupRemote` in `src/lib/supabase/repository.ts`. The SQL was not executed; the findings below come from reading the code, not from running it.

Gate: `../approvals/security.md` (pending, for the user).

## Scope

- Partial bill payments: dropping the unique (bill_id, occurrence_date) constraint, the "settled" status, the `assert_bill_payment_state` and `freeze_bill_payment` triggers, and the rewritten `assert_bill_payment`.
- Debts: the `bills.principal` column.
- `public.restore_backup(jsonb)`.

No new tables. Row-level security on the existing tables is unchanged.

## Checks

| Check | Result |
|---|---|
| Every new function has `set search_path`; the RPC is `security invoker` | Pass. `restore_backup` is security invoker with `search_path = ''`; trigger functions use `search_path = ''`. |
| anon cannot execute the new RPC | Pass. `revoke all ... from public, anon`, `grant execute ... to authenticated`. |
| Restore writes only the caller's rows | Pass. Every insert sets `user_id` to `auth.uid()`, never a payload value. RLS insert policies check the same thing. The final archive/rename updates filter on `user_id = uid`. |
| Restore cannot overwrite existing rows | Pass. The client gives every row a fresh UUID (`planRestore`), and the RPC only inserts. A colliding id fails on the primary key and rolls back the whole restore; it never updates. |
| Restore cannot link to another user's records | Pass where triggers check ownership: transactions (`assert_transaction_shape`), splits (`assert_split_row`), bill payments (`assert_bill_payment`), bills (`assert_bill_defaults`), category kinds. See finding 1 for the rest. |
| Restore refuses a non-empty workspace | Pass. It checks 8 tables before writing anything, and the client checks the same with `isEmptyWorkspace`. |
| Restore is all or nothing | Pass. It is one function call, so one transaction. Any cast error, constraint or trigger failure rolls everything back. |
| Bill payment state rules hold under concurrent writes | Pass. `assert_bill_payment_state` locks the bill row with `for update` before reading the due date's rows, so two inserts for one bill run one at a time. |
| A settled or skipped row cannot dodge ownership | Pass. `assert_bill_payment` checks the caller and the bill's owner before its early return for skipped and settled rows. |
| Payment rows cannot be moved | Pass. `freeze_bill_payment` rejects updates to bill, date, expense or status. |
| Debt column | Pass. Nullable `numeric(14,2)` with `check (principal is null or principal > 0)`. |

## Findings

1. **Low, existed before this change:** `saved_expenses` and `bucket_period_settings` have no trigger that checks that the referenced account or bucket belongs to the caller. A signed-in user could already insert a row pointing at another user's account or bucket id directly through the table API. Restore adds no new path for this. The foreign key reveals only whether an id exists, and ids are random UUIDs; no data is exposed. Suggested fix, in a later migration: add ownership checks like `assert_split_row` to both tables.
2. **Informational:** the restore temporarily renames archived accounts, categories and buckets (`name #id8`) and inserts them as active, so that restored transactions may reference them. It archives them and restores their names in the same transaction. Nothing outside the transaction ever sees the temporary state.
3. **Informational:** a very large backup runs in one transaction and could take a while. It only affects the caller's own session.

## Not checked

- The migration has not run against Postgres, so the SQL has not been syntax-checked by a database. Run it on a branch or a local Supabase first: `supabase db reset`, or a Supabase branch.
- No penetration test and no browser test.

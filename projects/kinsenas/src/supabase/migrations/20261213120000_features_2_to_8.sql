-- Kinsenas: partial bill payments, debts, and backup restore.
-- Apply after 20261212120000_income_categories_and_bill_schedules.sql. Back up the database first.
-- This file has not been executed against a database in this workspace.
-- Existing rows are kept: every existing payment stays "paid" or "skipped", and every bill has no principal.

begin;

-- ---------------------------------------------------------------------------
-- Partial bill payments: a due date can have several linked expenses.
-- "paid" links one expense (an expense still pays at most one due date).
-- "skipped" means not owed; "settled" closes a partly paid due date below the expected amount.
-- ---------------------------------------------------------------------------

alter table public.bill_payments drop constraint if exists bill_payments_bill_id_occurrence_date_key;

alter table public.bill_payments drop constraint if exists bill_payments_status_check;
alter table public.bill_payments add constraint bill_payments_status_check check (
  (status = 'paid' and transaction_id is not null and period_start is not null)
  or (status in ('skipped', 'settled') and transaction_id is null and period_start is null)
);

-- At most one skipped or settled row per due date.
create unique index if not exists bill_payments_closing_unique
  on public.bill_payments (bill_id, occurrence_date) where status in ('skipped', 'settled');

create index if not exists bill_payments_bill_date_idx on public.bill_payments (bill_id, occurrence_date);

-- Ownership, expense type and period checks. Skipped and settled rows have no expense to check.
create or replace function private.assert_bill_payment()
returns trigger
language plpgsql
set search_path = ''
as $fn$
declare
  tx_type text;
  next_payday date;
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'not authorized';
  end if;
  if not exists (select 1 from public.bills b where b.id = new.bill_id and b.user_id = new.user_id) then
    raise exception 'bill not found';
  end if;
  if new.status in ('skipped', 'settled') then
    return new;
  end if;

  select t.type into tx_type from public.transactions t where t.id = new.transaction_id and t.user_id = new.user_id;
  if tx_type is null then
    raise exception 'expense not found';
  end if;
  if tx_type <> 'expense' then
    raise exception 'a bill is paid with an expense';
  end if;

  -- period_start must be the payday period that contains the due date.
  if not exists (
    select 1 from public.payday_dates d
    where d.user_id = new.user_id and d.payday_date = new.period_start and d.payday_date <= new.occurrence_date
  ) then
    raise exception 'period does not contain this due date';
  end if;
  select min(d.payday_date) into next_payday
  from public.payday_dates d
  where d.user_id = new.user_id and d.payday_date > new.period_start;
  if next_payday is null or next_payday <= new.occurrence_date then
    raise exception 'period does not contain this due date';
  end if;
  return new;
end;
$fn$;

-- The state rules for one due date. The bill row is locked so two writes to one bill run one at a time.
create or replace function private.assert_bill_payment_state()
returns trigger
language plpgsql
set search_path = ''
as $fn$
declare
  expected numeric(14, 2);
  paid_total numeric(14, 2);
  closing_count integer;
  paid_count integer;
begin
  select b.expected_amount into expected
  from public.bills b
  where b.id = new.bill_id and b.user_id = new.user_id
  for update;
  if expected is null then
    raise exception 'bill not found';
  end if;

  select
    count(*) filter (where p.status in ('skipped', 'settled')),
    count(*) filter (where p.status = 'paid'),
    coalesce(sum(t.amount) filter (where p.status = 'paid'), 0)
  into closing_count, paid_count, paid_total
  from public.bill_payments p
  left join public.transactions t on t.id = p.transaction_id
  where p.bill_id = new.bill_id and p.occurrence_date = new.occurrence_date and p.id <> new.id;

  if closing_count > 0 then
    raise exception 'that due date is already skipped or marked fully paid';
  end if;
  if new.status = 'skipped' and paid_count > 0 then
    raise exception 'expenses are linked to that due date';
  end if;
  if new.status = 'settled' and (paid_count = 0 or paid_total >= expected) then
    raise exception 'only a partly paid due date can be marked as fully paid';
  end if;
  if new.status = 'paid' and paid_total >= expected then
    raise exception 'that due date is already paid';
  end if;
  return new;
end;
$fn$;

drop trigger if exists bill_payments_state on public.bill_payments;
create trigger bill_payments_state
  before insert on public.bill_payments
  for each row execute function private.assert_bill_payment_state();

-- Payment rows are inserted and deleted, never moved to another bill, date or expense.
create or replace function private.freeze_bill_payment()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  if new.bill_id is distinct from old.bill_id
    or new.occurrence_date is distinct from old.occurrence_date
    or new.transaction_id is distinct from old.transaction_id
    or new.status is distinct from old.status then
    raise exception 'bill payments cannot be changed; remove and add them again';
  end if;
  return new;
end;
$fn$;

drop trigger if exists bill_payments_freeze on public.bill_payments;
create trigger bill_payments_freeze
  before update on public.bill_payments
  for each row execute function private.freeze_bill_payment();

-- ---------------------------------------------------------------------------
-- Debts and installments: an optional amount owed on a bill.
-- The remaining balance is derived (principal minus linked paid expenses), so nothing else is stored.
-- ---------------------------------------------------------------------------

alter table public.bills add column if not exists principal numeric(14, 2);
alter table public.bills drop constraint if exists bills_principal_positive;
alter table public.bills add constraint bills_principal_positive check (principal is null or principal > 0);

-- ---------------------------------------------------------------------------
-- Restore a backup into an empty workspace, in one transaction: every row or none.
-- Security invoker: row-level security and every trigger above still apply, and user_id is always the caller.
-- The app gives every row a fresh id before calling, so a restore cannot reach any existing row.
-- ---------------------------------------------------------------------------

create or replace function public.restore_backup(payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if jsonb_typeof(payload) is distinct from 'object' then
    raise exception 'invalid backup';
  end if;
  if exists (select 1 from public.accounts where user_id = uid)
    or exists (select 1 from public.transactions where user_id = uid)
    or exists (select 1 from public.bills where user_id = uid)
    or exists (select 1 from public.savings_goals where user_id = uid)
    or exists (select 1 from public.payday_plans where user_id = uid)
    or exists (select 1 from public.bucket_period_settings where user_id = uid)
    or exists (select 1 from public.payday_dates where user_id = uid)
    or exists (select 1 from public.saved_expenses where user_id = uid) then
    raise exception 'restore works only into an empty workspace';
  end if;

  -- Currency first: the first money row locks it.
  update public.profiles set currency = payload->>'currency' where user_id = uid;

  insert into public.payday_dates (user_id, payday_date)
  select uid, value::date from jsonb_array_elements_text(coalesce(payload->'paydays', '[]'::jsonb));

  -- Archived rows go in active under a temporary name, so the restored transactions may use them,
  -- and are archived with their own name at the end.
  insert into public.categories (id, user_id, name, kind, archived)
  select r.id, uid, case when r.archived then left(r.name, 60) || ' #' || left(r.id::text, 8) else r.name end, r.kind, false
  from jsonb_to_recordset(coalesce(payload->'categories', '[]'::jsonb)) as r(id uuid, name text, kind text, archived boolean);

  insert into public.buckets (id, user_id, name, archived)
  select r.id, uid, case when r.archived then left(r.name, 60) || ' #' || left(r.id::text, 8) else r.name end, false
  from jsonb_to_recordset(coalesce(payload->'buckets', '[]'::jsonb)) as r(id uuid, name text, archived boolean);

  insert into public.accounts (id, user_id, name, type, opening_balance, archived)
  select r.id, uid, case when r.archived then left(r.name, 60) || ' #' || left(r.id::text, 8) else r.name end, r.type, r.opening_balance, false
  from jsonb_to_recordset(coalesce(payload->'accounts', '[]'::jsonb))
    as r(id uuid, name text, type text, opening_balance numeric, archived boolean);

  insert into public.savings_goals (id, user_id, name, target_amount, saved_amount, target_date)
  select r.id, uid, r.name, r.target_amount, 0, r.target_date
  from jsonb_to_recordset(coalesce(payload->'savings_goals', '[]'::jsonb))
    as r(id uuid, name text, target_amount numeric, saved_amount numeric, target_date date);

  insert into public.bucket_period_settings (id, user_id, bucket_id, period_start, limit_amount, rollover_enabled)
  select r.id, uid, r.bucket_id, r.period_start, r.limit_amount, r.rollover_enabled
  from jsonb_to_recordset(coalesce(payload->'bucket_period_settings', '[]'::jsonb))
    as r(id uuid, bucket_id uuid, period_start date, limit_amount numeric, rollover_enabled boolean);

  insert into public.transactions (
    id, user_id, type, amount, txn_date, account_id, destination_account_id, category_id, bucket_id,
    payee, note, savings_goal_id, payday_salary, created_at
  )
  select r.id, uid, r.type, r.amount, r.txn_date, r.account_id, r.destination_account_id, r.category_id, r.bucket_id,
    coalesce(r.payee, ''), coalesce(r.note, ''), r.savings_goal_id, coalesce(r.payday_salary, false), coalesce(r.created_at, now())
  from jsonb_to_recordset(coalesce(payload->'transactions', '[]'::jsonb))
    as r(id uuid, type text, amount numeric, txn_date date, account_id uuid, destination_account_id uuid, category_id uuid,
      bucket_id uuid, payee text, note text, savings_goal_id uuid, payday_salary boolean, created_at timestamptz);

  insert into public.transaction_splits (id, user_id, transaction_id, category_id, bucket_id, amount)
  select r.id, uid, r.transaction_id, r.category_id, r.bucket_id, r.amount
  from jsonb_to_recordset(coalesce(payload->'transaction_splits', '[]'::jsonb))
    as r(id uuid, transaction_id uuid, category_id uuid, bucket_id uuid, amount numeric);

  insert into public.saved_expenses (id, user_id, amount, account_id, category_id, bucket_id, payee)
  select r.id, uid, r.amount, r.account_id, r.category_id, r.bucket_id, coalesce(r.payee, '')
  from jsonb_to_recordset(coalesce(payload->'saved_expenses', '[]'::jsonb))
    as r(id uuid, amount numeric, account_id uuid, category_id uuid, bucket_id uuid, payee text);

  insert into public.bills (
    id, user_id, name, expected_amount, first_due_date, interval_unit, interval_count, end_after, end_date,
    account_id, category_id, bucket_id, principal
  )
  select r.id, uid, r.name, r.expected_amount, r.first_due_date, r.interval_unit, r.interval_count, r.end_after, r.end_date,
    r.account_id, r.category_id, r.bucket_id, r.principal
  from jsonb_to_recordset(coalesce(payload->'bills', '[]'::jsonb))
    as r(id uuid, name text, expected_amount numeric, first_due_date date, interval_unit text, interval_count integer,
      end_after integer, end_date date, account_id uuid, category_id uuid, bucket_id uuid, principal numeric);

  -- In the order given: paid rows before the settled rows that close them.
  insert into public.bill_payments (id, user_id, bill_id, occurrence_date, status, transaction_id, period_start)
  select (e.item->>'id')::uuid, uid, (e.item->>'bill_id')::uuid, (e.item->>'occurrence_date')::date, e.item->>'status',
    nullif(e.item->>'transaction_id', '')::uuid, nullif(e.item->>'period_start', '')::date
  from jsonb_array_elements(coalesce(payload->'bill_payments', '[]'::jsonb)) with ordinality as e(item, n)
  order by e.n;

  insert into public.payday_plans (user_id, period_start, planned_take_home)
  select uid, r.period_start, r.planned_take_home
  from jsonb_to_recordset(coalesce(payload->'payday_plans', '[]'::jsonb)) as r(period_start date, planned_take_home numeric);

  -- The savings trigger added each restored transfer to its goal; set the saved amounts from the backup.
  update public.savings_goals g
  set saved_amount = r.saved_amount
  from jsonb_to_recordset(coalesce(payload->'savings_goals', '[]'::jsonb)) as r(id uuid, saved_amount numeric)
  where g.id = r.id and g.user_id = uid;

  update public.categories c set archived = true, name = r.name
  from jsonb_to_recordset(coalesce(payload->'categories', '[]'::jsonb)) as r(id uuid, name text, archived boolean)
  where c.id = r.id and c.user_id = uid and r.archived;

  update public.buckets b set archived = true, name = r.name
  from jsonb_to_recordset(coalesce(payload->'buckets', '[]'::jsonb)) as r(id uuid, name text, archived boolean)
  where b.id = r.id and b.user_id = uid and r.archived;

  update public.accounts a set archived = true, name = r.name
  from jsonb_to_recordset(coalesce(payload->'accounts', '[]'::jsonb)) as r(id uuid, name text, archived boolean)
  where a.id = r.id and a.user_id = uid and r.archived;
end;
$fn$;

revoke all on function public.restore_backup(jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb) to authenticated;

-- private.* functions created above keep the schema-wide grants from the first migration.
revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

commit;

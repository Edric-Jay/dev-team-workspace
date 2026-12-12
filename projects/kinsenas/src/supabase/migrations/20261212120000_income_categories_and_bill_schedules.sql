-- Income and expense categories, bill frequency and duration, and bill-payment integrity.
-- Apply after 20261210120000_default_currency_php.sql. Run it once, as the database owner
-- (the Supabase SQL editor or `supabase db push`). It rewrites existing rows, so back up first.

begin;

-- ---------------------------------------------------------------------------
-- 1. Categories get a kind: income or expense.
-- ---------------------------------------------------------------------------

alter table public.categories
  add column if not exists kind text not null default 'expense';
alter table public.categories drop constraint if exists categories_kind_check;
alter table public.categories
  add constraint categories_kind_check check (kind in ('income', 'expense'));

drop index if exists public.categories_active_name_idx;
create unique index categories_active_name_idx
  on public.categories (user_id, kind, lower(name)) where archived = false;

-- Existing rows: the triggers on transactions check auth.uid(), which is empty in a migration.
alter table public.transactions disable trigger user;
alter table public.transaction_splits disable trigger user;

-- A category used only by income becomes an income category.
update public.categories c
set kind = 'income'
where exists (select 1 from public.transactions t where t.category_id = c.id and t.type = 'income')
  and not exists (select 1 from public.transactions t where t.category_id = c.id and t.type = 'expense')
  and not exists (select 1 from public.transaction_splits s where s.category_id = c.id)
  and not exists (select 1 from public.saved_expenses e where e.category_id = c.id);

-- A category used by both gets an income twin; income rows move to the twin.
create temporary table category_twins on commit drop as
select c.id as old_id, gen_random_uuid() as new_id, c.user_id, c.name, c.archived
from public.categories c
where c.kind = 'expense'
  and exists (select 1 from public.transactions t where t.category_id = c.id and t.type = 'income');

-- The twin copies the archived flag, so an archived twin never collides with an active name.
insert into public.categories (id, user_id, name, kind, archived)
select new_id, user_id, name, 'income', archived from category_twins;

update public.transactions t
set category_id = tw.new_id
from category_twins tw
where t.category_id = tw.old_id and t.type = 'income';

alter table public.transactions enable trigger user;
alter table public.transaction_splits enable trigger user;

-- Default income categories for every existing workspace. New workspaces are seeded by the app.
insert into public.categories (user_id, name, kind)
select p.user_id, seed.name, 'income'
from public.profiles p
cross join (values ('Salary'), ('Freelance'), ('Business'), ('Allowance'), ('Refund'), ('Interest'), ('Gift'), ('Other income')) as seed(name)
where not exists (
  select 1 from public.categories c
  where c.user_id = p.user_id and c.kind = 'income' and lower(c.name) = lower(seed.name) and not c.archived
);

-- A category's kind is fixed once created.
create or replace function private.lock_category_kind()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  if new.kind is distinct from old.kind then
    raise exception 'a category cannot change between income and expense';
  end if;
  return new;
end;
$fn$;

drop trigger if exists categories_lock_kind on public.categories;
create trigger categories_lock_kind
  before update on public.categories
  for each row execute function private.lock_category_kind();

-- Income uses income categories; expenses, splits, saved expenses and bills use expense categories.
create or replace function private.assert_category_kind()
returns trigger
language plpgsql
set search_path = ''
as $fn$
declare
  wanted text;
  actual text;
begin
  if new.category_id is null then
    return new;
  end if;
  if tg_table_name = 'transactions' then
    if new.type = 'transfer' then
      return new;
    end if;
    wanted := case when new.type = 'income' then 'income' else 'expense' end;
  else
    wanted := 'expense';
  end if;
  select c.kind into actual from public.categories c where c.id = new.category_id and c.user_id = new.user_id;
  if actual is null then
    raise exception 'category not found';
  end if;
  if actual <> wanted then
    raise exception '% needs an % category', case when wanted = 'income' then 'income' else 'an expense' end, wanted;
  end if;
  return new;
end;
$fn$;

drop trigger if exists transactions_category_kind on public.transactions;
create trigger transactions_category_kind
  before insert or update on public.transactions
  for each row execute function private.assert_category_kind();

drop trigger if exists transaction_splits_category_kind on public.transaction_splits;
create trigger transaction_splits_category_kind
  before insert or update on public.transaction_splits
  for each row execute function private.assert_category_kind();

drop trigger if exists saved_expenses_category_kind on public.saved_expenses;
create trigger saved_expenses_category_kind
  before insert or update on public.saved_expenses
  for each row execute function private.assert_category_kind();

-- ---------------------------------------------------------------------------
-- 2. Saved expenses: pinning the same expense twice keeps one.
-- ---------------------------------------------------------------------------

delete from public.saved_expenses e
using public.saved_expenses keep
where e.user_id = keep.user_id
  and e.amount = keep.amount
  and e.account_id = keep.account_id
  and e.category_id = keep.category_id
  and e.bucket_id = keep.bucket_id
  and lower(btrim(e.payee)) = lower(btrim(keep.payee))
  and (keep.created_at, keep.id) < (e.created_at, e.id);

create or replace function private.skip_duplicate_saved_expense()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  if exists (
    select 1 from public.saved_expenses e
    where e.user_id = new.user_id
      and e.amount = new.amount
      and e.account_id = new.account_id
      and e.category_id = new.category_id
      and e.bucket_id = new.bucket_id
      and lower(btrim(e.payee)) = lower(btrim(new.payee))
  ) then
    return null;
  end if;
  return new;
end;
$fn$;

drop trigger if exists saved_expenses_skip_duplicate on public.saved_expenses;
create trigger saved_expenses_skip_duplicate
  before insert on public.saved_expenses
  for each row execute function private.skip_duplicate_saved_expense();

-- ---------------------------------------------------------------------------
-- 3. Bills: repeat every N weeks, months or years; end after N payments or on a date;
--    default account, expense category and budget bucket for paying them.
-- ---------------------------------------------------------------------------

alter table public.bills
  add column if not exists interval_unit text,
  add column if not exists interval_count integer not null default 1,
  add column if not exists end_after integer,
  add column if not exists end_date date,
  add column if not exists account_id uuid references public.accounts (id) on delete set null,
  add column if not exists category_id uuid references public.categories (id) on delete set null,
  add column if not exists bucket_id uuid references public.buckets (id) on delete set null;

update public.bills
set interval_unit = case repeat
  when 'weekly' then 'week'
  when 'monthly' then 'month'
  when 'yearly' then 'year'
  else 'once'
end
where interval_unit is null;

alter table public.bills alter column interval_unit set not null;
alter table public.bills drop column if exists repeat;

alter table public.bills drop constraint if exists bills_schedule_check;
alter table public.bills add constraint bills_schedule_check check (
  interval_unit in ('once', 'week', 'month', 'year')
  and interval_count between 1 and 52
  and (end_after is null or end_after between 1 and 600)
  and (end_after is null or end_date is null)
  and (end_date is null or end_date >= first_due_date)
  and (interval_unit <> 'once' or (interval_count = 1 and end_after is null and end_date is null))
);

create index if not exists bills_account_idx on public.bills (account_id);
create index if not exists bills_category_idx on public.bills (category_id);
create index if not exists bills_bucket_idx on public.bills (bucket_id);

create or replace function private.assert_bill_defaults()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  if new.account_id is not null and not exists (
    select 1 from public.accounts a where a.id = new.account_id and a.user_id = new.user_id
  ) then
    raise exception 'default account not found';
  end if;
  if new.bucket_id is not null and not exists (
    select 1 from public.buckets b where b.id = new.bucket_id and b.user_id = new.user_id
  ) then
    raise exception 'default budget bucket not found';
  end if;
  return new;
end;
$fn$;

drop trigger if exists bills_defaults on public.bills;
create trigger bills_defaults
  before insert or update on public.bills
  for each row execute function private.assert_bill_defaults();

drop trigger if exists bills_category_kind on public.bills;
create trigger bills_category_kind
  before insert or update on public.bills
  for each row execute function private.assert_category_kind();

-- ---------------------------------------------------------------------------
-- 4. Bill payments: paid (one expense, once) or skipped (no expense); owned rows only.
-- ---------------------------------------------------------------------------

alter table public.bill_payments
  add column if not exists status text not null default 'paid';
alter table public.bill_payments alter column transaction_id drop not null;
alter table public.bill_payments alter column period_start drop not null;

alter table public.bill_payments drop constraint if exists bill_payments_status_check;
alter table public.bill_payments add constraint bill_payments_status_check check (
  (status = 'paid' and transaction_id is not null and period_start is not null)
  or (status = 'skipped' and transaction_id is null and period_start is null)
);

-- One expense pays one bill occurrence. Earlier duplicate links keep the oldest; the expenses stay.
delete from public.bill_payments p
using public.bill_payments keep
where p.transaction_id = keep.transaction_id
  and (keep.occurrence_date, keep.id) < (p.occurrence_date, p.id);

-- Links to an entry that is not an expense are dropped.
delete from public.bill_payments p
using public.transactions t
where p.transaction_id = t.id and t.type <> 'expense';

create unique index if not exists bill_payments_transaction_unique
  on public.bill_payments (transaction_id) where transaction_id is not null;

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
  if new.status = 'skipped' then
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

drop trigger if exists bill_payments_assert on public.bill_payments;
create trigger bill_payments_assert
  before insert or update on public.bill_payments
  for each row execute function private.assert_bill_payment();

-- An entry edited from expense into income or a transfer stops paying its bill.
create or replace function private.unlink_bill_when_not_expense()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  if new.type <> 'expense' and old.type = 'expense' then
    delete from public.bill_payments p where p.transaction_id = new.id and p.user_id = new.user_id;
  end if;
  return new;
end;
$fn$;

drop trigger if exists transactions_unlink_bill on public.transactions;
create trigger transactions_unlink_bill
  after update on public.transactions
  for each row execute function private.unlink_bill_when_not_expense();

-- Record an expense and link it to a bill due date in one transaction: both rows or neither.
create or replace function public.pay_bill(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $fn$
declare
  uid uuid := (select auth.uid());
  entry jsonb := payload->'entry';
  entry_id uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if jsonb_typeof(entry) is distinct from 'object' or entry->>'type' is distinct from 'expense' then
    raise exception 'a bill is paid with an expense';
  end if;
  if nullif(entry->>'id', '') is not null then
    raise exception 'pay_bill creates a new expense';
  end if;
  entry_id := public.save_ledger_entry(entry - 'pin');
  insert into public.bill_payments (user_id, bill_id, occurrence_date, status, transaction_id, period_start)
  values (
    uid,
    (payload->>'bill_id')::uuid,
    (payload->>'occurrence_date')::date,
    'paid',
    entry_id,
    (payload->>'period_start')::date
  );
  return entry_id;
end;
$fn$;

revoke all on function public.pay_bill(jsonb) from public, anon;
grant execute on function public.pay_bill(jsonb) to authenticated;

commit;

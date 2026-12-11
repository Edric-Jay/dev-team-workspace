-- Payday Budget schema. This file is the source of truth for Postgres.
-- It has not been executed against a database in this workspace.
-- Apply it in the Supabase SQL editor, or with the Supabase CLI, after you create a project.
-- Dates that represent paydays, transactions, and bills use the date type, not timestamptz.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  currency text not null default 'PHP' check (currency ~ '^[A-Z]{3}$'),
  currency_locked boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  type text not null check (type in ('debit', 'credit', 'ewallet', 'cash', 'other')),
  opening_balance numeric(14, 2) not null,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.payday_schedules (
  user_id uuid primary key references auth.users (id) on delete cascade,
  frequency text not null check (frequency in ('weekly', 'biweekly', 'twice_monthly')),
  anchor_date date,
  day1 integer,
  day2 integer,
  constraint payday_schedules_shape check (
    (
      frequency in ('weekly', 'biweekly')
      and anchor_date is not null
      and day1 is null
      and day2 is null
    )
    or (
      frequency = 'twice_monthly'
      and anchor_date is null
      and day1 between 1 and 31
      and day2 between 1 and 31
      and day1 <> day2
    )
  )
);

create table public.buckets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.bucket_period_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket_id uuid not null references public.buckets (id) on delete cascade,
  period_start date not null,
  limit_amount numeric(14, 2) not null default 0 check (limit_amount >= 0),
  rollover_enabled boolean not null default false,
  unique (bucket_id, period_start)
);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  target_amount numeric(14, 2) not null check (target_amount > 0),
  saved_amount numeric(14, 2) not null default 0,
  target_date date,
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount numeric(14, 2) not null check (amount > 0),
  txn_date date not null,
  account_id uuid not null references public.accounts (id) on delete restrict,
  destination_account_id uuid references public.accounts (id) on delete restrict,
  category_id uuid references public.categories (id) on delete restrict,
  bucket_id uuid references public.buckets (id) on delete restrict,
  payee text not null default '' check (char_length(payee) <= 200),
  note text not null default '' check (char_length(note) <= 2000),
  savings_goal_id uuid references public.savings_goals (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.transaction_splits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  bucket_id uuid not null references public.buckets (id) on delete restrict,
  amount numeric(14, 2) not null check (amount > 0)
);

create table public.saved_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  account_id uuid not null references public.accounts (id) on delete restrict,
  category_id uuid not null references public.categories (id) on delete restrict,
  bucket_id uuid not null references public.buckets (id) on delete restrict,
  payee text not null default '' check (char_length(payee) <= 200),
  created_at timestamptz not null default now()
);

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  expected_amount numeric(14, 2) not null check (expected_amount > 0),
  first_due_date date not null,
  repeat text not null check (repeat in ('once', 'weekly', 'monthly', 'yearly')),
  created_at timestamptz not null default now()
);

create table public.bill_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  bill_id uuid not null references public.bills (id) on delete cascade,
  occurrence_date date not null,
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  period_start date not null,
  unique (bill_id, occurrence_date)
);

create table public.payday_plans (
  user_id uuid not null references auth.users (id) on delete cascade,
  period_start date not null,
  planned_take_home numeric(14, 2) not null check (planned_take_home >= 0),
  spending_target numeric(14, 2) not null check (spending_target >= 0),
  saving_target numeric(14, 2) not null check (saving_target >= 0),
  primary key (user_id, period_start),
  constraint payday_plans_balanced check (spending_target + saving_target = planned_take_home)
);

create unique index categories_active_name_idx on public.categories (user_id, lower(name)) where archived = false;
create unique index accounts_active_name_idx on public.accounts (user_id, lower(name)) where archived = false;
create unique index buckets_active_name_idx on public.buckets (user_id, lower(name)) where archived = false;
create index categories_user_id_idx on public.categories (user_id);
create index accounts_user_id_idx on public.accounts (user_id);
create index buckets_user_id_idx on public.buckets (user_id);
create index bucket_period_settings_user_period_idx on public.bucket_period_settings (user_id, period_start);
create index bucket_period_settings_bucket_idx on public.bucket_period_settings (bucket_id);
create index savings_goals_user_id_idx on public.savings_goals (user_id);
create index transactions_user_date_idx on public.transactions (user_id, txn_date);
create index transactions_account_idx on public.transactions (account_id);
create index transactions_destination_idx on public.transactions (destination_account_id);
create index transactions_category_idx on public.transactions (category_id);
create index transactions_bucket_idx on public.transactions (bucket_id);
create index transaction_splits_transaction_idx on public.transaction_splits (transaction_id);
create index transaction_splits_user_idx on public.transaction_splits (user_id);
create index saved_expenses_user_idx on public.saved_expenses (user_id);
create index bills_user_idx on public.bills (user_id);
create index bill_payments_user_idx on public.bill_payments (user_id);
create index bill_payments_transaction_idx on public.bill_payments (transaction_id);

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
revoke all on table public.profiles from anon;
grant select, insert, update, delete on table public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy profiles_insert on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy profiles_update on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy profiles_delete on public.profiles for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.categories enable row level security;
alter table public.categories force row level security;
revoke all on table public.categories from anon;
grant select, insert, update, delete on table public.categories to authenticated;
create policy categories_select on public.categories for select to authenticated using ((select auth.uid()) = user_id);
create policy categories_insert on public.categories for insert to authenticated with check ((select auth.uid()) = user_id);
create policy categories_update on public.categories for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy categories_delete on public.categories for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.accounts enable row level security;
alter table public.accounts force row level security;
revoke all on table public.accounts from anon;
grant select, insert, update, delete on table public.accounts to authenticated;
create policy accounts_select on public.accounts for select to authenticated using ((select auth.uid()) = user_id);
create policy accounts_insert on public.accounts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy accounts_update on public.accounts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy accounts_delete on public.accounts for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.payday_schedules enable row level security;
alter table public.payday_schedules force row level security;
revoke all on table public.payday_schedules from anon;
grant select, insert, update, delete on table public.payday_schedules to authenticated;
create policy payday_schedules_select on public.payday_schedules for select to authenticated using ((select auth.uid()) = user_id);
create policy payday_schedules_insert on public.payday_schedules for insert to authenticated with check ((select auth.uid()) = user_id);
create policy payday_schedules_update on public.payday_schedules for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy payday_schedules_delete on public.payday_schedules for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.buckets enable row level security;
alter table public.buckets force row level security;
revoke all on table public.buckets from anon;
grant select, insert, update, delete on table public.buckets to authenticated;
create policy buckets_select on public.buckets for select to authenticated using ((select auth.uid()) = user_id);
create policy buckets_insert on public.buckets for insert to authenticated with check ((select auth.uid()) = user_id);
create policy buckets_update on public.buckets for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy buckets_delete on public.buckets for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.bucket_period_settings enable row level security;
alter table public.bucket_period_settings force row level security;
revoke all on table public.bucket_period_settings from anon;
grant select, insert, update, delete on table public.bucket_period_settings to authenticated;
create policy bucket_period_settings_select on public.bucket_period_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy bucket_period_settings_insert on public.bucket_period_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy bucket_period_settings_update on public.bucket_period_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy bucket_period_settings_delete on public.bucket_period_settings for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.savings_goals enable row level security;
alter table public.savings_goals force row level security;
revoke all on table public.savings_goals from anon;
grant select, insert, update, delete on table public.savings_goals to authenticated;
create policy savings_goals_select on public.savings_goals for select to authenticated using ((select auth.uid()) = user_id);
create policy savings_goals_insert on public.savings_goals for insert to authenticated with check ((select auth.uid()) = user_id);
create policy savings_goals_update on public.savings_goals for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy savings_goals_delete on public.savings_goals for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.transactions enable row level security;
alter table public.transactions force row level security;
revoke all on table public.transactions from anon;
grant select, insert, update, delete on table public.transactions to authenticated;
create policy transactions_select on public.transactions for select to authenticated using ((select auth.uid()) = user_id);
create policy transactions_insert on public.transactions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy transactions_update on public.transactions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy transactions_delete on public.transactions for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.transaction_splits enable row level security;
alter table public.transaction_splits force row level security;
revoke all on table public.transaction_splits from anon;
grant select, insert, update, delete on table public.transaction_splits to authenticated;
create policy transaction_splits_select on public.transaction_splits for select to authenticated using ((select auth.uid()) = user_id);
create policy transaction_splits_insert on public.transaction_splits for insert to authenticated with check ((select auth.uid()) = user_id);
create policy transaction_splits_update on public.transaction_splits for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy transaction_splits_delete on public.transaction_splits for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.saved_expenses enable row level security;
alter table public.saved_expenses force row level security;
revoke all on table public.saved_expenses from anon;
grant select, insert, update, delete on table public.saved_expenses to authenticated;
create policy saved_expenses_select on public.saved_expenses for select to authenticated using ((select auth.uid()) = user_id);
create policy saved_expenses_insert on public.saved_expenses for insert to authenticated with check ((select auth.uid()) = user_id);
create policy saved_expenses_update on public.saved_expenses for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy saved_expenses_delete on public.saved_expenses for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.bills enable row level security;
alter table public.bills force row level security;
revoke all on table public.bills from anon;
grant select, insert, update, delete on table public.bills to authenticated;
create policy bills_select on public.bills for select to authenticated using ((select auth.uid()) = user_id);
create policy bills_insert on public.bills for insert to authenticated with check ((select auth.uid()) = user_id);
create policy bills_update on public.bills for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy bills_delete on public.bills for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.bill_payments enable row level security;
alter table public.bill_payments force row level security;
revoke all on table public.bill_payments from anon;
grant select, insert, update, delete on table public.bill_payments to authenticated;
create policy bill_payments_select on public.bill_payments for select to authenticated using ((select auth.uid()) = user_id);
create policy bill_payments_insert on public.bill_payments for insert to authenticated with check ((select auth.uid()) = user_id);
create policy bill_payments_update on public.bill_payments for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy bill_payments_delete on public.bill_payments for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.payday_plans enable row level security;
alter table public.payday_plans force row level security;
revoke all on table public.payday_plans from anon;
grant select, insert, update, delete on table public.payday_plans to authenticated;
create policy payday_plans_select on public.payday_plans for select to authenticated using ((select auth.uid()) = user_id);
create policy payday_plans_insert on public.payday_plans for insert to authenticated with check ((select auth.uid()) = user_id);
create policy payday_plans_update on public.payday_plans for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy payday_plans_delete on public.payday_plans for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function private.guard_currency()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'not authorized';
  end if;
  if old.currency_locked and new.currency is distinct from old.currency then
    raise exception 'existing records are denominated in that currency and this app does not convert them';
  end if;
  if old.currency_locked then
    new.currency_locked := true;
  end if;
  return new;
end;
$fn$;

create trigger profiles_guard_currency
before update on public.profiles
for each row execute function private.guard_currency();

create or replace function private.lock_currency()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
begin
  update public.profiles
  set currency_locked = true
  where user_id = coalesce(new.user_id, old.user_id)
    and currency_locked = false;
  return coalesce(new, old);
end;
$fn$;

create trigger accounts_lock_currency after insert on public.accounts
for each row execute function private.lock_currency();
create trigger transactions_lock_currency after insert on public.transactions
for each row execute function private.lock_currency();
create trigger bills_lock_currency after insert on public.bills
for each row execute function private.lock_currency();
create trigger bucket_limits_lock_currency after insert on public.bucket_period_settings
for each row execute function private.lock_currency();
create trigger plans_lock_currency after insert on public.payday_plans
for each row execute function private.lock_currency();
create trigger goals_lock_currency after insert on public.savings_goals
for each row execute function private.lock_currency();

create or replace function private.assert_transaction_shape()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  acc_archived boolean;
  dest_archived boolean;
  cat_archived boolean;
  bucket_archived boolean;
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'not authorized';
  end if;

  select a.archived into acc_archived
  from public.accounts a
  where a.id = new.account_id and a.user_id = new.user_id;
  if not found then
    raise exception 'account not found';
  end if;
  if acc_archived and (tg_op = 'INSERT' or new.account_id is distinct from old.account_id) then
    raise exception 'archived accounts cannot be chosen';
  end if;

  if new.type = 'transfer' then
    if new.destination_account_id is null or new.destination_account_id = new.account_id then
      raise exception 'transfer requires a different destination account';
    end if;
    select a.archived into dest_archived
    from public.accounts a
    where a.id = new.destination_account_id and a.user_id = new.user_id;
    if not found then
      raise exception 'destination account not found';
    end if;
    if dest_archived and (tg_op = 'INSERT' or new.destination_account_id is distinct from old.destination_account_id) then
      raise exception 'archived accounts cannot be chosen';
    end if;
    if new.category_id is not null or new.bucket_id is not null then
      raise exception 'a transfer does not have a category or budget bucket';
    end if;
    if new.savings_goal_id is not null and not exists (
      select 1 from public.savings_goals g
      where g.id = new.savings_goal_id and g.user_id = new.user_id
    ) then
      raise exception 'savings goal not found';
    end if;
  elsif new.type = 'income' then
    if new.category_id is null then
      raise exception 'income requires a category';
    end if;
    if new.bucket_id is not null or new.destination_account_id is not null or new.savings_goal_id is not null then
      raise exception 'income does not use a bucket, destination, or savings goal';
    end if;
  elsif new.type = 'expense' then
    if new.destination_account_id is not null or new.savings_goal_id is not null then
      raise exception 'an expense does not use a destination or savings goal';
    end if;
    if (new.category_id is null) <> (new.bucket_id is null) then
      raise exception 'expense requires a category and a budget bucket';
    end if;
  else
    raise exception 'invalid type';
  end if;

  if new.category_id is not null then
    select c.archived into cat_archived
    from public.categories c
    where c.id = new.category_id and c.user_id = new.user_id;
    if not found then
      raise exception 'category not found';
    end if;
    if cat_archived and (tg_op = 'INSERT' or new.category_id is distinct from old.category_id) then
      raise exception 'archived categories cannot be chosen';
    end if;
  end if;

  if new.bucket_id is not null then
    select b.archived into bucket_archived
    from public.buckets b
    where b.id = new.bucket_id and b.user_id = new.user_id;
    if not found then
      raise exception 'budget bucket not found';
    end if;
    if bucket_archived and (tg_op = 'INSERT' or new.bucket_id is distinct from old.bucket_id) then
      raise exception 'archived budget buckets cannot be chosen';
    end if;
  end if;

  return new;
end;
$fn$;

create trigger transactions_shape
before insert or update on public.transactions
for each row execute function private.assert_transaction_shape();

create or replace function private.assert_split_row()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  cat_archived boolean;
  bucket_archived boolean;
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'not authorized';
  end if;
  if not exists (
    select 1 from public.transactions t
    where t.id = new.transaction_id and t.user_id = new.user_id
  ) then
    raise exception 'transaction not found';
  end if;

  select c.archived into cat_archived
  from public.categories c
  where c.id = new.category_id and c.user_id = new.user_id;
  if not found then
    raise exception 'category not found';
  end if;
  if cat_archived and current_setting('payday.keep_archived', true) is distinct from 'on' then
    raise exception 'archived categories cannot be chosen';
  end if;

  select b.archived into bucket_archived
  from public.buckets b
  where b.id = new.bucket_id and b.user_id = new.user_id;
  if not found then
    raise exception 'budget bucket not found';
  end if;
  if bucket_archived and current_setting('payday.keep_archived', true) is distinct from 'on' then
    raise exception 'archived budget buckets cannot be chosen';
  end if;

  return new;
end;
$fn$;

create trigger transaction_splits_shape
before insert or update on public.transaction_splits
for each row execute function private.assert_split_row();

create or replace function private.assert_split_totals()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  parent_id uuid;
  parent public.transactions%rowtype;
  split_sum numeric(14, 2);
  split_count integer;
begin
  if tg_table_name = 'transactions' then
    parent_id := coalesce(new.id, old.id);
  else
    parent_id := coalesce(new.transaction_id, old.transaction_id);
  end if;

  select * into parent from public.transactions where id = parent_id;
  if not found then
    return null;
  end if;

  select coalesce(sum(amount), 0), count(*)
  into split_sum, split_count
  from public.transaction_splits
  where transaction_id = parent.id;

  if parent.type = 'expense' then
    if split_count = 0 then
      if parent.category_id is null or parent.bucket_id is null then
        raise exception 'expense requires a category and a budget bucket';
      end if;
    elsif parent.category_id is not null or parent.bucket_id is not null then
      raise exception 'a split expense stores category and bucket on each line';
    elsif split_sum <> parent.amount then
      raise exception 'split amounts must sum to the expense amount';
    end if;
  elsif split_count > 0 then
    raise exception 'only expenses can be split';
  end if;

  return null;
end;
$fn$;

create constraint trigger transactions_split_totals
after insert or update on public.transactions
deferrable initially deferred
for each row execute function private.assert_split_totals();

create constraint trigger transaction_splits_totals
after insert or update or delete on public.transaction_splits
deferrable initially deferred
for each row execute function private.assert_split_totals();

create or replace function private.sync_savings_contribution()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
begin
  if tg_op = 'UPDATE' or tg_op = 'DELETE' then
    if old.type = 'transfer' and old.savings_goal_id is not null then
      update public.savings_goals
      set saved_amount = saved_amount - old.amount
      where id = old.savings_goal_id and user_id = old.user_id;
    end if;
  end if;
  if tg_op = 'INSERT' or tg_op = 'UPDATE' then
    if new.type = 'transfer' and new.savings_goal_id is not null then
      update public.savings_goals
      set saved_amount = saved_amount + new.amount
      where id = new.savings_goal_id and user_id = new.user_id;
    end if;
    return new;
  end if;
  return old;
end;
$fn$;

create trigger transactions_sync_savings
after insert or update or delete on public.transactions
for each row execute function private.sync_savings_contribution();

create or replace function public.save_ledger_entry(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $fn$
declare
  uid uuid := (select auth.uid());
  entry_id uuid;
  existing public.transactions%rowtype;
  v_type text;
  v_amount numeric(14, 2);
  v_date date;
  v_account uuid;
  v_dest uuid;
  v_category uuid;
  v_bucket uuid;
  v_payee text;
  v_note text;
  v_goal uuid;
  v_pin boolean;
  has_splits boolean;
  split jsonb;
  split_category uuid;
  split_bucket uuid;
  keep_archived boolean := false;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  v_type := payload->>'type';
  if v_type not in ('income', 'expense', 'transfer') then
    raise exception 'invalid type';
  end if;
  if coalesce(payload->>'amount', '') !~ '^[0-9]+(\.[0-9]{1,2})?$' then
    raise exception 'amount must be a positive decimal';
  end if;
  v_amount := round((payload->>'amount')::numeric, 2);
  if coalesce(payload->>'date', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'date must be YYYY-MM-DD';
  end if;
  v_date := (payload->>'date')::date;
  v_account := nullif(payload->>'account_id', '')::uuid;
  v_dest := nullif(payload->>'destination_account_id', '')::uuid;
  v_category := nullif(payload->>'category_id', '')::uuid;
  v_bucket := nullif(payload->>'bucket_id', '')::uuid;
  v_payee := left(coalesce(payload->>'payee', ''), 200);
  v_note := left(coalesce(payload->>'note', ''), 2000);
  v_goal := nullif(payload->>'savings_goal_id', '')::uuid;
  v_pin := coalesce((payload->>'pin')::boolean, false);
  has_splits := jsonb_typeof(payload->'splits') = 'array' and jsonb_array_length(payload->'splits') > 0;
  entry_id := nullif(payload->>'id', '')::uuid;

  if v_account is null then
    raise exception 'account is required';
  end if;

  if entry_id is not null then
    select * into existing from public.transactions t where t.id = entry_id and t.user_id = uid;
    if not found then
      raise exception 'transaction not found';
    end if;
  end if;

  if v_type = 'transfer' then
    v_category := null;
    v_bucket := null;
    has_splits := false;
    if v_goal is null then
      v_goal := null;
    end if;
  elsif v_type = 'income' then
    v_dest := null;
    v_goal := null;
    v_bucket := null;
    has_splits := false;
    if v_category is null then
      raise exception 'income requires a category';
    end if;
  else
    v_dest := null;
    v_goal := null;
    if has_splits then
      v_category := null;
      v_bucket := null;
      for split in select value from jsonb_array_elements(payload->'splits') loop
        split_category := nullif(split->>'category_id', '')::uuid;
        split_bucket := nullif(split->>'bucket_id', '')::uuid;
        if split_category is null or split_bucket is null then
          raise exception 'each split line needs a category and a budget bucket';
        end if;
        if exists (
          select 1 from public.categories c
          where c.id = split_category and c.user_id = uid and c.archived
        ) or exists (
          select 1 from public.buckets b
          where b.id = split_bucket and b.user_id = uid and b.archived
        ) then
          if entry_id is null then
            raise exception 'archived categories and budget buckets cannot be chosen';
          end if;
          if not exists (
            select 1 from public.transaction_splits s
            where s.transaction_id = entry_id
              and s.user_id = uid
              and s.category_id = split_category
              and s.bucket_id = split_bucket
          ) then
            raise exception 'archived categories and budget buckets cannot be chosen';
          end if;
          keep_archived := true;
        end if;
      end loop;
    elsif v_category is null or v_bucket is null then
      raise exception 'expense requires a category and a budget bucket';
    end if;
  end if;

  if entry_id is null then
    insert into public.transactions (
      user_id, type, amount, txn_date, account_id, destination_account_id,
      category_id, bucket_id, payee, note, savings_goal_id
    ) values (
      uid, v_type, v_amount, v_date, v_account, v_dest,
      v_category, v_bucket, v_payee, v_note, v_goal
    )
    returning id into entry_id;
  else
    update public.transactions set
      type = v_type,
      amount = v_amount,
      txn_date = v_date,
      account_id = v_account,
      destination_account_id = v_dest,
      category_id = v_category,
      bucket_id = v_bucket,
      payee = v_payee,
      note = v_note,
      savings_goal_id = v_goal
    where id = entry_id and user_id = uid;
  end if;

  if keep_archived then
    perform set_config('payday.keep_archived', 'on', true);
  end if;

  delete from public.transaction_splits s
  where s.transaction_id = entry_id and s.user_id = uid;

  if v_type = 'expense' and has_splits then
    for split in select value from jsonb_array_elements(payload->'splits') loop
      insert into public.transaction_splits (user_id, transaction_id, category_id, bucket_id, amount)
      values (
        uid,
        entry_id,
        (split->>'category_id')::uuid,
        (split->>'bucket_id')::uuid,
        round((split->>'amount')::numeric, 2)
      );
    end loop;
  end if;

  perform set_config('payday.keep_archived', 'off', true);

  if v_pin and v_type = 'expense' and not has_splits and v_category is not null and v_bucket is not null then
    insert into public.saved_expenses (user_id, amount, account_id, category_id, bucket_id, payee)
    values (uid, v_amount, v_account, v_category, v_bucket, v_payee);
  end if;

  return entry_id;
end;
$fn$;

create or replace function public.delete_ledger_entry(entry_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $fn$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  delete from public.transactions t
  where t.id = entry_id and t.user_id = uid;
  if not found then
    raise exception 'transaction not found';
  end if;
end;
$fn$;

create or replace function public.import_ledger_entries(rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $fn$
declare
  uid uuid := (select auth.uid());
  count_rows integer;
  index integer;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if jsonb_typeof(rows) is distinct from 'array' then
    raise exception 'import payload must be a list';
  end if;
  count_rows := jsonb_array_length(rows);
  if count_rows = 0 then
    raise exception 'import has no data rows';
  end if;
  for index in 0 .. count_rows - 1 loop
    perform public.save_ledger_entry(rows -> index);
  end loop;
  return count_rows;
end;
$fn$;

revoke all on function public.save_ledger_entry(jsonb) from public, anon;
revoke all on function public.delete_ledger_entry(uuid) from public, anon;
revoke all on function public.import_ledger_entries(jsonb) from public, anon;
grant execute on function public.save_ledger_entry(jsonb) to authenticated;
grant execute on function public.delete_ledger_entry(uuid) to authenticated;
grant execute on function public.import_ledger_entries(jsonb) to authenticated;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

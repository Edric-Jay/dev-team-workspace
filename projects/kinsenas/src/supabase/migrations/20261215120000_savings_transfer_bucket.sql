-- A transfer marked as a savings contribution no longer needs a savings goal. With no goal it counts to a budget
-- bucket (the app picks the bucket named Savings), so a transfer may now carry bucket_id when it has no goal.
-- Both functions are the versions from 20261209120000_init.sql with only the transfer rule changed;
-- create or replace keeps their existing grants and the transactions_shape trigger.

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
    if new.category_id is not null then
      raise exception 'a transfer does not have a category';
    end if;
    -- A savings transfer with no goal counts to a budget bucket (the Savings bucket); one with a goal has none.
    if new.bucket_id is not null and new.savings_goal_id is not null then
      raise exception 'a transfer counts to a savings goal or a budget bucket, not both';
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
    -- Kept only for a savings transfer with no goal: it counts to that budget bucket.
    if v_goal is not null then
      v_bucket := null;
    end if;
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

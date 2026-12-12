-- Replaces the repeating payday schedule with one row per saved payday date.
-- This file has not been executed against a database.

drop table if exists public.payday_schedules;

create table public.payday_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  payday_date date not null,
  unique (user_id, payday_date)
);

create index payday_dates_user_date_idx on public.payday_dates (user_id, payday_date);

create or replace function private.limit_paydays_per_month()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  existing_count integer;
begin
  select count(*) into existing_count
  from public.payday_dates
  where user_id = new.user_id
    and date_trunc('month', payday_date) = date_trunc('month', new.payday_date)
    and id is distinct from new.id;
  if existing_count >= 2 then
    raise exception 'A month can have at most two paydays.';
  end if;
  return new;
end;
$$;

drop trigger if exists payday_dates_month_limit on public.payday_dates;
create trigger payday_dates_month_limit
  before insert or update on public.payday_dates
  for each row execute function private.limit_paydays_per_month();

alter table public.payday_dates enable row level security;
alter table public.payday_dates force row level security;
revoke all on table public.payday_dates from anon;
grant select, insert, update, delete on public.payday_dates to authenticated;
create policy payday_dates_select on public.payday_dates for select to authenticated using ((select auth.uid()) = user_id);
create policy payday_dates_insert on public.payday_dates for insert to authenticated with check ((select auth.uid()) = user_id);
create policy payday_dates_update on public.payday_dates for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy payday_dates_delete on public.payday_dates for delete to authenticated using ((select auth.uid()) = user_id);

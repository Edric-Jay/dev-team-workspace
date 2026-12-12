-- Kinsenas: payee rules ("when the payee contains X, use this category and bucket").
-- Apply after 20261213120000_features_2_to_8.sql. Back up the database first.
-- This file has not been executed against a database in this workspace.
-- Adds one table; no existing row changes. The app reads rules as unavailable until this is applied.

begin;

create table public.payee_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  pattern text not null check (char_length(btrim(pattern)) between 2 and 80),
  kind text not null check (kind in ('income', 'expense')),
  category_id uuid references public.categories (id) on delete cascade,
  bucket_id uuid references public.buckets (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (category_id is not null or bucket_id is not null),
  check (kind = 'expense' or bucket_id is null)
);

create unique index payee_rules_unique_pattern on public.payee_rules (user_id, kind, lower(btrim(pattern)));
create index payee_rules_user_idx on public.payee_rules (user_id);

-- A rule may only point at the owner's own category (of the rule's kind) and bucket.
create or replace function private.payee_rules_shape()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception 'not authorized';
  end if;
  if new.category_id is not null and not exists (
    select 1 from public.categories c where c.id = new.category_id and c.user_id = new.user_id and c.kind = new.kind
  ) then
    raise exception 'category not found';
  end if;
  if new.bucket_id is not null and not exists (
    select 1 from public.buckets b where b.id = new.bucket_id and b.user_id = new.user_id
  ) then
    raise exception 'bucket not found';
  end if;
  return new;
end;
$fn$;

create trigger payee_rules_shape before insert or update on public.payee_rules
  for each row execute function private.payee_rules_shape();

alter table public.payee_rules enable row level security;
alter table public.payee_rules force row level security;
revoke all on table public.payee_rules from anon;
grant select, insert, update, delete on table public.payee_rules to authenticated;
create policy payee_rules_select on public.payee_rules for select to authenticated using ((select auth.uid()) = user_id);
create policy payee_rules_insert on public.payee_rules for insert to authenticated with check ((select auth.uid()) = user_id);
create policy payee_rules_update on public.payee_rules for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy payee_rules_delete on public.payee_rules for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on function private.payee_rules_shape() from public, anon;
grant execute on function private.payee_rules_shape() to authenticated;

commit;

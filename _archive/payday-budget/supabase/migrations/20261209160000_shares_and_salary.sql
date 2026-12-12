-- Payday plan shares and the payday-salary mark.
-- This file has not been executed against a database.

alter table public.payday_plans drop constraint if exists payday_plans_balanced;
alter table public.payday_plans drop column if exists spending_target;
alter table public.payday_plans drop column if exists saving_target;

alter table public.transactions
  add column if not exists payday_salary boolean not null default false;

alter table public.transactions drop constraint if exists transactions_payday_salary_income;
alter table public.transactions
  add constraint transactions_payday_salary_income
  check (payday_salary = false or type = 'income');
